/**
 * Catalog readers: the vendor table is data, so every question about a model
 * (which family, which seed profile, which KV words) is answered from it —
 * never from a filename heuristic or a second hardcoded list.
 */
import path from 'node:path';
import { POLY_CATALOG } from './catalog.js';
import type { PolyCatalogFamily, PolyCatalogModel } from './types.js';

/** Every GGUF architecture the strata-poly engine has a code path for: the
 *  vendor's own table (families not carrying an override are `qwen35moe`). */
export const POLY_ARCHES: ReadonlySet<string> = new Set(
  POLY_CATALOG.families.flatMap((family) => family.architectures ?? []),
);
export function familyForArch(arch: string | undefined | null): PolyCatalogFamily | undefined {
  if (!arch) return undefined;
  const matches = POLY_CATALOG.families.filter((family) => (family.architectures ?? []).includes(arch));
  // `qwen35moe` is the shared default for many families: an arch alone then
  // says nothing about which one a renamed file belongs to.
  return matches.length === 1 ? matches[0] : undefined;
}

export interface CatalogFileHit {
  family: PolyCatalogFamily;
  model: PolyCatalogModel;
  /** Path of the matched file inside the model row. */
  filePath: string;
}

/** The catalog row a registry path belongs to, matched on the file's basename
 *  (the registry anchor is shard 1; a manual path may be any shard). */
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

/** KV cache types each family's engine code accepts. The vendor gates these
 *  per family (`POLY_KV`), so the form never offers a word the engine ignores. */
const KV_BY_FAMILY: Readonly<Record<string, readonly string[]>> = {
  qwen36: ['q8_0'],
  ornith: ['q8_0'],
  ornith122: ['q8_0'],
  tiel: ['q8_0'],
  minicpmv: ['q8_0'],
  kolibri: ['q8_0'],
  flint: ['q8_0'],
  lfm25: ['q8_0'],
  inkling: ['q8_0', 'fp8'],
  gemma4: ['int8', 'int8k'],
  qwen4: ['q8_0', 'q4_0', 'nvfp4'],
  'qwen4-gsq': ['q8_0', 'q4_0', 'nvfp4'],
};

export function kvOptionsForFamily(family: PolyCatalogFamily | undefined): string[] {
  if (!family) return [];
  return [...(KV_BY_FAMILY[family.id] ?? [])];
}

/** Families whose strata-poly engine streams attention caches from RAM when
 *  the operator opts in (the vendor's `POLY_KV_STREAMING`): `--kv-streaming
 *  on` translates to `--kv-resident 32768` from a 64K context. */
const KV_STREAMING_FAMILIES: ReadonlySet<string> = new Set(['ornith122', 'ornith', 'qwen36', 'tiel']);

export function familySupportsKvStreaming(family: PolyCatalogFamily | undefined): boolean {
  return Boolean(family && KV_STREAMING_FAMILIES.has(family.id));
}

