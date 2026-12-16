/**
 * Installation facts: the engine's setup pins (workspace / data root /
 * interpreter), the directories the gateway owns, and the DLL search paths the
 * Python front-end hands the engine. Every read goes through the injected host
 * (ADR-0049 §4); nothing here imports a backend module.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readBuildMeta } from './capabilities.js';
import { polyHost, polyHomeDir } from './host.js';
import { CUDA_LIB_FILES, ENGINE_ID, FRONT_END_MARKER, TERMINAL_MARKERS, type PolySetupValues } from './types.js';

export type SetupNormalize =
  | { ok: true; setup: Record<string, string> }
  | { ok: false; error: string };

/** Validate + normalize the setup blob. Unknown keys are dropped, not folded. */
export function normalizeSetupValues(raw: unknown): SetupNormalize {
  if (raw == null) return { ok: true, setup: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'engine setup must be an object' };
  }
  const source = raw as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const key of ['workspace', 'dataRoot', 'python'] as const) {
    const value = source[key];
    if (value === undefined || value === null || value === '') continue;
    if (typeof value !== 'string') return { ok: false, error: `${key} must be a path string` };
    const trimmed = value.trim();
    if (trimmed) out[key] = trimmed;
  }
  return { ok: true, setup: out };
}

/** The stored pins. Absent when the plugin was loaded without a host (tests
 *  that only exercise pure helpers never reach this). */
export function storedSetup(): PolySetupValues {
  try {
    const raw = polyHost().readLocalModelSettings().engineSetup?.[ENGINE_ID];
    const normalized = normalizeSetupValues(raw);
    const setup = normalized.ok ? normalized.setup : {};
    return { workspace: setup.workspace, dataRoot: setup.dataRoot, python: setup.python };
  } catch {
    return {};
  }
}

function expandHome(value: string): string {
  if (value === '~') return os.homedir();
  if (value.startsWith('~/') || value.startsWith('~\\')) return path.join(os.homedir(), value.slice(2));
  return value;
}

/** The terminal directory for a pin: the pin itself, or its `terminal/` child
 *  when the operator pinned the checkout root. Unresolved pins come back
 *  as-is, so the caller's error names the directory the operator chose. */
export function resolveWorkspace(pin: string): string {
  const base = path.resolve(expandHome(pin.trim()));
  const candidates = [base, path.join(base, 'terminal')];
  for (const candidate of candidates) {
    if (TERMINAL_MARKERS.every((marker) => fs.existsSync(path.join(candidate, marker)))) return candidate;
  }
  return base;
}

function asDir(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function readJsonRecord(file: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Install directories a vendor settings blob names. The vendor's app writes
 *  `installs.<id>.directory`; its per-user settings writes `install_dir`. */
function pinsFromVendorSettings(file: string): string[] {
  const data = readJsonRecord(file);
  if (!data) return [];
  const out: string[] = [];
  const push = (value: unknown) => {
    const dir = asDir(value);
    if (dir) out.push(dir);
  };
  push(data.install_dir);
  push(data.installDir);
  const installs = data.installs;
  if (installs && typeof installs === 'object' && !Array.isArray(installs)) {
    for (const row of Object.values(installs as Record<string, unknown>)) {
      if (row && typeof row === 'object' && !Array.isArray(row)) {
        push((row as Record<string, unknown>).directory);
      }
    }
  }
  return out;
}

function vendorSettingsFiles(): string[] {
  const home = os.homedir();
  const files: string[] = [];
  if (process.platform === 'win32') {
    const roaming = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    files.push(path.join(roaming, 'PolyStrata', 'settings.json'));
    files.push(path.join(local, 'PolyStrata', 'app-settings.json'));
  } else {
    const config = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    const data = process.env.XDG_DATA_HOME || path.join(home, '.local', 'share');
    files.push(path.join(config, 'polystrata', 'settings.json'));
    files.push(path.join(data, 'polystrata', 'app-settings.json'));
  }
  return files;
}

function vendorAppInstallDirs(): string[] {
  const home = os.homedir();
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    return [path.join(local, 'PolyStrata', 'install')];
  }
  const data = process.env.XDG_DATA_HOME || path.join(home, '.local', 'share');
  return [path.join(data, 'polystrata', 'install')];
}

function conventionalDirs(): string[] {
  const home = os.homedir();
  const out = [
    path.join(home, 'PolyStrata'),
    path.join(home, 'PolyStrata-main'),
    path.join(home, 'Downloads', 'PolyStrata-main'),
    path.join(home, 'Desktop', 'PolyStrata'),
    path.join(home, 'Documents', 'PolyStrata'),
  ];
  if (process.platform === 'win32') {
    for (const drive of ['C:', 'D:', 'E:']) out.push(path.join(`${drive}${path.sep}`, 'PolyStrata'));
  }
  return out;
}

/** Explicit workspace override set by the operator (Engine setup or env var),
 *  distinct from background auto-discovery. */
export function explicitWorkspacePin(): string | null {
  const setupPin = storedSetup().workspace?.trim();
  if (setupPin) return setupPin;
  for (const key of ['POLYSTRATA_HOME', 'POLYSTRATA_DIR', 'STRATA_INSTALL_DIR'] as const) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  return null;
}

function discoveryPins(): string[] {
  const out: string[] = [];
  const add = (value: string | null | undefined) => {
    const dir = asDir(value);
    if (dir) out.push(dir);
  };
  add(process.env.POLYSTRATA_HOME);
  add(process.env.POLYSTRATA_DIR);
  add(process.env.STRATA_INSTALL_DIR);
  try {
    add(polyRuntimeDir());
  } catch {
    /* no host: nothing to discover under the gateway home */
  }
  for (const file of vendorSettingsFiles()) {
    for (const pin of pinsFromVendorSettings(file)) add(pin);
  }
  for (const dir of vendorAppInstallDirs()) add(dir);
  for (const dir of conventionalDirs()) add(dir);
  const seen = new Set<string>();
  return out.filter((pin) => {
    const resolved = path.resolve(expandHome(pin));
    const key = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The first complete terminal tree on this machine: the gateway-managed one,
 *  a vendor installer's, an env pin, or a checkout in a conventional place.
 *  Only trees with every `TERMINAL_MARKERS` entry are returned. */
export function discoverWorkspace(): string | null {
  for (const pin of discoveryPins()) {
    const dir = resolveWorkspace(pin);
    if (workspaceReady(dir)) return dir;
  }
  return null;
}

/** The workspace launches use: the operator's pin when set, else the first
 *  complete tree discovery finds. `pin` is what the setup row displays. */
export function configuredWorkspace(): { pin: string; dir: string } | null {
  const pin = storedSetup().workspace?.trim();
  if (pin) return { pin, dir: resolveWorkspace(pin) };
  const found = discoverWorkspace();
  return found ? { pin: found, dir: found } : null;
}

/** Markers a usable PolyStrata terminal folder must have. */
export function workspaceMissingMarkers(dir: string): string[] {
  return TERMINAL_MARKERS.filter((marker) => !fs.existsSync(path.join(dir, marker)));
}

/** The gateway-managed terminal root (`<OCR home>/engines/poly-strata-engine/terminal`). */
export function polyRuntimeDir(): string {
  return path.join(polyHomeDir(), 'terminal');
}

function managedRuntimeRoot(): string | null {
  try {
    return path.resolve(polyRuntimeDir());
  } catch {
    return null;
  }
}

export function samePath(left: string, right: string): boolean {
  const a = path.resolve(left);
  const b = path.resolve(right);
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

export function isManagedRuntime(dir: string): boolean {
  const root = managedRuntimeRoot();
  return root !== null && samePath(dir, root);
}

export function frontEndMarkerPath(dir: string): string {
  return path.join(dir, FRONT_END_MARKER);
}

export interface FrontEndState {
  version: string;
  installedAt: number;
}

export function readFrontEndState(dir: string): FrontEndState | null {
  const data = readJsonRecord(frontEndMarkerPath(dir));
  if (!data) return null;
  const version = asDir(data.version);
  const installedAt = typeof data.installedAt === 'number' ? data.installedAt : 0;
  return version ? { version, installedAt } : null;
}

/** A managed tree is complete only after the venv step wrote its marker; an
 *  operator-provided tree is complete when its source markers are there. */
export function workspaceReady(dir: string): boolean {
  if (workspaceMissingMarkers(dir).length > 0) return false;
  return !isManagedRuntime(dir) || fs.existsSync(frontEndMarkerPath(dir));
}

/** The gateway-owned data folder: tokenizer packs, run configs and logs. */
export function polyDataRoot(): string {
  const pin = storedSetup().dataRoot?.trim();
  if (pin) return path.resolve(expandHome(pin));
  return path.join(polyHomeDir(), 'data');
}

export interface PythonChoice {
  cmd: string;
  /** False only for an absolute path the operator pinned that is absent. */
  exists: boolean;
  /** True when the command was found in the workspace venv. */
  fromVenv: boolean;
}

function venvPythons(workspace: string): string[] {
  if (process.platform === 'win32') {
    return [
      path.join(workspace, '.venv', 'Scripts', 'python.exe'),
      path.join(workspace, 'venv', 'Scripts', 'python.exe'),
    ];
  }
  return [
    path.join(workspace, '.venv', 'bin', 'python'),
    path.join(workspace, 'venv', 'bin', 'python'),
  ];
}

/** The interpreter that runs `serve/server.py`: the operator's pin, else the
 *  workspace venv, else the platform's Python on PATH. A pinned absolute path
 *  that does not exist comes back with `exists: false` so the launch can name
 *  it instead of the interpreter's own ModuleNotFoundError. */
export function pythonFor(workspace: string): PythonChoice | null {
  const pinned = storedSetup().python?.trim();
  if (pinned) {
    const expanded = expandHome(pinned);
    const hasSeparator = expanded.includes('/') || expanded.includes('\\');
    const cmd = hasSeparator && !path.isAbsolute(expanded) ? path.resolve(workspace, expanded) : expanded;
    return { cmd, exists: !path.isAbsolute(cmd) || fs.existsSync(cmd), fromVenv: false };
  }
  for (const candidate of venvPythons(workspace)) {
    if (fs.existsSync(candidate)) return { cmd: candidate, exists: true, fromVenv: true };
  }
  for (const candidate of systemPythons()) {
    return { cmd: candidate, exists: true, fromVenv: false };
  }
  const fallback = process.platform === 'win32' ? 'python' : 'python3';
  return { cmd: fallback, exists: true, fromVenv: false };
}

/** Python installs that exist but are not on PATH. Windows' python.org
 *  installer is the common case: it creates the interpreter under
 *  `%LOCALAPPDATA%\Programs\Python` and only adds PATH when the operator asks. */
export function systemPythons(): string[] {
  const found: string[] = [];
  const add = (file: string) => {
    if (fs.existsSync(file) && !found.includes(file)) found.push(file);
  };
  const home = os.homedir();
  if (process.platform === 'win32') {
    const roots = [
      path.join(process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'Programs', 'Python'),
      process.env.ProgramFiles || path.join('C:', path.sep, 'Program Files'),
      process.env['ProgramFiles(x86)'] || path.join('C:', path.sep, 'Program Files (x86)'),
    ];
    for (const root of roots) {
      const versions = listDirs(root)
        .filter((name) => /^Python3\d+$/i.test(name))
        .sort()
        .reverse();
      for (const version of versions) add(path.join(root, version, 'python.exe'));
    }
  } else {
    const candidates = [
      path.join(home, '.pyenv', 'shims', 'python3'),
      path.join(home, '.local', 'share', 'mise', 'shims', 'python3'),
      '/opt/homebrew/bin/python3',
      '/usr/local/bin/python3',
      '/usr/bin/python3',
    ];
    for (const file of candidates) add(file);
  }
  return found;
}


function listDirs(dir: string): string[] {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    return [];
  }
}

function addExistingDir(found: Set<string>, dir: string): void {
  try {
    if (fs.statSync(dir).isDirectory()) found.add(dir);
  } catch {
    /* absent */
  }
}

function isDir(dir: string): boolean {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

export function cudaLibFilesFor(
  cudaMajor = 13,
  platform: NodeJS.Platform = process.platform,
): readonly string[] {
  const major = Number.isInteger(cudaMajor) && cudaMajor > 0 ? cudaMajor : 13;
  if (major === 13) return platform === 'win32' ? CUDA_LIB_FILES.win32 : CUDA_LIB_FILES.posix;
  return platform === 'win32'
    ? [`cublas64_${major}.dll`, `cudart64_${major}.dll`]
    : [`libcublas.so.${major}`, `libcudart.so.${major}`];
}

function isCudaLibFile(
  name: string,
  cudaMajor = 13,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const files = cudaLibFilesFor(cudaMajor, platform);
  if (platform === 'win32') {
    const lower = name.toLowerCase();
    return files.some((file) => lower === file);
  }
  return files.some((prefix) => name.startsWith(prefix));
}

/** The parent directories of the CUDA library files under `root`, depth-first:
 *  the vendor's `cuda_lib_dirs()` rglob. Symlinked dirs are not descended into
 *  (rglob does not either); symlinked FILES still match, as a glob would. */
function cudaDirsUnder(
  root: string,
  depth: number,
  found: Set<string>,
  cudaMajor: number,
): void {
  if (depth > 6) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      cudaDirsUnder(path.join(root, entry.name), depth + 1, found, cudaMajor);
    } else if (isCudaLibFile(entry.name, cudaMajor)) {
      found.add(root);
    }
  }
}

/** Every interpreter layout the front-end can run under: the venvs our own
 *  install builds, the vendored `python/` of a control-bundle tree, and a
 *  pinned interpreter's own prefix (`<prefix>/Scripts/python.exe`,
 *  `<prefix>/bin/python`). */
function sitePackageDirs(workspace: string): string[] {
  const prefixes = new Set<string>([
    path.join(workspace, '.venv'),
    path.join(workspace, 'venv'),
    path.join(workspace, 'python'),
  ]);
  const pinned = storedSetup().python?.trim();
  if (pinned) {
    const expanded = expandHome(pinned);
    if (path.isAbsolute(expanded)) prefixes.add(path.dirname(path.dirname(expanded)));
  }
  const out: string[] = [];
  const add = (dir: string) => {
    if (isDir(dir) && !out.includes(dir)) out.push(dir);
  };
  for (const prefix of prefixes) {
    if (process.platform === 'win32') {
      add(path.join(prefix, 'Lib', 'site-packages'));
    } else {
      for (const version of listDirs(path.join(prefix, 'lib'))) {
        add(path.join(prefix, 'lib', version, 'site-packages'));
      }
    }
  }
  return out;
}

/** Library directories the front-end hands the engine's child process. The
 *  order follows the vendor's `engine_step`: BUILD.json `lib_dirs` resolved
 *  inside the engine folder, then `cuda_dirs` (on non-HIP/Metal builds), then
 *  CUDA wheels under the front-end venv / Python site-packages matching the
 *  build's CUDA major version. Only directories that exist are returned. */
export function libDirsFor(workspace: string, engineDir: string): string[] {
  const found = new Set<string>();
  const meta = readBuildMeta(engineDir);
  if (meta && meta.libDirs.length > 0) {
    const root = path.resolve(engineDir);
    for (const entry of meta.libDirs) {
      const dir = path.isAbsolute(entry) ? entry : path.resolve(engineDir, entry);
      const rel = path.relative(root, dir);
      if (path.isAbsolute(entry) || (!rel.startsWith('..') && !path.isAbsolute(rel))) addExistingDir(found, dir);
    }
    return [...found];
  }
  if (meta?.backend === 'hip' || meta?.backend === 'metal') return [];
  if (meta && meta.cudaDirs.length > 0) {
    for (const entry of meta.cudaDirs) addExistingDir(found, entry);
    return [...found];
  }
  const cudaMajor = meta?.cudaMajor ?? 13;
  for (const site of sitePackageDirs(workspace)) {
    cudaDirsUnder(path.join(site, 'nvidia'), 0, found, cudaMajor);
  }
  return [...found];
}

function dirHasCudaLibs(
  dir: string,
  cudaMajor = 13,
  platform: NodeJS.Platform = process.platform,
): boolean {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  return entries.some((entry) => !entry.isDirectory() && isCudaLibFile(entry.name, cudaMajor, platform));
}

function envPathValue(env: NodeJS.ProcessEnv, key: string): string {
  if (typeof env[key] === 'string') return env[key]!;
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(env)) {
    if (k.toLowerCase() === lower && typeof v === 'string') return v;
  }
  return '';
}

function splitEnvPaths(raw: string, sep: ';' | ':'): string[] {
  const parts = sep === ':' ? raw.split(/:(?![\\/])/) : raw.split(sep);
  return parts.map((dir) => dir.trim()).filter(Boolean);
}

function systemCudaSearchDirs(
  cudaMajor: number,
  platform: NodeJS.Platform,
  env: NodeJS.ProcessEnv,
): string[] {
  const dirs: string[] = [];
  const sep = platform === 'win32' ? ';' : ':';
  if (platform === 'win32') {
    for (const dir of splitEnvPaths(envPathValue(env, 'PATH'), sep)) {
      dirs.push(dir);
    }
    const cudaPath = envPathValue(env, 'CUDA_PATH').trim();
    if (cudaPath) dirs.push(path.join(cudaPath, 'bin'));
    for (const [key, val] of Object.entries(env)) {
      const m = /^CUDA_PATH_V(\d+)_/i.exec(key);
      if (m && Number(m[1]) === cudaMajor && val?.trim()) dirs.push(path.join(val.trim(), 'bin'));
    }
  } else {
    for (const dir of splitEnvPaths(envPathValue(env, 'LD_LIBRARY_PATH'), sep)) {
      dirs.push(dir);
    }
    for (const dir of splitEnvPaths(envPathValue(env, 'PATH'), sep)) {
      dirs.push(dir);
    }
    for (const homeVar of ['CUDA_HOME', 'CUDA_PATH'] as const) {
      const root = envPathValue(env, homeVar).trim();
      if (root) {
        dirs.push(path.join(root, 'lib64'));
        dirs.push(path.join(root, 'lib'));
      }
    }
    if (platform === 'linux') {
      dirs.push(
        '/usr/local/cuda/lib64',
        `/usr/local/cuda-${cudaMajor}/lib64`,
        '/usr/lib/x86_64-linux-gnu',
        '/usr/lib/aarch64-linux-gnu',
        '/usr/lib64',
      );
    }
  }
  return dirs;
}

/** Whether a CUDA-target launch can load the runtime it links: venv wheels,
 *  libraries beside the engine binary, or OS-standard system CUDA paths. */
export function cudaRuntimeAvailable(
  workspace: string,
  engineDir: string,
  opts: {
    platform?: NodeJS.Platform;
    env?: NodeJS.ProcessEnv;
    extraSystemDirs?: readonly string[];
    systemDirs?: readonly string[];
  } = {},
): boolean {
  const platform = opts.platform ?? process.platform;
  const env = opts.env ?? process.env;
  const cudaMajor = readBuildMeta(engineDir)?.cudaMajor ?? 13;
  if (libDirsFor(workspace, engineDir).length > 0) return true;
  if (dirHasCudaLibs(engineDir, cudaMajor, platform)) return true;
  const searchDirs = opts.systemDirs
    ? [...opts.systemDirs]
    : [...systemCudaSearchDirs(cudaMajor, platform, env), ...(opts.extraSystemDirs ?? [])];
  for (const dir of searchDirs) {
    if (dir && dirHasCudaLibs(dir, cudaMajor, platform)) return true;
  }
  return false;
}
