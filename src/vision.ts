/**
 * The image projector (`mmproj`) the vendor's front-end hands `strata-vision`.
 * PolyStrata pins one per vision family, and a catalog install keeps it at the
 * repository root while the weights sit in a size subfolder — so the search
 * walks the weights' parents, never the whole models tree.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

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

/** The projector this launch uses: the operator's pin when set (even a typo —
 *  the runner's preflight names it), else the largest `mmproj*.gguf` beside the
 *  weights, walking up to five parents and never past the models root. An
 *  explicit off-sentinel (`off`, the console's vision switch) resolves to
 *  nothing at all — a switch that means "don't read images" must not be
 *  overridden by the very file it is trying to ignore. */
export function resolveProjector(modelPath: string, explicit: string | undefined, modelsRoot?: string): ProjectorChoice | null {
  const wanted = (explicit ?? '').trim();
  if (wanted && NULL_PROJECTOR[wanted.toLowerCase()]) return null;
  if (wanted) {
    const resolved = path.isAbsolute(wanted)
      ? path.resolve(wanted)
      : path.resolve(path.dirname(path.resolve(modelPath)), wanted);
    return { path: resolved, exists: fs.existsSync(resolved), explicit: true };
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

/** A pin that names the WEIGHTS is a file-picker mis-pick, never a projector:
 *  handed to `strata-vision --mmproj`, an LLM GGUF either fails to load or
 *  reads nonsense. The preflight refuses it by name instead of writing it into
 *  the run config (a real archive had `vision.mmproj` == the model file). */
export function isSelfProjector(projector: ProjectorChoice | null, modelPath: string): boolean {
  return Boolean(projector?.exists && path.resolve(projector.path) === path.resolve(modelPath));
}

/** The vendor's image reader beside the engine binary: HIP installs carry a
 *  HIP reader plus the CPU one, CUDA and macOS carry the one program. */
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

/** The run config's `vision` block, exactly as the vendor writes it. */
export function visionConfig(input: {
  engineDir: string;
  modelPath: string;
  projector: string;
  target: string;
}): Record<string, unknown> | undefined {
  const exe = visionBinary(input.engineDir, input.target);
  if (!exe) return undefined;
  const hip = input.target.startsWith('hip');
  const gpu = hip ? path.basename(exe).startsWith('strata-vision-hip') : input.target !== '' && input.target !== 'cpu';
  const cpu = path.join(input.engineDir, `strata-vision${process.platform === 'win32' ? '.exe' : ''}`);
  const cpuExe = hip && gpu && fs.existsSync(cpu) && path.resolve(cpu) !== path.resolve(exe) ? cpu : undefined;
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
