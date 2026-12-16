/**
 * Binary, build, and workspace capability introspection for PolyStrata.
 *
 * Instead of assuming one hardcoded strata-poly binary release or a fixed
 * setup.py copy, we inspect what is actually installed on this machine:
 * - `BUILD.json` next to `strata-poly` (backend, CUDA major version, compiled
 *   GPU archs, vision archs, library dirs);
 * - `strata-poly --help` (actual CLI flags and accepted `--kv` formats);
 * - `setup.py` in the workspace (`POLY_GGUF_ARCHS`, newly added architectures).
 *
 * Results are cached per file fingerprint (`path:size:mtimeMs`) so steady-state
 * calls cost nothing and never spawn subprocesses in synchronous hooks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { runChild } from './assets.js';

export type PolyBuildBackend = 'cuda' | 'hip' | 'metal' | 'cpu';

export interface PolyBuildMeta {
  backend?: PolyBuildBackend;
  version?: string;
  cuda?: string;
  cudaMajor?: number;
  archs: string[];
  vision?: boolean;
  visionArchs: string[];
  libDirs: string[];
  cudaDirs: string[];
}

export interface PolyBinaryCapabilities {
  flags: ReadonlySet<string>;
  kvFormats: ReadonlySet<string>;
  probed: boolean;
}

const MAX_CACHE = 32;
const MAX_SETUP_BYTES = 2 * 1024 * 1024;
const KV_TOKEN_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/i;

const buildMetaCache = new Map<string, { stamp: string; value: PolyBuildMeta | null }>();
const binaryCapCache = new Map<string, PolyBinaryCapabilities>();
const binaryInFlight = new Map<string, Promise<PolyBinaryCapabilities | null>>();
const workspaceArchCache = new Map<string, { stamp: string; value: ReadonlySet<string> }>();

function setBounded<K, V>(map: Map<K, V>, key: K, value: V): void {
  if (map.size >= MAX_CACHE) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((s) => s.trim());
}

function normalizeBuildBackend(value: unknown): PolyBuildBackend | undefined {
  if (typeof value !== 'string') return undefined;
  const lower = value.trim().toLowerCase();
  if (lower === 'cuda') return 'cuda';
  if (lower === 'hip' || lower === 'rocm') return 'hip';
  if (lower === 'metal') return 'metal';
  if (lower === 'cpu') return 'cpu';
  return undefined;
}

/** Read and cache `<engineDir>/BUILD.json` keyed by file size and mtime. */
export function readBuildMeta(engineDir: string | undefined): PolyBuildMeta | null {
  if (!engineDir) return null;
  const file = path.join(path.resolve(engineDir), 'BUILD.json');
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    return null;
  }
  if (!stat.isFile()) return null;
  const stamp = `${stat.size}:${stat.mtimeMs}`;
  const cached = buildMetaCache.get(file);
  if (cached && cached.stamp === stamp) return cached.value;

  let value: PolyBuildMeta | null = null;
  try {
    const raw: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const rec = raw as Record<string, unknown>;
      const cuda = typeof rec.cuda === 'string' && rec.cuda.trim() ? rec.cuda.trim() : undefined;
      const cudaMatch = cuda ? /^(\d+)/.exec(cuda) : null;
      const rawMajor = typeof rec.cuda_major === 'number' && Number.isInteger(rec.cuda_major)
        ? rec.cuda_major
        : cudaMatch ? Number(cudaMatch[1]) : undefined;
      const archsRaw = asStringList(rec.archs);
      const gpuArchsRaw = asStringList(rec.gpu_archs);
      value = {
        ...(normalizeBuildBackend(rec.backend) ? { backend: normalizeBuildBackend(rec.backend) } : {}),
        ...(typeof rec.version === 'string' && rec.version.trim() ? { version: rec.version.trim() } : {}),
        ...(cuda ? { cuda } : {}),
        ...(rawMajor !== undefined ? { cudaMajor: rawMajor } : {}),
        archs: archsRaw.length > 0 ? archsRaw : gpuArchsRaw,
        ...(typeof rec.vision === 'boolean' ? { vision: rec.vision } : {}),
        visionArchs: asStringList(rec.vision_archs),
        libDirs: asStringList(rec.lib_dirs),
        cudaDirs: asStringList(rec.cuda_dirs),
      };
    }
  } catch {
    value = null;
  }
  setBounded(buildMetaCache, file, { stamp, value });
  return value;
}

/** Pure parser for `strata-poly --help` stdout/stderr. Real strata-poly exits
 *  with status 1 when printing usage, so callers pass the output regardless of
 *  exit code. */
export function parsePolyHelp(helpText: string): PolyBinaryCapabilities {
  const flags = new Set<string>();
  const kvFormats = new Set<string>();
  const flagRe = /(?:^|[\s([,/])(--[a-z][a-z0-9-]*)/gi;
  let match: RegExpExecArray | null;
  while ((match = flagRe.exec(helpText)) !== null) {
    flags.add(match[1].toLowerCase());
  }

  const lines = helpText.split(/\r?\n/);
  const kvSections: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!/(?:^|\s)--kv(?:\s|=|,|\[|$)/i.test(line)) continue;
    kvSections.push(line);
    for (let j = i + 1; j < Math.min(lines.length, i + 8); j += 1) {
      const next = lines[j];
      if (/^\s*--[a-z]/i.test(next) || /^\s*-[a-z],/i.test(next)) break;
      kvSections.push(next);
    }
  }
  const addKvFormat = (raw: string) => {
    const token = raw.trim()
      .replace(/\s*\([^)]*\)\s*$/, '')
      .replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '')
      .toLowerCase();
    if (!KV_TOKEN_RE.test(token) || ['auto', 'default', 'none'].includes(token)) return;
    kvFormats.add(token === 'fp4' ? 'nvfp4' : token);
  };
  const addKvList = (raw: string) => {
    for (const candidate of raw.split(/[,/|;]/)) addKvFormat(candidate);
  };

  for (const section of kvSections) {
    const groups = /[([{]([^)\]}]+)[)\]}]/g;
    let group: RegExpExecArray | null;
    while ((group = groups.exec(section)) !== null) {
      const contents = group[1];
      if (/[,/|;]/.test(contents)) addKvList(contents);
      else addKvFormat(contents);
    }

    const descriptionRe = /\b(?:formats?|types?)\s*:\s*([^\r\n]+)/gi;
    let description: RegExpExecArray | null;
    while ((description = descriptionRe.exec(section)) !== null) {
      addKvList(description[1]);
    }
    if (/[,/|;]/.test(section)) addKvList(section);
  }

  return {
    flags,
    kvFormats,
    probed: flags.size > 0,
  };
}

/** Build a clean environment with library search directories prepended for the
 *  target OS (`PATH` on Windows handling mixed-case `Path`, `LD_LIBRARY_PATH`
 *  on Linux, `DYLD_LIBRARY_PATH` on macOS). */
export function withLibDirsEnv(
  baseEnv: NodeJS.ProcessEnv,
  libDirs: readonly string[],
  platform: NodeJS.Platform = process.platform,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(baseEnv)) {
    if (typeof value !== 'string') continue;
    if (platform === 'win32' && key.toLowerCase() === 'path') {
      out.PATH = out.PATH ? `${out.PATH};${value}` : value;
    } else {
      out[key] = value;
    }
  }
  const clean = [...new Set(libDirs.map((dir) => dir.trim()).filter(Boolean))];
  if (clean.length === 0) return out;
  const varName = platform === 'win32'
    ? 'PATH'
    : platform === 'linux'
      ? 'LD_LIBRARY_PATH'
      : platform === 'darwin'
        ? 'DYLD_LIBRARY_PATH'
        : null;
  if (!varName) return out;
  const sep = platform === 'win32' ? ';' : ':';
  const existing = (out[varName] ?? '').split(sep).map((s) => s.trim()).filter(Boolean);
  const existingLower = platform === 'win32'
    ? new Set(clean.map((d) => d.toLowerCase()))
    : new Set(clean);
  const tail = existing.filter((d) => !existingLower.has(platform === 'win32' ? d.toLowerCase() : d));
  out[varName] = [...clean, ...tail].join(sep);
  return out;
}

function binaryStamp(binary: string | undefined): string | null {
  if (!binary) return null;
  const abs = path.resolve(binary);
  try {
    const stat = fs.statSync(abs);
    if (!stat.isFile()) return null;
    return `${abs}:${stat.size}:${stat.mtimeMs}`;
  } catch {
    return null;
  }
}

/** Synchronously return previously probed binary capabilities, or null if this
 *  binary version has not been probed yet. Never spawns. */
export function cachedBinaryCapabilities(binary: string | undefined): PolyBinaryCapabilities | null {
  const stamp = binaryStamp(binary);
  if (!stamp) return null;
  return binaryCapCache.get(stamp) ?? null;
}

/** Probe `strata-poly --help` asynchronously (with runtime library paths on env)
 *  and cache accepted flags and `--kv` formats for the binary's fingerprint. */
export async function probeBinaryCapabilities(
  binary: string | undefined,
  libDirs: readonly string[] = [],
): Promise<PolyBinaryCapabilities | null> {
  const stamp = binaryStamp(binary);
  if (!stamp || !binary) return null;
  const cached = binaryCapCache.get(stamp);
  if (cached) return cached;

  const flightKey = `${stamp}|${libDirs.join('|')}`;
  const existing = binaryInFlight.get(flightKey);
  if (existing) return existing;

  const task = (async () => {
    try {
      const abs = path.resolve(binary);
      const result = await runChild(abs, ['--help'], {
        cwd: path.dirname(abs),
        timeoutMs: 4000,
        env: withLibDirsEnv(process.env, libDirs),
        includeProxy: false,
      });
      const text = result.lines.join('\n');
      const parsed = parsePolyHelp(text);
      if (parsed.probed) {
        setBounded(binaryCapCache, stamp, parsed);
        return parsed;
      }
      return null;
    } catch {
      return null;
    } finally {
      binaryInFlight.delete(flightKey);
    }
  })();

  binaryInFlight.set(flightKey, task);
  return task;
}

/** Extract `POLY_GGUF_ARCHS` and `"arch": "..."` architecture strings from a
 *  workspace checkout's `setup.py`, so operator updates that teach `strata-poly`
 *  new GGUF architectures are recognized immediately without a plugin update. */
export function readWorkspaceArches(workspace: string | undefined): ReadonlySet<string> {
  if (!workspace) return new Set();
  const file = path.join(path.resolve(workspace), 'setup.py');
  let stat: fs.Stats;
  try {
    stat = fs.statSync(file);
  } catch {
    return new Set();
  }
  if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_SETUP_BYTES) return new Set();
  const stamp = `${stat.size}:${stat.mtimeMs}`;
  const cached = workspaceArchCache.get(file);
  if (cached && cached.stamp === stamp) return cached.value;

  const arches = new Set<string>();
  const addToken = (raw: string) => {
    const token = raw.trim();
    if (/^[a-z0-9][a-z0-9_-]{1,31}$/.test(token)) arches.add(token);
  };
  try {
    const text = fs.readFileSync(file, 'utf8');
    // Match `POLY_GGUF_ARCHS = ( ... )` / `{ ... }` / `[ ... ]`.
    const setBlockRe = /POLY_GGUF_ARCHS\s*=\s*[[({]([\s\S]*?)[\])}]/g;
    let block: RegExpExecArray | null;
    while ((block = setBlockRe.exec(text)) !== null) {
      const strRe = /['"]([^'"]+)['"]/g;
      let lit: RegExpExecArray | null;
      while ((lit = strRe.exec(block[1])) !== null) addToken(lit[1]);
    }
    // Also scan `"arch": "..."` entries inside family tables (`QWEN4_FAMILIES`, etc.).
    const archFieldRe = /['"]arch['"]\s*:\s*['"]([a-z0-9][a-z0-9_-]{1,31})['"]/g;
    let field: RegExpExecArray | null;
    while ((field = archFieldRe.exec(text)) !== null) addToken(field[1]);
  } catch {
    return new Set();
  }
  setBounded(workspaceArchCache, file, { stamp, value: arches });
  return arches;
}

/** Test seam: clear cached BUILD.json, --help, and setup.py reads. */
export function resetCapabilitiesCache(): void {
  buildMetaCache.clear();
  binaryCapCache.clear();
  binaryInFlight.clear();
  workspaceArchCache.clear();
}
