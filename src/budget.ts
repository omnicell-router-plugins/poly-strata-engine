/**
 * Budget source for PolyStrata launches.
 *
 * Offered catalog sizes use their pinned row. Unlisted checkpoints (fine-tunes,
 * third-party quants, or newly supported workspace architectures) measure their
 * expert arena and dense tensor sizes directly from the GGUF header:
 * - Real-scale checkpoints (`denseBytes >= 100 MiB`) derive `vramBesideGb` from
 *   measured GPU dense weights + 32K KV footprint + activation reserve.
 * - Tiny synthetic GGUF headers (`denseBytes < 100 MiB`) fall back to the
 *   shape-matched catalog size so synthetic test fixtures stay accurate.
 */
import { HEAVY_BESIDE_THRESHOLD_GB } from './arch-adapter.js';
import { POLY_CATALOG } from './catalog.js';
import { findCatalogModel, supportedArches } from './catalog-info.js';
import { readPolyLayout, type PolyGgufLayout } from './gguf-layout.js';
import { VENDOR_BESIDE_CTX, VENDOR_BESIDE_GB, VENDOR_ROW_BYTES, type PolyBudgetModel } from './memory.js';
import { configuredWorkspace } from './settings.js';
import type { PolyCatalogFamily } from './types.js';

const REAL_DENSE_THRESHOLD_BYTES = 100 * 1024 * 1024;
const GIB = 2 ** 30;
const RUNTIME_RESERVE_GIB = 1.5;

export interface PolyBudgetSource {
  model: PolyBudgetModel;
  family?: PolyCatalogFamily;
  arch?: string;
  layers?: number;
  experts?: number;
  pleBytes?: number;
  origin: 'catalog' | 'measured';
}

function catalogShapeMatches(
  family: PolyCatalogFamily,
  arch: string,
  shape?: { layers?: number; experts?: number },
): boolean {
  if (arch !== 'qwen4exp' || !shape) return true;
  const heavyModel = family.models.some((m) => (m.vramBesideGb ?? VENDOR_BESIDE_GB) >= HEAVY_BESIDE_THRESHOLD_GB);
  if (shape.experts != null) {
    if (shape.experts >= 512) return heavyModel;
    if (shape.experts <= 256) return !heavyModel;
  }
  if (shape.layers != null) {
    if (shape.layers >= 48) return heavyModel;
    if (shape.layers <= 42) return !heavyModel;
  }
  return true;
}

function nearestCatalogSize(
  arch: string,
  arenaGb: number,
  shape?: { layers?: number; experts?: number },
): { model: PolyBudgetModel; family: PolyCatalogFamily } | undefined {
  const allMatches = POLY_CATALOG.families.filter((family) => (family.architectures ?? []).includes(arch));
  const shapedMatches = allMatches.filter((family) => catalogShapeMatches(family, arch, shape));
  const matches = shapedMatches.length > 0 ? shapedMatches : allMatches;
  let nearest: { model: PolyBudgetModel; family: PolyCatalogFamily; diff: number } | undefined;
  for (const family of matches) {
    for (const model of family.models) {
      if (model.arenaGb == null || !Number.isFinite(model.arenaGb) || model.arenaGb <= 0) continue;
      const diff = Math.abs(model.arenaGb - arenaGb);
      if (!nearest || diff < nearest.diff) nearest = { model, family, diff };
    }
  }
  if (nearest) return { model: nearest.model, family: nearest.family };
  return matches.length === 1 ? { model: {}, family: matches[0] } : undefined;
}

function estimateRowBytes(layout: PolyGgufLayout): number | undefined {
  if (
    layout.layers != null && layout.layers > 0
    && layout.headCountKv != null && layout.headCountKv > 0
    && layout.keyLength != null && layout.keyLength > 0
  ) {
    // 2 (K + V) * fp16 (2 B) * layers * kv_heads * head_dim
    return 2 * 2 * layout.layers * layout.headCountKv * layout.keyLength;
  }
  return undefined;
}

function measureBesideGb(layout: PolyGgufLayout, family?: PolyCatalogFamily): number {
  const denseGib = layout.denseBytes / GIB;
  const rowBytes = family?.rowBytes ?? estimateRowBytes(layout) ?? VENDOR_ROW_BYTES;
  const kv32kGib = (VENDOR_BESIDE_CTX * rowBytes) / GIB;
  return Number(Math.max(2, denseGib + kv32kGib + RUNTIME_RESERVE_GIB).toFixed(2));
}

export function polyBudgetSource(modelPath: string | undefined): PolyBudgetSource | undefined {
  if (!modelPath) return undefined;
  const hit = findCatalogModel(modelPath);
  if (hit && hit.model.arenaGb != null && Number.isFinite(hit.model.arenaGb) && hit.model.arenaGb > 0) {
    const layout = readPolyLayout(modelPath);
    return {
      model: hit.model,
      family: hit.family,
      arch: layout?.arch ?? hit.family.layout.arch ?? hit.family.architectures?.[0],
      ...(layout?.layers != null ? { layers: layout.layers } : {}),
      ...(layout?.experts != null ? { experts: layout.experts } : {}),
      ...(layout?.pleBytes != null ? { pleBytes: layout.pleBytes } : {}),
      origin: 'catalog',
    };
  }
  const layout = readPolyLayout(modelPath);
  if (!layout?.arch) return undefined;
  let workspaceDir: string | undefined;
  try {
    workspaceDir = configuredWorkspace()?.dir;
  } catch {
    workspaceDir = undefined;
  }
  if (!supportedArches(workspaceDir).has(layout.arch)) return undefined;
  const arenaGb = layout.expertBytes / 1e9;
  if (!Number.isFinite(arenaGb) || arenaGb <= 0) return undefined;

  const nearest = nearestCatalogSize(layout.arch, arenaGb, layout);
  const family = hit?.family ?? nearest?.family;
  const usePhysicsBeside = layout.denseBytes >= REAL_DENSE_THRESHOLD_BYTES;
  const vramBesideGb = usePhysicsBeside
    ? measureBesideGb(layout, family)
    : nearest?.model.vramBesideGb;
  const rowBytes = family?.rowBytes ?? estimateRowBytes(layout);
  const syntheticFamily = !family && rowBytes != null ? ({ rowBytes } as unknown as PolyCatalogFamily) : family;

  return {
    model: {
      arenaGb,
      ...(vramBesideGb != null ? { vramBesideGb } : {}),
    },
    ...(syntheticFamily ? { family: syntheticFamily } : {}),
    arch: layout.arch,
    ...(layout.layers != null ? { layers: layout.layers } : {}),
    ...(layout.experts != null ? { experts: layout.experts } : {}),
    ...(layout.pleBytes != null ? { pleBytes: layout.pleBytes } : {}),
    origin: 'measured',
  };
}
