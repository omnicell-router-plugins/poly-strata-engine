/**
 * Architecture-driven compatibility rules for `strata-poly`.
 *
 * Model-specific decisions (accepted `--kv` types, `--kv-resident` RAM
 * streaming, PLE SSD streaming, vision GPU VRAM threshold, external drafter
 * constraints) use GGUF architecture, model geometry, probed binary
 * capabilities, and host hardware — never filename regexes or brand lists.
 * Host-wide policies such as Windows WDDM reserve floors are handled separately.
 */
import os from 'node:os';
import type { EngineStorageMedia } from '../../../backend/src/local/engine-runtime.js';
import { POLY_CATALOG } from './catalog.js';
import type { PolyBinaryCapabilities } from './capabilities.js';
import type { PolyBackend, PolyMachineContext } from './machine.js';
import { RAM_FIT_MARGIN_GIB, VENDOR_BESIDE_GB } from './memory.js';
import type { PolyCatalogFamily } from './types.js';

const GIB = 2 ** 30;
export type VisionDeviceChoice = 'auto' | 'gpu' | 'cpu';
export type PleModeChoice = 'auto' | 'direct' | 'mmap';
export type ResolvedPleMode = 'direct' | 'mmap' | 'auto';

export interface PolyKvRule {
  value: string;
  /** Backends supporting this KV kernel; omitted = all engine backends. */
  backends?: readonly PolyBackend[];
  /** Catalog family IDs for which the format is implemented. */
  familyIds?: readonly string[];
  /** Minimum NVIDIA SM compute capability required (e.g. 80 = Ampere+). */
  minCudaSm?: number;
}

export interface PolyArchSpec {
  /** `config.arch` value written to run configs when `server.py` branches on it. */
  configArch?: string;
  /** Non-fp16 `--kv` options implemented by `strata-poly` for this arch/family. */
  kv: readonly PolyKvRule[];
  /** Supports `--kv-resident 32768` (`--kv-streaming on`) at >= 64K ctx off WSL. */
  kvStreaming?: boolean;
  /** Catalog family IDs for which KV streaming is supported. */
  kvStreamingFamilyIds?: readonly string[];
  /** Supports `per_layer_token_embd` PLE tables (`STRATA_PLE_DIRECT=auto`). */
  hasPleSupport?: boolean;
  /** External drafters are unsupported on HIP or multi-slot `--parallel >= 2`. */
  externalDrafterNoHipOrParallel?: boolean;
}

/** Architecture and family rules verified against `strata-poly --help` and
 *  vendor `setup.py` (`POLY_KV`, `POLY_KV_STREAMING`, `serve/server.py`). */
export const ARCH_SPECS: Readonly<Record<string, PolyArchSpec>> = {
  qwen4exp: {
    configArch: 'qwen4exp',
    kv: [
      { value: 'q8_0' },
      { value: 'q4_0' },
      { value: 'nvfp4', backends: ['cuda'], minCudaSm: 80, familyIds: ['qwen4', 'qwen4-gsq'] },
    ],
    hasPleSupport: true,
  },
  qwen35moe: {
    kv: [{
      value: 'q8_0',
      familyIds: ['qwen36', 'ornith', 'ornith122', 'tiel', 'minicpmv'],
    }],
    kvStreaming: true,
    kvStreamingFamilyIds: ['qwen36', 'ornith', 'ornith122', 'tiel'],
  },
  gemma4: {
    kv: [{ value: 'int8' }, { value: 'int8k' }],
  },
  inkling2: {
    kv: [
      { value: 'q8_0', backends: ['cuda', 'hip', 'cpu'] },
      { value: 'fp8', backends: ['cuda'], minCudaSm: 80 },
    ],
    externalDrafterNoHipOrParallel: true,
  },
  inkling2_loop: {
    kv: [
      { value: 'q8_0', backends: ['cuda', 'hip', 'cpu'] },
      { value: 'fp8', backends: ['cuda'], minCudaSm: 80 },
    ],
    externalDrafterNoHipOrParallel: true,
  },
  flint: { kv: [{ value: 'q8_0' }] },
  kolibri1: { kv: [{ value: 'q8_0' }] },
  lfm2moe: { kv: [{ value: 'q8_0' }] },
  'glm5-next': { kv: [] },
  glm5next: { kv: [] },
  deepseek4: { kv: [] },
  clover_moe: { kv: [] },
};

export const KNOWN_POLY_ARCHES: readonly string[] = Object.keys(ARCH_SPECS);

export const HEAVY_MODEL_VISION_GPU_MIN_VRAM_GB = 23.5;
export const DEFAULT_VISION_GPU_MIN_VRAM_GB = 15.5;
export const HEAVY_BESIDE_THRESHOLD_GB = 9;

export function resolveModelArch(input: {
  arch?: string | null;
  family?: PolyCatalogFamily;
}): string | undefined {
  const direct = input.arch?.trim();
  if (direct) return direct;
  const layoutArch = input.family?.layout?.arch?.trim();
  if (layoutArch) return layoutArch;
  const familyArch = input.family?.architectures?.[0]?.trim();
  if (familyArch) return familyArch;
  if (input.family?.id) {
    const catalogFamily = POLY_CATALOG.families.find((entry) => entry.id === input.family!.id);
    const matchedArch = catalogFamily?.layout?.arch ?? catalogFamily?.architectures?.[0];
    if (matchedArch) return matchedArch;
  }
  return undefined;
}

function familyIdForArch(arch: string, family?: PolyCatalogFamily): string | undefined {
  if (family?.id) return family.id;
  const matches = POLY_CATALOG.families.filter((entry) =>
    (entry.architectures ?? []).includes(arch) || entry.layout?.arch === arch,
  );
  return matches.length === 1 ? matches[0].id : undefined;
}

function parseBuildSms(archs: readonly string[]): number[] {
  const out: number[] = [];
  for (const token of archs) {
    const match = /(?:^|[^0-9])sm_(\d{2,3})(?:[^0-9]|$)/i.exec(token) ?? /^(\d{2,3})$/.exec(token.trim());
    if (match) out.push(Number(match[1]));
  }
  return out;
}

/** Valid non-`fp16` `--kv` options for the resolved architecture, filtered by
 *  probed binary support, backend, and GPU compute capability. */
export function kvOptionsForArch(input: {
  arch?: string | null;
  family?: PolyCatalogFamily;
  machine?: PolyMachineContext;
  binaryCaps?: PolyBinaryCapabilities | null;
}): string[] {
  const arch = resolveModelArch(input);
  const spec = arch ? ARCH_SPECS[arch] : undefined;
  if (!arch || !spec) return [];

  const backend = input.machine?.backend;
  const familyId = familyIdForArch(arch, input.family);
  const buildSms = input.machine?.buildMeta?.archs ? parseBuildSms(input.machine.buildMeta.archs) : [];
  const caps = input.binaryCaps;

  return spec.kv
    .filter((rule) => {
      if (caps?.probed && caps.kvFormats.size > 0 && !caps.kvFormats.has(rule.value)) return false;
      if (backend && rule.backends && !rule.backends.includes(backend)) return false;
      if (rule.familyIds && (!familyId || !rule.familyIds.includes(familyId))) return false;
      if (rule.minCudaSm != null && backend === 'cuda') {
        if (input.machine?.cudaSm != null && input.machine.cudaSm < rule.minCudaSm) return false;
        if (buildSms.length > 0 && !buildSms.some((sm) => sm >= rule.minCudaSm!)) return false;
      }
      return true;
    })
    .map((rule) => rule.value);
}

/** Canonical `--kv` choice for launch/preview (`fp4` normalizes to `nvfp4`;
 *  anything unsupported by this arch/machine/binary degrades safely to `fp16`). */
export function effectiveKvType(input: {
  arch?: string | null;
  family?: PolyCatalogFamily;
  kv?: string;
  machine?: PolyMachineContext;
  binaryCaps?: PolyBinaryCapabilities | null;
}): string {
  const raw = input.kv?.trim().toLowerCase();
  if (!raw || raw === 'auto' || raw === 'fp16') return 'fp16';
  const normalized = raw === 'fp4' ? 'nvfp4' : raw;
  const allowed = kvOptionsForArch(input);
  return allowed.includes(normalized) ? normalized : 'fp16';
}

export function archSupportsKvStreaming(input: {
  arch?: string | null;
  family?: PolyCatalogFamily;
  binaryCaps?: PolyBinaryCapabilities | null;
}): boolean {
  const arch = resolveModelArch(input);
  const spec = arch ? ARCH_SPECS[arch] : undefined;
  if (!arch || !spec?.kvStreaming) return false;
  if (spec.kvStreamingFamilyIds) {
    const familyId = familyIdForArch(arch, input.family);
    if (!familyId || !spec.kvStreamingFamilyIds.includes(familyId)) return false;
  }
  if (input.binaryCaps?.probed && !input.binaryCaps.flags.has('--kv-resident')) return false;
  return true;
}

/** Structural VRAM floor for GPU vision encoding: heavy dense/context footprints
 *  (`vramBesideGb >= 9` or `qwen4exp` 48L/512E models) require 23.5 GiB before
 *  putting the image encoder on the GPU; lighter models use 15.5 GiB. */
export function visionMinGpuVramGb(input: {
  besideGb?: number;
  arch?: string | null;
  family?: PolyCatalogFamily;
  layers?: number;
  experts?: number;
}): number {
  if (input.besideGb != null && Number.isFinite(input.besideGb) && input.besideGb > 0) {
    return input.besideGb >= HEAVY_BESIDE_THRESHOLD_GB
      ? HEAVY_MODEL_VISION_GPU_MIN_VRAM_GB
      : DEFAULT_VISION_GPU_MIN_VRAM_GB;
  }
  const arch = resolveModelArch(input);
  if (arch === 'qwen4exp') {
    if ((input.experts != null && input.experts >= 512) || (input.layers != null && input.layers >= 48)) {
      return HEAVY_MODEL_VISION_GPU_MIN_VRAM_GB;
    }
    if ((input.experts != null && input.experts <= 256) || (input.layers != null && input.layers <= 42)) {
      return DEFAULT_VISION_GPU_MIN_VRAM_GB;
    }
  }
  const family = input.family;
  if (family) {
    const models = family.models?.length
      ? family.models
      : POLY_CATALOG.families.find((entry) => entry.id === family.id)?.models;
    if (models && models.length > 0) {
      const heavy = models.some((m) => (m.vramBesideGb ?? VENDOR_BESIDE_GB) >= HEAVY_BESIDE_THRESHOLD_GB);
      return heavy ? HEAVY_MODEL_VISION_GPU_MIN_VRAM_GB : DEFAULT_VISION_GPU_MIN_VRAM_GB;
    }
  }
  return DEFAULT_VISION_GPU_MIN_VRAM_GB;
}

export function effectiveVisionOnGpu(input: {
  besideGb?: number;
  arch?: string | null;
  family?: PolyCatalogFamily;
  layers?: number;
  experts?: number;
  vramMb?: number;
  choice?: VisionDeviceChoice;
  machine?: PolyMachineContext;
  gpuTarget?: boolean;
}): boolean {
  const isGpu = input.machine ? input.machine.backend !== 'cpu' : (input.gpuTarget ?? true);
  if (!isGpu || input.choice === 'cpu') return false;
  if (input.choice === 'gpu') return true;
  if (input.machine?.unified) return true;
  if (input.vramMb == null || !Number.isFinite(input.vramMb) || input.vramMb <= 0) return true;
  return input.vramMb / 1024 >= visionMinGpuVramGb(input);
}

export function effectivePleMode(input: {
  arch?: string | null;
  pleBytes?: number;
  choice?: PleModeChoice;
  extraArgs?: readonly string[];
  ramBytes?: number;
  ramAvailableBytes?: number;
  ramExpertsBytes?: number;
  storageMedia?: EngineStorageMedia;
}): ResolvedPleMode | null {
  const arch = input.arch?.trim();
  if (!arch || !ARCH_SPECS[arch]?.hasPleSupport) return null;
  if (input.pleBytes !== undefined && input.pleBytes <= 0) return null;
  if (input.extraArgs?.some((arg) => arg === '--ple-direct' || arg === '--ple-mmap')) return null;
  if (input.choice === 'direct' || input.choice === 'mmap') return input.choice;
  if (input.storageMedia === 'hdd' || input.storageMedia === 'network') return 'mmap';

  const pleBytes = input.pleBytes;
  if (pleBytes == null || !Number.isFinite(pleBytes) || pleBytes <= 0) return 'auto';

  const totalRam = input.ramBytes != null && Number.isFinite(input.ramBytes) && input.ramBytes > 0
    ? input.ramBytes
    : os.totalmem();
  const systemKeep = (totalRam >= 32 * GIB ? 8 : 4) * GIB;
  const expertsRam = input.ramExpertsBytes != null && Number.isFinite(input.ramExpertsBytes) && input.ramExpertsBytes > 0
    ? input.ramExpertsBytes
    : 0;
  const fitsTotal = expertsRam + pleBytes + systemKeep <= totalRam;
  const fitsAvail = input.ramAvailableBytes == null
    || !Number.isFinite(input.ramAvailableBytes)
    || input.ramAvailableBytes <= 0
    ? true
    : expertsRam + pleBytes + RAM_FIT_MARGIN_GIB * GIB <= input.ramAvailableBytes;
  return fitsTotal && fitsAvail ? 'mmap' : 'direct';
}

/** Whether to inject `STRATA_PLE_DIRECT` env configuration so PLE-bearing
 *  models adaptively or explicitly pick SSD direct streaming vs RAM mapping. */
export function shouldUsePleDirectEnv(input: {
  arch?: string | null;
  pleBytes?: number;
  extraArgs?: readonly string[];
}): boolean {
  return effectivePleMode(input) !== null;
}
