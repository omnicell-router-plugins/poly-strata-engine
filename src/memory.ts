/**
 * PolyStrata's run budget, from the vendor's own `setup.py` memory model
 * (`poly_beside_gb`, `poly_held_gb`, `poly_ram_need`, the context row table):
 * the card holds as many routed experts as fit beside the dense weights,
 * caches, buffers and reserve, and the rest stay in the OS file cache.
 *
 * The numbers are a model budget, not a host total: VRAM is what the launch
 * occupies, RAM is the expert bytes the card cannot hold.
 */
import os from 'node:os';
import type { EngineRamResident } from '../../../backend/src/local/engine-runtime.js';
import type { PolyCatalogFamily, PolyCatalogModel } from './types.js';

const GIB = 2 ** 30;
const GB = 1e9;
/** Decimal GB per GiB (`setup.py`'s 1.073741824 factor). */
const GB_PER_GIB = GIB / GB;
/** `setup.py` `GLM_VRAM_BESIDE_GB`: VRAM a size takes before any expert, at 32K. */
export const VENDOR_BESIDE_GB = 12;
/** `setup.py` `GLM_ROW_BYTES`: VRAM one context token takes in the attention caches. */
export const VENDOR_ROW_BYTES = 28160;
/** The context length `vram_beside_gb` is measured at; longer contexts take rows from the expert cache. */
export const VENDOR_BESIDE_CTX = 32768;
/** `setup.py` `poly_fits` slack: RAM fit is checked with 2 GiB to spare. */
export const RAM_FIT_MARGIN_GIB = 2;

export function ramBudgetBytes(ramBytes: number, ramAvailableBytes?: number): number {
  if (ramAvailableBytes == null || ramAvailableBytes <= 0) return ramBytes;
  return Math.min(ramBytes, ramAvailableBytes);
}

export type PolyBudgetModel = Pick<PolyCatalogModel, 'arenaGb' | 'vramBesideGb'>;
export type PolyBudgetFamily = Pick<PolyCatalogFamily, 'rowBytes' | 'visionVramGb'>;

export interface PolyBudgetInput {
  model?: PolyBudgetModel;
  family?: PolyBudgetFamily;
  ctx: number;
  /** Detected VRAM of the launch card, MiB; absent = no estimate. */
  vramMb?: number;
  /** The resolved projector runs on the GPU (a GPU launch always does). */
  visionOnGpu: boolean;
}

export interface PolyLaunchBudget {
  /** VRAM the launch occupies: the fixed part plus the routed experts the card holds. */
  vramBytes: number;
  /** Experts the card cannot hold (decimal GB), read through the OS file cache. */
  ramBytes: number;
}

export function polyLaunchBudget(input: PolyBudgetInput): PolyLaunchBudget | null {
  const arenaGb = input.model?.arenaGb;
  if (arenaGb == null || !Number.isFinite(arenaGb) || arenaGb <= 0) return null;
  if (input.vramMb == null || !Number.isFinite(input.vramMb) || input.vramMb <= 0) return null;
  const besideGb = input.model?.vramBesideGb != null && input.model.vramBesideGb > 0
    ? input.model.vramBesideGb
    : VENDOR_BESIDE_GB;
  const visionGb = input.visionOnGpu && input.family?.visionVramGb != null && input.family.visionVramGb > 0
    ? input.family.visionVramGb
    : 0;
  const rowBytes = input.family?.rowBytes != null && input.family.rowBytes > 0
    ? input.family.rowBytes
    : VENDOR_ROW_BYTES;
  const extraRowsGib = input.ctx > VENDOR_BESIDE_CTX
    ? ((input.ctx - VENDOR_BESIDE_CTX) * rowBytes) / GIB
    : 0;
  const roomGib = Math.max(0, input.vramMb / 1024 - visionGb - extraRowsGib);
  // `poly_held_gb`: decimal GB of experts the card holds beside the fixed part.
  const heldGb = Math.min(arenaGb, Math.max(0, roomGib - besideGb) * GB_PER_GIB);
  return {
    vramBytes: Math.round((besideGb + visionGb + extraRowsGib) * GIB + heldGb * GB),
    ramBytes: Math.round((arenaGb - heldGb) * GB),
  };
}

export function polyRamResident(
  needBytes: number,
  where: { ramBytes?: number; ramAvailableBytes?: number },
): EngineRamResident {
  const total = where.ramBytes ?? os.totalmem();
  const availableBytes = ramBudgetBytes(total, where.ramAvailableBytes);
  return {
    bytes: needBytes,
    availableBytes,
    fits: needBytes <= 0 || needBytes + RAM_FIT_MARGIN_GIB * GIB <= availableBytes,
  };
}
