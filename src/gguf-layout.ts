/**
 * Bounded, header-only GGUF layout reader for models PolyStrata serves but the
 * catalog does not offer (a local fine-tune, another maker's quant). It never
 * touches tensor payloads: metadata strings that are not read are skipped by
 * length, and the tensor directory only yields names, shapes and GGML types.
 *
 * The expert/dense split and the block geometry table mirror the vendor's
 * `tools/gguf_reader.py` and `serve/models.py`: routed experts are the
 * `.ffn_(gate|up|down|gate_up)_exps.weight` tensors and their decimal GB sum is
 * the arena the memory model places on the card and in RAM.
 */
import fs from 'node:fs';
import path from 'node:path';

const GGUF_MAGIC = 0x46554747;
const MAX_COUNT = 1_000_000;
const MAX_HEADER_STRING = 1_000_000;
const MAX_SKIP_STRING = 100_000_000;
const MAX_SKIP_ARRAY_ELEMS = 100_000_000;
const MAX_SPLIT_SHARDS = 64;
const READ_CHUNK = 256 * 1024;
const CACHE_LIMIT = 64;
const EXPERT_RE = /\.ffn_(?:gate|up|down|gate_up)_exps\.weight$/;
const PLE_RE = /(?:^|\.)per_layer_token_embd\.weight$/;
const GATE_EXP_RE = /^blk\.(\d+)\.ffn_gate_exps\.weight$/;
const UP_EXP_RE = /^blk\.(\d+)\.ffn_up_exps\.weight$/;
const SHARD_RE = /^(.*)-(\d{5})-of-(\d{5})(\.gguf)$/i;

const GGML_TYPE_NAMES: Readonly<Record<number, string>> = {
  0: 'F32',
  1: 'F16',
  2: 'Q4_0',
  3: 'Q4_1',
  6: 'Q5_0',
  7: 'Q5_1',
  8: 'Q8_0',
  9: 'Q8_1',
  10: 'Q2_K',
  11: 'Q3_K',
  12: 'Q4_K',
  13: 'Q5_K',
  14: 'Q6_K',
  15: 'Q8_K',
  16: 'IQ2_XXS',
  17: 'IQ2_XS',
  18: 'IQ3_XXS',
  19: 'IQ1_S',
  20: 'IQ4_NL',
  21: 'IQ3_S',
  22: 'IQ2_S',
  23: 'IQ4_XS',
  24: 'I8',
  25: 'I16',
  26: 'I32',
  27: 'I64',
  28: 'F64',
  29: 'IQ1_M',
  30: 'BF16',
  39: 'MXFP4',
  40: 'NVFP4',
  42: 'Q2_0',
  143: 'PTQ1_0',
  144: 'TQ2_T',
  145: 'TQK6',
  146: 'TQK7',
  147: 'TQP5',
  148: 'TQP6',
  149: 'TQP7',
};

function ggmlTypeName(typeId: number): string {
  return GGML_TYPE_NAMES[typeId] ?? `type_${typeId}`;
}

const META_WIDTH: Readonly<Record<number, number>> = {
  0: 1,
  1: 1,
  2: 2,
  3: 2,
  4: 4,
  5: 4,
  6: 4,
  7: 1,
  10: 8,
  11: 8,
  12: 8,
};

/** Block geometry from the vendor reader: type id -> (block elements, bytes). */
const BLOCK_GEOMETRY: Readonly<Record<number, readonly [number, number]>> = {
  0: [1, 4], // F32
  1: [1, 2], // F16
  2: [32, 18], // Q4_0
  3: [32, 20], // Q4_1
  6: [32, 22], // Q5_0
  7: [32, 24], // Q5_1
  8: [32, 34], // Q8_0
  9: [32, 36], // Q8_1
  10: [256, 84], // Q2_K
  11: [256, 110], // Q3_K
  12: [256, 144], // Q4_K
  13: [256, 176], // Q5_K
  14: [256, 210], // Q6_K
  15: [256, 292], // Q8_K
  16: [256, 66], // IQ2_XXS
  17: [256, 74], // IQ2_XS
  18: [256, 98], // IQ3_XXS
  19: [256, 50], // IQ1_S
  20: [32, 18], // IQ4_NL
  21: [256, 110], // IQ3_S
  22: [256, 82], // IQ2_S
  23: [256, 136], // IQ4_XS
  24: [1, 1], // I8
  25: [1, 2], // I16
  26: [1, 4], // I32
  27: [1, 8], // I64
  28: [1, 8], // F64
  29: [256, 56], // IQ1_M
  30: [1, 2], // BF16
  39: [32, 17], // MXFP4
  40: [64, 36], // NVFP4
  42: [64, 18], // Q2_0
  143: [128, 28], // PTQ1_0
  144: [128, 34], // TQ2_T
  145: [128, 26], // TQK6
  146: [128, 30], // TQK7
  147: [128, 42], // TQP5
  148: [128, 50], // TQP6
  149: [128, 58], // TQP7
};

export interface PolyMixedGateUp {
  block: number;
  gateType: string;
  upType: string;
}

export interface PolyGgufShardLayout {
  arch?: string;
  name?: string;
  layers?: number;
  embedding?: number;
  experts?: number;
  headCount?: number;
  headCountKv?: number;
  keyLength?: number;
  tensorCount: number;
  expertBytes: number;
  denseBytes: number;
  pleBytes?: number;
  gateTypes?: Array<readonly [number, number]>;
  upTypes?: Array<readonly [number, number]>;
  splitCount?: number;
  splitNo?: number;
}

export interface PolyGgufLayout {
  arch?: string;
  name?: string;
  layers?: number;
  embedding?: number;
  experts?: number;
  headCount?: number;
  headCountKv?: number;
  keyLength?: number;
  tensorCount: number;
  expertBytes: number;
  denseBytes: number;
  pleBytes?: number;
  mixedGateUp?: PolyMixedGateUp;
  shardCount: number;
}

/** Cursor over one open file: fixed reads are buffered, length-only skips
 *  advance the position without reading the skipped bytes. */
class HeaderFile {
  private buf = Buffer.alloc(0);
  private bufStart = -1;
  private pos = 0;

  constructor(
    private readonly fd: number,
    readonly size: number,
  ) {}

  private ensure(n: number): boolean {
    if (!Number.isSafeInteger(n) || n < 0 || this.pos + n > this.size) return false;
    const off = this.pos - this.bufStart;
    if (off >= 0 && off + n <= this.buf.length) return true;
    const want = Math.max(READ_CHUNK, n);
    const len = Math.min(want, this.size - this.pos);
    const chunk = Buffer.allocUnsafe(len);
    const read = fs.readSync(this.fd, chunk, 0, len, this.pos);
    if (read < n) return false;
    this.buf = chunk.subarray(0, read);
    this.bufStart = this.pos;
    return true;
  }

  view(n: number): Buffer | null {
    if (!this.ensure(n)) return null;
    const at = this.pos - this.bufStart;
    return this.buf.subarray(at, at + n);
  }

  advance(n: number): boolean {
    if (!Number.isSafeInteger(n) || n < 0 || this.pos + n > this.size) return false;
    this.pos += n;
    return true;
  }

  byte(): number | null {
    const b = this.view(1);
    if (!b) return null;
    this.pos += 1;
    return b.readUInt8(0);
  }

  u32(): number | null {
    const b = this.view(4);
    if (!b) return null;
    this.pos += 4;
    return b.readUInt32LE(0);
  }

  u64(): number | null {
    const b = this.view(8);
    if (!b) return null;
    this.pos += 8;
    const v = b.readBigUInt64LE(0);
    return v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : null;
  }

  string(maxLen: number): string | null {
    const len = this.u64();
    if (len == null || len > maxLen) return null;
    const b = this.view(len);
    if (!b) return null;
    this.pos += len;
    return b.toString('utf8');
  }

  skipString(maxLen: number): boolean {
    const len = this.u64();
    if (len == null || len > maxLen) return false;
    return this.advance(len);
  }
}

function wantedMetaKey(key: string): boolean {
  if (
    key === 'general.architecture'
    || key === 'general.name'
    || key === 'general.basename'
    || key === 'general.file_type'
    || key === 'general.alignment'
    || key === 'split.count'
    || key === 'split.no'
  ) {
    return true;
  }
  return /\.(?:block_count|embedding_length|expert_count|context_length|nextn_predict_layers|attention\.head_count|attention\.head_count_kv|attention\.key_length)$/.test(key);
}

function readScalarValue(bytes: Buffer, type: number): number | boolean | null {
  switch (type) {
    case 0:
      return bytes.readUInt8(0);
    case 1:
      return bytes.readInt8(0);
    case 2:
      return bytes.readUInt16LE(0);
    case 3:
      return bytes.readInt16LE(0);
    case 4:
      return bytes.readUInt32LE(0);
    case 5:
      return bytes.readInt32LE(0);
    case 6:
      return bytes.readFloatLE(0);
    case 7:
      return bytes.readUInt8(0) !== 0;
    case 10: {
      const v = bytes.readBigUInt64LE(0);
      return v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : null;
    }
    case 11: {
      const v = bytes.readBigInt64LE(0);
      return v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : null;
    }
    case 12:
      return bytes.readDoubleLE(0);
    default:
      return null;
  }
}

function readField(file: HeaderFile, type: number): number | boolean | string | null | undefined {
  if (type === 8) {
    return file.string(MAX_HEADER_STRING);
  }
  if (type === 9) {
    const elemType = file.u32();
    const count = file.u64();
    if (elemType == null || count == null || count > MAX_SKIP_ARRAY_ELEMS || elemType === 9) return undefined;
    if (elemType === 8) {
      for (let i = 0; i < count; i++) {
        if (!file.skipString(MAX_SKIP_STRING)) return undefined;
      }
      return null;
    }
    const width = META_WIDTH[elemType];
    if (width == null) return undefined;
    const total = width * count;
    if (!Number.isSafeInteger(total) || !file.advance(total)) return undefined;
    return null;
  }
  const width = META_WIDTH[type];
  if (width == null) return undefined;
  const bytes = file.view(width);
  if (!bytes) return undefined;
  const value = readScalarValue(bytes, type);
  if (value == null) return undefined;
  file.advance(width);
  return value;
}

function parseShard(filePath: string, size: number): PolyGgufShardLayout | null {
  let fd: number;
  try {
    fd = fs.openSync(filePath, 'r');
  } catch {
    return null;
  }
  try {
    const file = new HeaderFile(fd, size);
    const magic = file.u32();
    const version = file.u32();
    const tensorCount = file.u64();
    const kvCount = file.u64();
    if (
      magic !== GGUF_MAGIC
      || (version !== 2 && version !== 3)
      || tensorCount == null
      || kvCount == null
      || tensorCount > MAX_COUNT
      || kvCount > MAX_COUNT
      // Minimal record sizes: metadata entry >= 12 bytes, tensor >= 24 bytes.
      || kvCount > Math.floor(size / 12)
      || tensorCount > Math.floor(size / 24)
    ) {
      return null;
    }
    const meta = new Map<string, string | number | boolean>();
    for (let i = 0; i < kvCount; i++) {
      const key = file.string(MAX_HEADER_STRING);
      if (key == null) return null;
      const type = file.u32();
      if (type == null) return null;
      const wanted = wantedMetaKey(key);
      if (type === 8) {
        const len = file.u64();
        if (len == null || len > MAX_SKIP_STRING) return null;
        if (wanted) {
          if (len > MAX_HEADER_STRING) return null;
          const b = file.view(len);
          if (!b) return null;
          file.advance(len);
          meta.set(key, b.toString('utf8'));
        } else if (!file.advance(len)) {
          return null;
        }
      } else if (type === 9) {
        if (readField(file, type) === undefined) return null;
      } else {
        const width = META_WIDTH[type];
        if (width == null) return null;
        if (!wanted) {
          if (!file.advance(width)) return null;
        } else {
          const value = readField(file, type);
          if (value === undefined || value === null) return null;
          meta.set(key, value as string | number | boolean);
        }
      }
    }

    let expertBytes = 0;
    let denseBytes = 0;
    let pleBytes = 0;
    let seenTensors = 0;
    const gateTypes: Array<readonly [number, number]> = [];
    const upTypes: Array<readonly [number, number]> = [];
    for (let i = 0; i < tensorCount; i++) {
      const name = file.string(MAX_HEADER_STRING);
      const rank = file.u32();
      if (name == null || rank == null || rank > 8) return null;
      let elements = 1;
      for (let d = 0; d < rank; d++) {
        const dim = file.u64();
        if (dim == null) return null;
        elements *= dim;
        if (!Number.isSafeInteger(elements)) return null;
      }
      const typeId = file.u32();
      const offset = file.u64();
      if (typeId == null || offset == null) return null;
      const gateMatch = GATE_EXP_RE.exec(name);
      if (gateMatch) gateTypes.push([Number(gateMatch[1]), typeId]);
      const upMatch = UP_EXP_RE.exec(name);
      if (upMatch) upTypes.push([Number(upMatch[1]), typeId]);
      const isExpert = EXPERT_RE.test(name);
      const isPle = PLE_RE.test(name);
      const geom = BLOCK_GEOMETRY[typeId];
      if (!geom) {
        // An unknown routed-expert encoding would understate the arena; refuse
        // the estimate rather than guess. Unknown dense types add no arena.
        if (isExpert) return null;
      } else if (elements > 0) {
        const [blockElems, blockBytes] = geom;
        if (elements % blockElems !== 0) {
          if (isExpert) return null;
        } else {
          const bytes = (elements / blockElems) * blockBytes;
          if (!Number.isSafeInteger(bytes)) return null;
          if (isExpert) expertBytes += bytes;
          else if (isPle) pleBytes += bytes;
          else denseBytes += bytes;
        }
      }
      seenTensors += 1;
    }
    if (
      seenTensors !== tensorCount
      || !Number.isSafeInteger(expertBytes)
      || !Number.isSafeInteger(denseBytes)
      || !Number.isSafeInteger(pleBytes)
    ) {
      return null;
    }

    const num = (key: string): number | undefined => {
      const v = meta.get(key);
      return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
    };
    const str = (key: string): string | undefined => {
      const v = meta.get(key);
      return typeof v === 'string' && v.trim() ? v.trim() : undefined;
    };
    const arch = str('general.architecture');
    const prefix = arch ? `${arch}.` : '';
    const name = str('general.name') ?? str('general.basename');
    const headCount = prefix ? num(`${prefix}attention.head_count`) : undefined;
    const headCountKv = prefix ? num(`${prefix}attention.head_count_kv`) : undefined;
    const keyLength = prefix ? num(`${prefix}attention.key_length`) : undefined;
    return {
      ...(arch ? { arch } : {}),
      ...(name ? { name } : {}),
      ...(prefix && num(`${prefix}block_count`) != null ? { layers: num(`${prefix}block_count`) } : {}),
      ...(prefix && num(`${prefix}embedding_length`) != null ? { embedding: num(`${prefix}embedding_length`) } : {}),
      ...(prefix && num(`${prefix}expert_count`) != null ? { experts: num(`${prefix}expert_count`) } : {}),
      ...(headCount != null ? { headCount } : {}),
      ...(headCountKv != null ? { headCountKv } : {}),
      ...(keyLength != null ? { keyLength } : {}),
      tensorCount,
      expertBytes,
      denseBytes,
      ...(pleBytes > 0 ? { pleBytes } : {}),
      ...(gateTypes.length > 0 ? { gateTypes } : {}),
      ...(upTypes.length > 0 ? { upTypes } : {}),
      ...(num('split.count') != null ? { splitCount: num('split.count') } : {}),
      ...(num('split.no') != null ? { splitNo: num('split.no') } : {}),
    };
  } catch {
    return null;
  } finally {
    try {
      fs.closeSync(fd);
    } catch {
      // A close failure changes nothing after the header was read.
    }
  }
}

const shardCache = new Map<string, { stamp: string; result: PolyGgufShardLayout | null }>();

function loadShard(filePath: string): PolyGgufShardLayout | null {
  const abs = path.resolve(filePath);
  let stat: fs.Stats;
  try {
    stat = fs.statSync(abs);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.size <= 0) return null;
  const stamp = `${stat.size}:${stat.mtimeMs}`;
  const cached = shardCache.get(abs);
  if (cached && cached.stamp === stamp) return cached.result;
  const result = parseShard(abs, stat.size);
  if (shardCache.size >= CACHE_LIMIT) {
    const oldest = shardCache.keys().next().value;
    if (oldest !== undefined) shardCache.delete(oldest);
  }
  shardCache.set(abs, { stamp, result });
  return result;
}

function shardPaths(abs: string): string[] | null {
  const dir = path.dirname(abs);
  const base = path.basename(abs);
  const hit = SHARD_RE.exec(base);
  if (!hit) return [abs];
  const prefix = hit[1];
  const index = Number(hit[2]);
  const total = Number(hit[3]);
  const ext = hit[4];
  if (!Number.isSafeInteger(total) || total < 1 || total > MAX_SPLIT_SHARDS || index < 1 || index > total) {
    return null;
  }
  return Array.from(
    { length: total },
    (_, i) => path.join(dir, `${prefix}-${String(i + 1).padStart(5, '0')}-of-${String(total).padStart(5, '0')}${ext}`),
  );
}

/** Measure every shard of a PolyStrata-served GGUF from its header. Returns
 *  null when any shard is missing/unreadable, a routed expert has an unknown
 *  encoding, or a split's shard names cannot be enumerated. */
export function readPolyLayout(modelPath: string): PolyGgufLayout | null {
  try {
    const abs = path.resolve(modelPath);
    const files = shardPaths(abs);
    if (!files) return null;
    const parsed: PolyGgufShardLayout[] = [];
    for (const file of files) {
      const shard = loadShard(file);
      if (!shard) return null;
      parsed.push(shard);
    }
    const first = parsed[0];
    if (!first) return null;
    const splitCount = first.splitCount;
    if (files.length === 1 && splitCount != null && splitCount > 1) return null;
    if (splitCount != null && splitCount > 1 && splitCount !== files.length) return null;
    let arch = first.arch;
    for (const shard of parsed) {
      if (shard.arch && arch && shard.arch !== arch) return null;
      if (!arch && shard.arch) arch = shard.arch;
    }
    const pick = <K extends 'name' | 'layers' | 'embedding' | 'experts' | 'headCount' | 'headCountKv' | 'keyLength'>(
      key: K,
    ): PolyGgufShardLayout[K] => {
      for (const shard of parsed) {
        if (shard[key] != null) return shard[key];
      }
      return undefined;
    };
    let expertBytes = 0;
    let denseBytes = 0;
    let pleBytes = 0;
    let tensorCount = 0;
    const gateMap = new Map<number, number>();
    const upMap = new Map<number, number>();
    for (const shard of parsed) {
      const shardPle = shard.pleBytes ?? 0;
      if (
        !Number.isSafeInteger(expertBytes + shard.expertBytes)
        || !Number.isSafeInteger(denseBytes + shard.denseBytes)
        || !Number.isSafeInteger(pleBytes + shardPle)
      ) {
        return null;
      }
      expertBytes += shard.expertBytes;
      denseBytes += shard.denseBytes;
      pleBytes += shardPle;
      tensorCount += shard.tensorCount;
      for (const [block, typeId] of shard.gateTypes ?? []) {
        if (!gateMap.has(block)) gateMap.set(block, typeId);
      }
      for (const [block, typeId] of shard.upTypes ?? []) {
        if (!upMap.has(block)) upMap.set(block, typeId);
      }
    }
    let mixedGateUp: PolyMixedGateUp | undefined;
    const blocks = [...gateMap.keys()].sort((a, b) => a - b);
    for (const block of blocks) {
      const upTypeId = upMap.get(block);
      const gateTypeId = gateMap.get(block)!;
      if (upTypeId !== undefined && gateTypeId !== upTypeId) {
        mixedGateUp = {
          block,
          gateType: ggmlTypeName(gateTypeId),
          upType: ggmlTypeName(upTypeId),
        };
        break;
      }
    }
    const name = pick('name');
    const layers = pick('layers');
    const embedding = pick('embedding');
    const experts = pick('experts');
    const headCount = pick('headCount');
    const headCountKv = pick('headCountKv');
    const keyLength = pick('keyLength');
    return {
      ...(arch ? { arch } : {}),
      ...(name ? { name } : {}),
      ...(layers != null ? { layers } : {}),
      ...(embedding != null ? { embedding } : {}),
      ...(experts != null ? { experts } : {}),
      ...(headCount != null ? { headCount } : {}),
      ...(headCountKv != null ? { headCountKv } : {}),
      ...(keyLength != null ? { keyLength } : {}),
      tensorCount,
      expertBytes,
      denseBytes,
      ...(pleBytes > 0 ? { pleBytes } : {}),
      ...(mixedGateUp ? { mixedGateUp } : {}),
      shardCount: files.length,
    };
  } catch {
    return null;
  }
}
