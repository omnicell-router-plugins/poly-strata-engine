/**
 * The image projector (`mmproj`) the vendor's front-end hands `strata-vision`.
 * Handles sibling discovery, self-projector guards, HIP/Metal/CUDA binary
 * selection, and structural VRAM/hardware compatibility.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { effectiveVisionOnGpu, type VisionDeviceChoice } from './arch-adapter.js';
import { readBuildMeta } from './capabilities.js';
import { resolveMachineContext, type PolyMachineContext } from './machine.js';
import type { PolyCatalogFamily } from './types.js';

const NULL_PROJECTOR: Record<string, true> = { '': true, off: true, none: true, no: true, '0': true };

function scanDir(dir: string, modelPath: string): string | undefined {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return undefined;
  }
  const candidates = entries
    .filter((entry) => entry.isFile() && /^mmproj.*\.gguf$/i.test(entry.name))
    .map((entry) => path.join(dir, entry.name))
    .filter((file) => path.resolve(file) !== path.resolve(modelPath))
    .map((file) => {
      try {
        return { file, size: fs.statSync(file).size };
      } catch {
        return { file, size: 0 };
      }
    })
    .sort((a, b) => b.size - a.size);
  return candidates[0]?.file;
}

export function resolveProjector(
  modelPath: string,
  explicit: string | undefined,
  modelsRoot?: string,
  candidates?: readonly string[],
): ProjectorChoice | null {
  const wanted = (explicit ?? '').trim();
  if (wanted && NULL_PROJECTOR[wanted.toLowerCase()]) return null;
  if (wanted) {
    const resolved = path.isAbsolute(wanted)
      ? path.resolve(wanted)
      : path.resolve(path.dirname(path.resolve(modelPath)), wanted);
    return { path: resolved, exists: fs.existsSync(resolved), explicit: true };
  }
  const self = path.resolve(modelPath);
  for (const candidate of candidates ?? []) {
    if (!candidate) continue;
    const resolved = path.resolve(candidate);
    if (resolved === self || !fs.existsSync(resolved)) continue;
    return { path: resolved, exists: true, explicit: false };
  }
  const root = modelsRoot ? path.resolve(modelsRoot) : undefined;
  let dir = path.dirname(path.resolve(modelPath));
  for (let depth = 0; depth < 5; depth += 1) {
    const found = scanDir(dir, modelPath);
    if (found) return { path: found, exists: true, explicit: false };
    if (root && dir === root) break;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

export interface ProjectorChoice {
  path: string;
  exists: boolean;
  /** True when the path came from the profile, not the sibling scan. */
  explicit: boolean;
}

export function isSelfProjector(projector: ProjectorChoice | null, modelPath: string): boolean {
  return Boolean(projector?.exists && path.resolve(projector.path) === path.resolve(modelPath));
}

export function visionBinary(engineDir: string, target = ''): string | undefined {
  const exe = process.platform === 'win32' ? '.exe' : '';
  const cpu = `strata-vision${exe}`;
  const names = target.startsWith('hip') ? [`strata-vision-hip${exe}`, cpu] : [cpu];
  for (const name of names) {
    const candidate = path.join(engineDir, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

export function visionConfig(input: {
  engineDir: string;
  modelPath: string;
  projector: string;
  target: string;
  vramMb?: number;
  arch?: string | null;
  besideGb?: number;
  layers?: number;
  experts?: number;
  family?: PolyCatalogFamily;
  visionDevice?: VisionDeviceChoice;
  machine?: PolyMachineContext;
}): Record<string, unknown> | undefined {
  const machine = input.machine ?? resolveMachineContext({
    target: input.target,
    vramMb: input.vramMb,
    buildMeta: readBuildMeta(input.engineDir),
  });
  const exeSuffix = machine.platform === 'win32' ? '.exe' : '';
  const cpu = path.join(input.engineDir, `strata-vision${exeSuffix}`);
  const cpuExists = fs.existsSync(cpu);
  const hip = machine.backend === 'hip';
  const hipExe = path.join(input.engineDir, `strata-vision-hip${exeSuffix}`);
  const hipExists = hip && fs.existsSync(hipExe);
  let wantsGpu = effectiveVisionOnGpu({
    besideGb: input.besideGb,
    arch: input.arch,
    family: input.family,
    layers: input.layers,
    experts: input.experts,
    vramMb: input.vramMb,
    choice: input.visionDevice,
    machine,
  });
  // If BUILD.json declares compiled HIP vision archs and none matches the
  // probed GPU, fall back safely to the CPU vision reader unless forced to GPU.
  if (
    hip
    && wantsGpu
    && input.visionDevice !== 'gpu'
    && machine.amdGfx?.length
    && machine.buildMeta?.visionArchs.length
  ) {
    const supported = machine.amdGfx.some((gfx) => machine.buildMeta!.visionArchs.includes(gfx));
    if (!supported) wantsGpu = false;
  }

  let exe: string;
  let gpu: boolean;
  if (wantsGpu && hip && hipExists) {
    exe = hipExe;
    gpu = true;
  } else if (wantsGpu && !hip && cpuExists) {
    exe = cpu;
    gpu = true;
  } else if (cpuExists) {
    exe = cpu;
    gpu = false;
  } else {
    return undefined;
  }

  const cpuExe = gpu && cpuExists && (machine.backend === 'metal' || (hip && path.resolve(cpu) !== path.resolve(exe)))
    ? cpu
    : undefined;
  return {
    exe,
    mmproj: input.projector,
    model: input.modelPath,
    gpu,
    max_tokens: gpu ? 1024 : 300,
    ...(cpuExe ? { cpu_exe: cpuExe } : {}),
    ...(gpu ? {} : { threads: Math.max(1, Math.floor(os.cpus().length / 2)) }),
  };
}
