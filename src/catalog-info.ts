/**
 * Catalog readers and architecture discovery:
 * resolves pinned catalog rows (`modelPath` -> catalog entry) and exposes the
 * supported GGUF architecture set (catalog architectures unioned with live
 * workspace `setup.py` `POLY_GGUF_ARCHS`). Per-model runtime behavior lives in
 * `arch-adapter.ts` keyed strictly on GGUF architecture and geometry — never on
 * model filename regexes or hardcoded brand lists.
 */
import path from 'node:path';
import {
  DEFAULT_VISION_GPU_MIN_VRAM_GB,
  HEAVY_MODEL_VISION_GPU_MIN_VRAM_GB,
  KNOWN_POLY_ARCHES,
  archSupportsKvStreaming,
  effectiveKvType,
  effectiveVisionOnGpu,
  kvOptionsForArch,
  visionMinGpuVramGb,
  type VisionDeviceChoice,
} from './arch-adapter.js';
import { POLY_CATALOG } from './catalog.js';
import { readWorkspaceArches } from './capabilities.js';
import type { PolyCatalogFamily, PolyCatalogModel } from './types.js';

export {
  DEFAULT_VISION_GPU_MIN_VRAM_GB,
  HEAVY_MODEL_VISION_GPU_MIN_VRAM_GB,
  archSupportsKvStreaming,
  effectiveKvType,
  effectiveVisionOnGpu,
  kvOptionsForArch,
  visionMinGpuVramGb,
  type VisionDeviceChoice,
};

/** Every GGUF architecture `strata-poly` has a code path for in the shipped
 *  catalog and known architecture table. */
export const POLY_ARCHES: ReadonlySet<string> = new Set([
  ...POLY_CATALOG.families.flatMap((family) => [
    ...(family.architectures ?? []),
    ...(family.layout?.arch ? [family.layout.arch] : []),
  ]),
  ...KNOWN_POLY_ARCHES,
]);

/** Supported architectures including any newly added `POLY_GGUF_ARCHS` in the
 *  configured workspace's `setup.py`. */
export function supportedArches(workspace?: string): ReadonlySet<string> {
  const extra = readWorkspaceArches(workspace);
  if (extra.size === 0) return POLY_ARCHES;
  return new Set([...POLY_ARCHES, ...extra]);
}

export function familyForArch(arch: string | undefined | null): PolyCatalogFamily | undefined {
  if (!arch) return undefined;
  const matches = POLY_CATALOG.families.filter((family) =>
    (family.architectures ?? []).includes(arch) || family.layout?.arch === arch,
  );
  return matches.length === 1 ? matches[0] : undefined;
}

export interface PolyFamilyLookup {
  modelPath?: string;
  meta?: {
    arch?: string | null;
    name?: string | null;
    layers?: number;
    embedding?: number;
    experts?: number;
  } | null;
}

/** Resolve the catalog family for an exact catalog file or an unambiguous
 *  single-family GGUF architecture. Shared architectures (`qwen35moe`, `qwen4exp`)
 *  stay `undefined` for non-catalog checkpoints so the architecture adapter
 *  drives behavior cleanly from GGUF metadata and geometry. */
export function resolveFamily(input: PolyFamilyLookup): PolyCatalogFamily | undefined {
  if (input.modelPath) {
    const hit = findCatalogModel(input.modelPath);
    if (hit) return hit.family;
  }
  return familyForArch(input.meta?.arch);
}

export interface CatalogFileHit {
  family: PolyCatalogFamily;
  model: PolyCatalogModel;
  /** Path of the matched file inside the model row. */
  filePath: string;
}

/** The catalog row a registry path belongs to, matched on the file's basename. */
export function findCatalogModel(modelPath: string): CatalogFileHit | undefined {
  const base = path.basename(modelPath.replaceAll('\\', '/')).toLowerCase();
  for (const family of POLY_CATALOG.families) {
    for (const model of family.models) {
      const hit = model.files.find(
        (file) => path.basename(file.path.replaceAll('\\', '/')).toLowerCase() === base,
      );
      if (hit) return { family, model, filePath: hit.path };
    }
  }
  return undefined;
}

export function familyHasVision(family: PolyCatalogFamily | undefined): boolean {
  return Boolean(family?.models.some((model) => Boolean(model.mmproj)));
}
