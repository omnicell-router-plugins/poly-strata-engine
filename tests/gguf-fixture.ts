/**
 * Minimal GGUF header writer for layout tests: metadata, tensor directory and
 * geometry only — enough for the header-only reader, no tensor payloads.
 */
import fs from 'node:fs';

export type GgufMetaEntry =
  | { key: string; type: 'string'; value: string }
  | { key: string; type: 'u32'; value: number }
  | { key: string; type: 'u64'; value: number }
  | { key: string; type: 'bool'; value: boolean }
  | { key: string; type: 'f32'; value: number }
  | { key: string; type: 'array-string'; value: string[] }
  | { key: string; type: 'array-u32'; value: number[] };

export interface GgufTensorEntry {
  name: string;
  dims: number[];
  type: number;
  offset?: number;
}

function u32(value: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(value, 0);
  return b;
}

function u64(value: number): Buffer {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(value), 0);
  return b;
}

function str(value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8');
  return Buffer.concat([u64(bytes.length), bytes]);
}

export function writePolyGguf(
  filePath: string,
  input: {
    version?: number;
    metadata?: GgufMetaEntry[];
    tensors?: GgufTensorEntry[];
  },
): void {
  const metadata = input.metadata ?? [];
  const tensors = input.tensors ?? [];
  const chunks: Buffer[] = [
    u32(0x46554747),
    u32(input.version ?? 3),
    u64(tensors.length),
    u64(metadata.length),
  ];
  for (const entry of metadata) {
    chunks.push(str(entry.key));
    switch (entry.type) {
      case 'string':
        chunks.push(u32(8), str(entry.value));
        break;
      case 'u32':
        chunks.push(u32(4), u32(entry.value));
        break;
      case 'u64':
        chunks.push(u32(10), u64(entry.value));
        break;
      case 'bool':
        chunks.push(u32(7), Buffer.from([entry.value ? 1 : 0]));
        break;
      case 'f32': {
        const b = Buffer.alloc(4);
        b.writeFloatLE(entry.value, 0);
        chunks.push(u32(6), b);
        break;
      }
      case 'array-string':
        chunks.push(u32(9), u32(8), u64(entry.value.length));
        for (const value of entry.value) chunks.push(str(value));
        break;
      case 'array-u32':
        chunks.push(u32(9), u32(4), u64(entry.value.length));
        for (const value of entry.value) chunks.push(u32(value));
        break;
    }
  }
  for (const tensor of tensors) {
    chunks.push(str(tensor.name), u32(tensor.dims.length));
    for (const dim of tensor.dims) chunks.push(u64(dim));
    chunks.push(u32(tensor.type), u64(tensor.offset ?? 0));
  }
  fs.writeFileSync(filePath, Buffer.concat(chunks));
}
