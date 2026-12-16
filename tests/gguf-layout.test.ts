/**
 * PolyStrata's header-only GGUF layout reader: routed-expert byte sums feed
 * the memory budget of served checkpoints the catalog does not list.
 */
import { afterEach, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readPolyLayout } from '../src/gguf-layout.js';
import { writePolyGguf } from './gguf-fixture.js';

const roots: string[] = [];

function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-layout-'));
  roots.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of roots.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('readPolyLayout', () => {
  test('reads metadata and block geometry while skipping metadata arrays', () => {
    const dir = tempDir();
    const file = path.join(dir, 'Local-MoE.gguf');
    writePolyGguf(file, {
      metadata: [
        { key: 'general.architecture', type: 'string', value: 'qwen35moe' },
        { key: 'general.name', type: 'string', value: 'Local MoE' },
        { key: 'qwen35moe.block_count', type: 'u32', value: 40 },
        { key: 'qwen35moe.embedding_length', type: 'u32', value: 2048 },
        { key: 'qwen35moe.expert_count', type: 'u32', value: 256 },
        { key: 'qwen35moe.attention.head_count', type: 'u32', value: 16 },
        { key: 'qwen35moe.attention.head_count_kv', type: 'u32', value: 4 },
        { key: 'qwen35moe.attention.key_length', type: 'u32', value: 256 },
        { key: 'tokenizer.ggml.tokens', type: 'array-string', value: ['a', 'b', 'c'] },
        { key: 'tokenizer.ggml.scores', type: 'array-u32', value: [1, 2, 3] },
      ],
      tensors: [
        { name: 'token_embd.weight', dims: [1024], type: 1 }, // F16: 2048 B dense
        { name: 'blk.0.ffn_gate_exps.weight', dims: [32 * 256], type: 8 }, // Q8_0: 8192/32*34 = 8704 B expert
        { name: 'blk.1.ffn_up_exps.weight', dims: [64, 4], type: 0 }, // F32: 1024 B expert
        { name: 'blk.0.ffn_down_exps.weight', dims: [256], type: 12 }, // Q4_K: 144 B expert
        { name: 'blk.0.ffn_gate_inp.weight', dims: [10], type: 0 }, // F32: 40 B dense
        { name: 'dense.unknown-type.weight', dims: [10], type: 99 }, // ignored dense geometry
      ],
    });
    expect(readPolyLayout(file)).toEqual({
      arch: 'qwen35moe',
      name: 'Local MoE',
      layers: 40,
      embedding: 2048,
      experts: 256,
      headCount: 16,
      headCountKv: 4,
      keyLength: 256,
      tensorCount: 6,
      expertBytes: 8704 + 1024 + 144,
      denseBytes: 2048 + 40,
      shardCount: 1,
    });
  });

  test('separates per_layer_token_embd PLE weights out of denseBytes and detects mixed_gate_up', () => {
    const dir = tempDir();
    const withPle = path.join(dir, 'With-PLE.gguf');
    writePolyGguf(withPle, {
      metadata: [{ key: 'general.architecture', type: 'string', value: 'qwen4exp' }],
      tensors: [
        { name: 'per_layer_token_embd.weight', dims: [1024], type: 8 }, // Q8_0: 1088 B PLE
        { name: 'blk.0.per_layer_token_embd.weight', dims: [64], type: 0 }, // 256 B PLE
        { name: 'token_embd.weight', dims: [256], type: 1 }, // 512 B dense
        { name: 'blk.0.ffn_gate_exps.weight', dims: [32], type: 8 }, // 34 B expert
        { name: 'blk.0.ffn_up_exps.weight', dims: [32], type: 8 }, // same type on block 0
      ],
    });
    const pleLayout = readPolyLayout(withPle);
    expect(pleLayout?.pleBytes).toBe(1088 + 256);
    expect(pleLayout?.denseBytes).toBe(512);
    expect(pleLayout?.expertBytes).toBe(68);
    expect(pleLayout?.mixedGateUp).toBeUndefined();

    const mixedShard1 = path.join(dir, 'Mixed-00001-of-00002.gguf');
    const mixedShard2 = path.join(dir, 'Mixed-00002-of-00002.gguf');
    writePolyGguf(mixedShard1, {
      metadata: [
        { key: 'general.architecture', type: 'string', value: 'qwen4exp' },
        { key: 'split.count', type: 'u32', value: 2 },
        { key: 'split.no', type: 'u32', value: 0 },
      ],
      tensors: [{ name: 'blk.3.ffn_gate_exps.weight', dims: [32], type: 8 }], // Q8_0
    });
    writePolyGguf(mixedShard2, {
      metadata: [
        { key: 'split.count', type: 'u32', value: 2 },
        { key: 'split.no', type: 'u32', value: 1 },
      ],
      tensors: [{ name: 'blk.3.ffn_up_exps.weight', dims: [256], type: 12 }], // Q4_K
    });
    expect(readPolyLayout(mixedShard1)?.mixedGateUp).toEqual({
      block: 3,
      gateType: 'Q8_0',
      upType: 'Q4_K',
    });
  });

  test('sums every split shard and refuses a missing sibling', () => {
    const dir = tempDir();
    const shard1 = path.join(dir, 'Local-Split-00001-of-00002.gguf');
    const shard2 = path.join(dir, 'Local-Split-00002-of-00002.gguf');
    writePolyGguf(shard1, {
      metadata: [
        { key: 'general.architecture', type: 'string', value: 'qwen4exp' },
        { key: 'general.name', type: 'string', value: 'Local Split' },
        { key: 'qwen4exp.block_count', type: 'u32', value: 48 },
        { key: 'qwen4exp.embedding_length', type: 'u32', value: 2560 },
        { key: 'qwen4exp.expert_count', type: 'u32', value: 512 },
        { key: 'split.count', type: 'u32', value: 2 },
        { key: 'split.no', type: 'u32', value: 0 },
      ],
      tensors: [{ name: 'blk.0.ffn_gate_exps.weight', dims: [64], type: 0 }], // 256 B
    });
    writePolyGguf(shard2, {
      metadata: [
        { key: 'split.count', type: 'u32', value: 2 },
        { key: 'split.no', type: 'u32', value: 1 },
      ],
      tensors: [
        { name: 'blk.1.ffn_down_exps.weight', dims: [32], type: 0 }, // 128 B
        { name: 'output_norm.weight', dims: [8], type: 0 }, // 32 B dense
      ],
    });
    expect(readPolyLayout(shard1)).toEqual({
      arch: 'qwen4exp',
      name: 'Local Split',
      layers: 48,
      embedding: 2560,
      experts: 512,
      tensorCount: 3,
      expertBytes: 384,
      denseBytes: 32,
      shardCount: 2,
    });

    fs.rmSync(shard2);
    expect(readPolyLayout(shard1)).toBeNull();
  });

  test('refuses unknown or misaligned routed-expert geometry', () => {
    const dir = tempDir();
    const unknownType = path.join(dir, 'unknown-type.gguf');
    writePolyGguf(unknownType, {
      metadata: [{ key: 'general.architecture', type: 'string', value: 'qwen35moe' }],
      tensors: [{ name: 'blk.0.ffn_gate_exps.weight', dims: [32], type: 99 }],
    });
    expect(readPolyLayout(unknownType)).toBeNull();

    const misaligned = path.join(dir, 'misaligned.gguf');
    writePolyGguf(misaligned, {
      metadata: [{ key: 'general.architecture', type: 'string', value: 'qwen35moe' }],
      tensors: [{ name: 'blk.0.ffn_up_exps.weight', dims: [10], type: 8 }], // Q8_0 needs 32 elements
    });
    expect(readPolyLayout(misaligned)).toBeNull();
  });

  test('rejects malformed headers and unreadable files', () => {
    const dir = tempDir();
    const garbage = path.join(dir, 'garbage.gguf');
    fs.writeFileSync(garbage, 'not a gguf');
    expect(readPolyLayout(garbage)).toBeNull();
    expect(readPolyLayout(path.join(dir, 'missing.gguf'))).toBeNull();

    const oldVersion = path.join(dir, 'v1.gguf');
    writePolyGguf(oldVersion, {
      version: 1,
      metadata: [{ key: 'general.architecture', type: 'string', value: 'qwen35moe' }],
      tensors: [],
    });
    expect(readPolyLayout(oldVersion)).toBeNull();
  });
});
