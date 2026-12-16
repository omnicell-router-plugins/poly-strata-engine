/**
 * Cross-machine hardware context for PolyStrata launches: backend selection,
 * unified memory detection (Apple Silicon, AMD APU/iGPU, NVIDIA GB10/Jetson),
 * and lazy GPU ISA capability probing (`nvidia-smi` / `rocminfo`).
 */
import path from 'node:path';
import { runChild } from './assets.js';
import { readBuildMeta, type PolyBuildMeta } from './capabilities.js';
import { isWsl } from './cpu.js';

export type PolyBackend = 'cuda' | 'hip' | 'metal' | 'cpu';

export interface PolyGpuHardware {
  /** Minimum CUDA compute capability across visible GPUs as major*10 + minor
   *  (e.g. 75 = Turing, 80 = Ampere, 89 = Ada, 120 = Blackwell). */
  cudaSm?: number;
  /** Unique lowercase gfx targets reported by `rocminfo` (e.g. `['gfx1100']`). */
  amdGfx?: string[];
  probed: boolean;
}

export interface PolyMachineContext {
  platform: NodeJS.Platform;
  arch: string;
  wsl: boolean;
  target?: string;
  backend: PolyBackend;
  unified: boolean;
  vramMb?: number;
  ramBytes?: number;
  cudaSm?: number;
  amdGfx?: string[];
  buildMeta?: PolyBuildMeta | null;
}

const AMD_APU_GFX_RE = /^gfx(1103|1150|1151|1152)$/;
const hardwareCache = new Map<PolyBackend, PolyGpuHardware>();
const hardwareInFlight = new Map<PolyBackend, Promise<PolyGpuHardware>>();

export function backendForTarget(
  target: string | undefined,
  platform: NodeJS.Platform = process.platform,
  buildMeta?: PolyBuildMeta | null,
): PolyBackend {
  const t = target?.trim().toLowerCase();
  if (t === 'cpu') return 'cpu';
  if (t?.startsWith('hip') || t?.startsWith('rocm')) return 'hip';
  if (t === 'metal') return 'metal';
  if (t?.startsWith('cuda')) return 'cuda';
  if (buildMeta?.backend) return buildMeta.backend;
  return platform === 'darwin' ? 'metal' : 'cuda';
}

export function isUnifiedMemory(input: {
  target?: string;
  backend: PolyBackend;
  platform: NodeJS.Platform;
  arch: string;
  amdGfx?: readonly string[];
}): boolean {
  if (input.backend === 'metal') return true;
  if (input.target?.trim().toLowerCase() === 'hip-igpu') return true;
  if (
    input.backend === 'hip'
    && input.amdGfx
    && input.amdGfx.length > 0
    && input.amdGfx.every((gfx) => AMD_APU_GFX_RE.test(gfx))
  ) {
    return true;
  }
  if (input.backend === 'cuda' && input.platform === 'linux' && input.arch === 'arm64') return true;
  return false;
}

/** Parse `nvidia-smi --query-gpu=compute_cap --format=csv,noheader` lines and
 *  return the minimum SM across GPUs (the safest gate for multi-GPU setups). */
export function parseComputeCap(stdout: string): number | undefined {
  let minSm: number | undefined;
  for (const rawLine of stdout.split(/\r?\n/)) {
    const m = /^\s*(\d+)\.(\d+)\s*$/.exec(rawLine);
    if (!m) continue;
    const sm = Number(m[1]) * 10 + Number(m[2]);
    if (!Number.isFinite(sm) || sm <= 0) continue;
    minSm = minSm === undefined ? sm : Math.min(minSm, sm);
  }
  return minSm;
}

/** Extract unique lowercase `gfx*` GPU agent targets from `rocminfo` output. */
export function parseRocmGfx(stdout: string): string[] {
  const seen = new Set<string>();
  const re = /\bgfx(\d{3,4}[a-z]?)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(stdout)) !== null) {
    const token = `gfx${match[1].toLowerCase()}`;
    if (token === 'gfx000') continue;
    seen.add(token);
  }
  return [...seen];
}

/** Synchronously read a previously probed hardware summary, or null if not yet
 *  probed in this process. Never spawns. */
export function cachedGpuHardware(backend: PolyBackend): PolyGpuHardware | null {
  return hardwareCache.get(backend) ?? null;
}

/** Lazily probe visible GPU architecture details once per backend per process.
 *  All errors/timeouts degrade softly to `{ probed: true }`. */
export async function probeGpuHardware(backend: PolyBackend): Promise<PolyGpuHardware> {
  const cached = hardwareCache.get(backend);
  if (cached) return cached;
  if (backend === 'metal' || backend === 'cpu') {
    const empty: PolyGpuHardware = { probed: true };
    hardwareCache.set(backend, empty);
    return empty;
  }
  const existing = hardwareInFlight.get(backend);
  if (existing) return existing;

  const task = (async (): Promise<PolyGpuHardware> => {
    try {
      if (backend === 'cuda') {
        const res = await runChild('nvidia-smi', ['--query-gpu=compute_cap', '--format=csv,noheader'], {
          timeoutMs: 3000,
          includeProxy: false,
        });
        const cudaSm = res.ok ? parseComputeCap(res.lines.join('\n')) : undefined;
        const hw: PolyGpuHardware = { ...(cudaSm !== undefined ? { cudaSm } : {}), probed: true };
        hardwareCache.set(backend, hw);
        return hw;
      }
      const res = await runChild('rocminfo', [], { timeoutMs: 3000, includeProxy: false });
      const amdGfx = res.ok ? parseRocmGfx(res.lines.join('\n')) : [];
      const hw: PolyGpuHardware = { ...(amdGfx.length > 0 ? { amdGfx } : {}), probed: true };
      hardwareCache.set(backend, hw);
      return hw;
    } catch {
      const fallback: PolyGpuHardware = { probed: true };
      hardwareCache.set(backend, fallback);
      return fallback;
    } finally {
      hardwareInFlight.delete(backend);
    }
  })();

  hardwareInFlight.set(backend, task);
  return task;
}

export function resolveMachineContext(input: {
  target?: string;
  vramMb?: number;
  ramBytes?: number;
  binary?: string;
  buildMeta?: PolyBuildMeta | null;
  gpuHw?: PolyGpuHardware | null;
  platform?: NodeJS.Platform;
  arch?: string;
  wsl?: boolean;
}): PolyMachineContext {
  const platform = input.platform ?? process.platform;
  const arch = input.arch ?? process.arch;
  const buildMeta = input.buildMeta ?? (input.binary ? readBuildMeta(path.dirname(input.binary)) : null);
  const backend = backendForTarget(input.target, platform, buildMeta);
  const gpuHw = input.gpuHw ?? cachedGpuHardware(backend);
  const cudaSm = gpuHw?.cudaSm;
  const amdGfx = gpuHw?.amdGfx;
  const wsl = input.wsl ?? (platform === process.platform ? isWsl() : false);
  const unified = isUnifiedMemory({
    target: input.target,
    backend,
    platform,
    arch,
    amdGfx,
  });
  return {
    platform,
    arch,
    wsl,
    ...(input.target !== undefined ? { target: input.target } : {}),
    backend,
    unified,
    ...(input.vramMb !== undefined ? { vramMb: input.vramMb } : {}),
    ...(input.ramBytes !== undefined ? { ramBytes: input.ramBytes } : {}),
    ...(cudaSm !== undefined ? { cudaSm } : {}),
    ...(amdGfx && amdGfx.length > 0 ? { amdGfx } : {}),
    ...(buildMeta ? { buildMeta } : {}),
  };
}

/** Test seam: drop cached GPU hardware probe results. */
export function resetMachineProbeCache(): void {
  hardwareCache.clear();
  hardwareInFlight.clear();
}
