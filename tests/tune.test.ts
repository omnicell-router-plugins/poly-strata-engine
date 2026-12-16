/**
 * Auto-Tune candidate generation for PolyStrata:
 * - baseline auto launch + PLE I/O toggle + vision device toggle + KV + headroom/drafting
 * - combined recovery candidate when user pinned both PLE and vision away from hardware auto
 * - irrelevant axes omitted on non-PLE, text-only, unified-memory, and CPU models
 * - every emitted patch passes POLY_PROFILE.normalize without dropping keys
 */
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { GgufMeta } from '../../../backend/src/local/engine-runtime.js';
import { resetCapabilitiesCache } from '../src/capabilities.js';
import { resetPolyHost } from '../src/host.js';
import { resetMachineProbeCache } from '../src/machine.js';
import { POLY_PROFILE } from '../src/profile.js';
import { polyTuneCandidates } from '../src/tune.js';
import { writePolyGguf } from './gguf-fixture.js';

const GiB = 2 ** 30;
const tmpDirs: string[] = [];

function createModelWithPleAndProjector(): { modelPath: string; projectorPath: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-tune-'));
  tmpDirs.push(dir);
  const modelPath = path.join(dir, 'Swift-Qwen3.8-Flash-Next-GSQ-RCO-abliterated-IQ2_XS-00001-of-00002.gguf');
  const shard2Path = path.join(dir, 'Swift-Qwen3.8-Flash-Next-GSQ-RCO-abliterated-IQ2_XS-00002-of-00002.gguf');
  const projectorPath = path.join(dir, 'mmproj-Swift-Qwen3.8-Flash-Next-BF16.gguf');
  writePolyGguf(modelPath, {
    metadata: [
      { key: 'general.architecture', type: 'string', value: 'qwen4exp' },
      { key: 'qwen4exp.block_count', type: 'u32', value: 48 },
      { key: 'qwen4exp.expert_count', type: 'u32', value: 512 },
      { key: 'qwen4exp.context_length', type: 'u32', value: 262144 },
      { key: 'split.count', type: 'u32', value: 2 },
      { key: 'split.no', type: 'u32', value: 0 },
    ],
    tensors: [
      { name: 'token_embd.weight', dims: [1_000_000_000], type: 1 }, // 2.0 GB dense
      { name: 'blk.0.ffn_gate_exps.weight', dims: [8_000_000_000], type: 8 }, // ~8.5 GB Q8_0
    ],
  });
  writePolyGguf(shard2Path, {
    metadata: [
      { key: 'general.architecture', type: 'string', value: 'qwen4exp' },
      { key: 'split.count', type: 'u32', value: 2 },
      { key: 'split.no', type: 'u32', value: 1 },
    ],
    tensors: [
      { name: 'per_layer_token_embd.weight', dims: [27_000_000_000], type: 8 }, // ~28.7 GB PLE
      { name: 'blk.24.ffn_gate_exps.weight', dims: [15_000_000_000], type: 8 }, // ~15.9 GB Q8_0
    ],
  });
  fs.writeFileSync(projectorPath, 'GGUF-mmproj');
  return { modelPath, projectorPath };
}

function assertPatchesRoundTrip(stored: Record<string, unknown>, candidates: ReturnType<typeof polyTuneCandidates>): void {
  expect(candidates.length).toBeGreaterThan(0);
  expect(candidates.length).toBeLessThanOrEqual(6);
  for (const candidate of candidates) {
    const patch = candidate.patch ?? {};
    if (Object.keys(patch).length === 0) continue;
    const normalized = POLY_PROFILE.normalize({ ...stored, ...patch });
    expect(normalized.ok).toBe(true);
    if (!normalized.ok) continue;
    for (const [key, value] of Object.entries(patch)) {
      expect((normalized.profile as Record<string, unknown>)[key]).toEqual(value);
    }
  }
}

beforeEach(() => {
  resetCapabilitiesCache();
  resetMachineProbeCache();
  resetPolyHost();
});

afterEach(() => {
  resetCapabilitiesCache();
  resetMachineProbeCache();
  resetPolyHost();
});

afterAll(() => {
  for (const dir of tmpDirs) fs.rmSync(dir, { recursive: true, force: true });
});

describe('polyTuneCandidates', () => {
  test('proposes PLE SSD/RAM, vision CPU/GPU, KV, headroom, and optional drafting on discrete-GPU vision PLE model', () => {
    const { modelPath } = createModelWithPleAndProjector();
    const meta = { ok: true, arch: 'qwen4exp', layers: 48, experts: 512, maxCtx: 262144 } as GgufMeta;
    const candidates = polyTuneCandidates({
      profile: {},
      meta,
      modelPath,
      ctx: 32768,
      headroom: true,
      target: 'cuda13',
      vramMb: 12288,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
      axes: { drafting: true },
    });

    assertPatchesRoundTrip({}, candidates);
    expect(candidates[0]).toEqual({ ctx: 32768, headroom: true, label: 'baseline' });
    // On tight 64 GB RAM / 31 GB free, auto picks `direct`; PLE toggle tests `mmap`.
    expect(candidates.some((c) => c.patch?.pleMode === 'mmap' && c.label === 'PLE RAM')).toBe(true);
    // On 12 GB RTX 3060 with 48L/512E heavy model, auto puts vision on CPU; vision toggle tests `gpu`.
    expect(candidates.some((c) => c.patch?.visionDevice === 'gpu' && c.label === 'vision GPU')).toBe(true);
    expect(candidates.some((c) => c.patch?.kv === 'q8_0' && c.label === 'KV q8_0')).toBe(true);
    expect(candidates.some((c) => c.patch?.drafting === 'off' && c.label === 'drafting off')).toBe(true);
  });

  test('adds combined auto-recovery candidate when operator pinned both PLE and vision away from auto picks', () => {
    const { modelPath } = createModelWithPleAndProjector();
    const meta = { ok: true, arch: 'qwen4exp', layers: 48, experts: 512, maxCtx: 262144 } as GgufMeta;
    const stored = { pleMode: 'mmap', visionDevice: 'gpu' };
    const candidates = polyTuneCandidates({
      profile: stored,
      meta,
      modelPath,
      ctx: 32768,
      headroom: true,
      target: 'cuda13',
      vramMb: 12288,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
    });

    assertPatchesRoundTrip(stored, candidates);
    expect(candidates[1]).toEqual({
      ctx: 32768,
      headroom: true,
      patch: { pleMode: 'direct', visionDevice: 'cpu' },
      label: 'PLE SSD · vision CPU',
    });
    expect(candidates.some((c) => c.patch?.pleMode === 'direct')).toBe(true);
    expect(candidates.some((c) => c.patch?.visionDevice === 'cpu')).toBe(true);
  });

  test('omits PLE and vision toggles on non-PLE text-only, Metal unified-memory, and CPU targets, filling with ctx rungs', () => {
    const meta = { ok: true, arch: 'qwen35moe', layers: 40, experts: 256, maxCtx: 131072 } as GgufMeta;
    const textOnly = polyTuneCandidates({
      profile: {},
      meta,
      ctx: 32768,
      headroom: true,
      target: 'cuda13',
      vramMb: 24576,
    });
    assertPatchesRoundTrip({}, textOnly);
    expect(textOnly.some((c) => c.patch?.pleMode != null)).toBe(false);
    expect(textOnly.some((c) => c.patch?.visionDevice != null)).toBe(false);
    expect(textOnly.some((c) => c.headroom === false)).toBe(true);
    expect(textOnly.some((c) => c.ctx === 16384)).toBe(true);
    expect(textOnly.some((c) => c.ctx === 8192)).toBe(true);

    // Unified memory (Metal) with projector still skips vision toggle and resource headroom toggle.
    const { modelPath } = createModelWithPleAndProjector();
    const metal = polyTuneCandidates({
      profile: {},
      meta: { ok: true, arch: 'qwen4exp', layers: 48, experts: 512, maxCtx: 262144 } as GgufMeta,
      modelPath,
      ctx: 32768,
      headroom: true,
      target: 'metal',
      vramMb: 65536,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
    });
    assertPatchesRoundTrip({}, metal);
    expect(metal.some((c) => c.patch?.visionDevice != null)).toBe(false);
    expect(metal.some((c) => c.headroom === false)).toBe(false);

    // CPU target also omits vision toggle.
    const cpu = polyTuneCandidates({
      profile: {},
      meta: { ok: true, arch: 'qwen4exp', layers: 48, experts: 512, maxCtx: 262144 } as GgufMeta,
      modelPath,
      ctx: 32768,
      headroom: true,
      target: 'cpu',
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
    });
    assertPatchesRoundTrip({}, cpu);
    expect(cpu.some((c) => c.patch?.visionDevice != null)).toBe(false);
  });

  test('never proposes PLE direct on HDD/network under Auto, but offers mmap to rescue pinned direct', () => {
    const { modelPath } = createModelWithPleAndProjector();
    const meta = { ok: true, arch: 'qwen4exp', layers: 48, experts: 512, maxCtx: 262144 } as GgufMeta;

    const autoHdd = polyTuneCandidates({
      profile: {},
      meta,
      modelPath,
      ctx: 32768,
      headroom: true,
      target: 'cuda13',
      vramMb: 12288,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
      storage: { media: 'hdd', bus: 'sata', mount: 'D:' },
    });
    assertPatchesRoundTrip({}, autoHdd);
    expect(autoHdd.some((c) => c.patch?.pleMode === 'direct')).toBe(false);

    const pinnedDirectHdd = polyTuneCandidates({
      profile: { pleMode: 'direct' },
      meta,
      modelPath,
      ctx: 32768,
      headroom: true,
      target: 'cuda13',
      vramMb: 12288,
      ramBytes: 64 * GiB,
      ramAvailableBytes: 31 * GiB,
      storage: { media: 'hdd', bus: 'sata', mount: 'D:' },
    });
    assertPatchesRoundTrip({ pleMode: 'direct' }, pinnedDirectHdd);
    expect(pinnedDirectHdd.some((c) => c.patch?.pleMode === 'mmap' && c.label === 'PLE RAM')).toBe(true);
  });
});
