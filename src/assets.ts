/**
 * The PolyStrata install row: the Python front-end every launch goes through.
 *
 * PolyStrata is an application, not an engine archive the gateway unpacks. The
 * vendor's own release carries the `terminal/` tree AND the engine build, but
 * only the terminal is the front-end: its venv and its pinned packages are
 * what `serve/server.py` needs. Three states are reported by ONE row:
 *
 *  - managed (`<OCR home>/engines/poly-strata-engine/terminal`): install/extract/venv here,
 *    `installAsset` owns it and `removeAsset` may delete it;
 *  - operator tree (a setup pin or vendor install discovery): reported, never
 *    touched — the gateway refuses to delete a directory it did not create;
 *  - absent: offered from the pinned source release, so the row's Install
 *    button is a closed loop instead of a path the operator must find.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  EngineAsset,
  EngineAssetResult,
  EngineDetectSummary,
  EngineHostSdk,
} from '../../../backend/src/local/engine-runtime.js';
import type { InstallEvent } from '../../../backend/src/local/install.js';
import { polyHost } from './host.js';
import { PART_FRONT_END } from './locale.js';
import {
  configuredWorkspace,
  explicitWorkspacePin,
  frontEndMarkerPath,
  isManagedRuntime,
  polyRuntimeDir,
  readFrontEndState,
  samePath,
  storedSetup,
  systemPythons,
  workspaceReady,
} from './settings.js';
import {
  CUDA_WHEELS,
  ENGINE_ID,
  FRONT_END_ASSET_ID,
  FRONT_END_SOURCE_TAG,
  FRONT_END_SOURCE_URL,
  FRONT_END_SOURCE_VERSION,
  MIN_PYTHON,
} from './types.js';

const WINDOWS = process.platform === 'win32';
const SOURCE_ASSET = FRONT_END_SOURCE_URL.split('/').pop() ?? 'PolyStrata-source.zip';
const CUDA_WHEELS_LABEL = 'NVIDIA CUDA libraries (cuBLAS, CUDA runtime)';
/** Bounded retries so a dead or blocked index fails in under a minute per
 *  request instead of pip's default five retries (~90 s) per file. */
const PIP_INSTALL_FLAGS = ['--disable-pip-version-check', '--no-input', '--timeout', '15', '--retries', '2'];

type InstallOpts = {
  signal?: AbortSignal;
  onEvent?: (event: InstallEvent) => void;
  detect?: EngineDetectSummary;
  restart?: boolean;
};

export interface ChildRun {
  ok: boolean;
  code: number | null;
  lines: string[];
  error?: string;
}

/** Install NVIDIA CUDA wheels only on x64 win/linux when NVIDIA hardware is
 *  detected or a CUDA engine target is already installed. When `detect` is
 *  omitted by the caller, preserve the conservative default. */
export function shouldInstallCudaWheels(opts: {
  platform?: NodeJS.Platform;
  arch?: string;
  detect?: EngineDetectSummary;
  installedTargets?: readonly string[];
} = {}): boolean {
  const platform = opts.platform ?? process.platform;
  const arch = opts.arch ?? process.arch;
  if ((platform !== 'win32' && platform !== 'linux') || arch !== 'x64') return false;
  if (opts.installedTargets?.some((target) => target.startsWith('cuda'))) return true;
  if (opts.detect) return opts.detect.nvidia === true;
  return true;
}

export function frontEndAsset(): EngineAsset {
  const workspace = configuredWorkspace();
  const ready = Boolean(workspace && workspaceReady(workspace.dir));
  const state = workspace ? readFrontEndState(workspace.dir) : null;
  return {
    id: FRONT_END_ASSET_ID,
    kind: 'front-end',
    label: PART_FRONT_END,
    name: workspace?.dir ?? 'PolyStrata terminal',
    offered: { version: FRONT_END_SOURCE_VERSION },
    ...(ready && workspace
      ? {
        installed: {
          installDir: workspace.dir,
          managed: isManagedRuntime(workspace.dir),
          ...(state ? { version: state.version, installedAt: state.installedAt } : {}),
        },
      }
      : {}),
  };
}

export async function installFrontEnd(
  assetId: string,
  opts: InstallOpts = {},
): Promise<EngineAssetResult> {
  if (assetId !== FRONT_END_ASSET_ID) {
    return { ok: false, code: 'unknown-asset', error: `unknown asset ${assetId}` };
  }
  let host: EngineHostSdk;
  let dest: string;
  try {
    host = polyHost();
    dest = polyRuntimeDir();
  } catch (err) {
    return { ok: false, code: 'no-host', error: message(err) };
  }
  // Only an explicit operator pin (Engine setup field or env var) shadows a
  // managed install; unpinned conventional directories yield to the managed
  // tree in discovery so the Console Install action stays unblocked.
  const pin = explicitWorkspacePin();
  const active = pin ? configuredWorkspace() : null;
  if (active && !isManagedRuntime(active.dir) && workspaceReady(active.dir)) {
    return {
      ok: false,
      code: 'pinned-workspace',
      error:
        `${active.dir} is a complete PolyStrata front-end pinned outside the gateway and discovery always picks it first; ` +
        `a gateway-managed install at ${dest} could never launch. Clear the pin to let the gateway install and manage its own copy, ` +
        'or update that pinned tree yourself.',
    };
  }
  const staging = path.join(path.dirname(dest), `.source-${process.pid}-${Date.now()}`);
  const emit = (event: InstallEvent) => opts.onEvent?.(event);

  emit({ type: 'resolve', tag: FRONT_END_SOURCE_TAG, version: FRONT_END_SOURCE_VERSION });
  // Check the interpreter BEFORE fetching the source release: a machine whose
  // Python cannot bootstrap a venv must fail fast with the apt hint instead of
  // downloading 60 MB only to stop at `python3 -m venv`.
  const foundPython = await findPython(opts.signal);
  if (!foundPython.ok) {
    return {
      ok: false,
      code: 'python-missing',
      error: foundPython.missingVenv
        ? `Python ${foundPython.missingVenv.version} (${foundPython.missingVenv.cmd}) is installed, ` +
          'but its venv/pip bootstrap module (ensurepip) is missing (on Debian/Ubuntu: sudo apt install python3-venv), ' +
          'or pin another interpreter with venv in Engine settings.'
        : `Python ${MIN_PYTHON.join('.')}+ with venv is required to build the front-end venv. ` +
          'Install Python (python.org or system package) or pin an interpreter in Engine settings, then retry.',
    };
  }
  const python = foundPython.python;
  emit({ type: 'stage', stage: 'download', asset: SOURCE_ASSET, assetIndex: 1, assetTotal: 1 });
  try {
    const archive = await host.installArchive({
      url: FRONT_END_SOURCE_URL,
      dest: staging,
      ...(opts.restart ? { restart: true } : {}),
      signal: opts.signal,
      onEvent: (event) => {
        if (event.phase === 'progress') {
          emit({
            type: 'progress',
            asset: SOURCE_ASSET,
            downloaded: event.done ?? 0,
            total: event.total ?? 0,
          });
        }
      },
    });
    if (!archive.ok) return archive;
    if (opts.signal?.aborted) return aborted();
    emit({ type: 'stage', stage: 'extract', asset: SOURCE_ASSET, assetIndex: 1, assetTotal: 1 });

    const terminal = locateTerminal(archive.dir);
    if (!terminal) {
      return {
        ok: false,
        code: 'terminal-missing',
        error: `the source release has no terminal/ tree under ${archive.dir}`,
      };
    }
    replaceTree(terminal, dest);

    const venv = path.join(dest, '.venv');
    const created = await runChild(
      python.cmd,
      [...python.args, '-m', 'venv', venv],
      { cwd: dest, timeoutMs: 10 * 60_000, signal: opts.signal },
    );
    if (!created.ok) {
      const cancelled = opts.signal?.aborted;
      return {
        ok: false,
        code: cancelled ? 'download-aborted' : 'venv-failed',
        error: cancelled ? 'front-end install cancelled' : `creating ${venv} failed: ${venvFailureReason(created)}`,
      };
    }
    const venvPython = WINDOWS
      ? path.join(venv, 'Scripts', 'python.exe')
      : path.join(venv, 'bin', 'python');
    if (!fs.existsSync(venvPython)) {
      return { ok: false, code: 'venv-failed', error: `venv created no interpreter at ${venvPython}` };
    }
    const requirements = path.join(dest, 'requirements.txt');
    if (!fs.existsSync(requirements)) {
      return {
        ok: false,
        code: 'requirements-missing',
        error: `${dest} has no requirements.txt; the release is not a terminal tree`,
      };
    }
    emit({ type: 'stage', stage: 'download', asset: 'requirements.txt', assetIndex: 1, assetTotal: 1, indeterminate: true });
    const pipEnv = pipIndexEnv(host);
    const pip = await runChild(
      venvPython,
      ['-m', 'pip', 'install', ...PIP_INSTALL_FLAGS, '-r', requirements],
      { cwd: dest, timeoutMs: 60 * 60_000, signal: opts.signal, env: pipEnv },
    );
    if (!pip.ok) {
      const cancelled = opts.signal?.aborted;
      return {
        ok: false,
        code: cancelled ? 'download-aborted' : 'pip-failed',
        error: cancelled ? 'front-end install cancelled' : `pip install failed: ${pipFailureReason(pip)}`,
      };
    }
    let installedTargets: string[] = [];
    try {
      installedTargets = host.installedEngines(ENGINE_ID).map((row) => row.target);
    } catch {
      installedTargets = [];
    }
    const needCudaWheels = shouldInstallCudaWheels({ detect: opts.detect, installedTargets });
    if (needCudaWheels) {
      emit({ type: 'stage', stage: 'download', asset: CUDA_WHEELS_LABEL, assetIndex: 1, assetTotal: 1, indeterminate: true });
      const cuda = await runChild(
        venvPython,
        ['-m', 'pip', 'install', ...PIP_INSTALL_FLAGS, ...CUDA_WHEELS],
        { cwd: dest, timeoutMs: 60 * 60_000, signal: opts.signal, env: pipEnv },
      );
      if (!cuda.ok) {
        const cancelled = opts.signal?.aborted;
        return {
          ok: false,
          code: cancelled ? 'download-aborted' : 'cuda-libs-failed',
          error: cancelled
            ? 'front-end install cancelled'
            : `${CUDA_WHEELS_LABEL} install failed: ${pipFailureReason(cuda)}`,
        };
      }
    }
    emit({ type: 'stage', stage: 'finalize' });
    fs.writeFileSync(
      frontEndMarkerPath(dest),
      `${JSON.stringify({
        version: FRONT_END_SOURCE_VERSION,
        installedAt: Date.now(),
        cudaWheelsInstalled: needCudaWheels,
      }, null, 2)}\n`,
    );
    return { ok: true, fetched: true };
  } catch (err) {
    return { ok: false, code: 'install-failed', error: message(err) };
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}

export async function removeFrontEnd(assetId: string): Promise<EngineAssetResult> {
  if (assetId !== FRONT_END_ASSET_ID) {
    return { ok: false, code: 'unknown-asset', error: `unknown asset ${assetId}` };
  }
  let dest: string;
  try {
    dest = polyRuntimeDir();
  } catch (err) {
    return { ok: false, code: 'no-host', error: message(err) };
  }
  const workspace = configuredWorkspace();
  if (workspace && !samePath(workspace.dir, dest)) {
    return {
      ok: false,
      code: 'not-managed',
      error: `${workspace.dir} belongs to the operator; the gateway will not delete it`,
    };
  }
  if (!fs.existsSync(dest)) {
    return { ok: false, code: 'not-managed', error: 'the gateway has not installed a front-end' };
  }
  try {
    fs.rmSync(dest, { recursive: true, force: true });
    return { ok: true, fetched: false };
  } catch (err) {
    return { ok: false, code: 'remove-failed', error: message(err) };
  }
}

function locateTerminal(root: string): string | null {
  const direct = path.join(root, 'terminal');
  if (workspaceReady(direct)) return direct;
  if (workspaceReady(root)) return root;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const nested = path.join(root, entry.name, 'terminal');
    if (workspaceReady(nested)) return nested;
  }
  return null;
}

function replaceTree(source: string, dest: string): void {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  try {
    fs.renameSync(source, dest);
  } catch {
    fs.cpSync(source, dest, { recursive: true });
    fs.rmSync(source, { recursive: true, force: true });
  }
}

export interface PythonRun {
  cmd: string;
  args: string[];
}

export type PythonProbeOutcome =
  | { state: 'ok'; version: string }
  | { state: 'no-venv'; version: string }
  | { state: 'outdated'; version: string }
  | { state: 'missing' }
  | { state: 'unknown' };

export const PYTHON_PROBE_SCRIPT = [
  'import sys',
  'v = "%d.%d" % sys.version_info[:2]',
  `if sys.version_info[:2] < (${MIN_PYTHON[0]}, ${MIN_PYTHON[1]}):`,
  '  print("old:" + v); raise SystemExit(2)',
  'try:',
  '  import venv',
  '  import ensurepip',
  '  print("ok:" + v)',
  'except Exception:',
  '  print("no-venv:" + v); raise SystemExit(3)',
].join('\n');

export function pythonCandidates(): PythonRun[] {
  const seen = new Set<string>();
  const candidates: PythonRun[] = [];
  const add = (cmd: string, args: string[] = []) => {
    const key = `${cmd}\0${args.join('\0')}`.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ cmd, args });
  };
  const pinned = storedSetup().python?.trim();
  if (pinned) {
    const expanded = pinned === '~' ? os.homedir() : pinned.replace(/^~[\\/]/, `${os.homedir()}${path.sep}`);
    add(
      expanded.includes('/') || expanded.includes('\\')
        ? (path.isAbsolute(expanded) ? expanded : path.resolve(polyRuntimeDir(), expanded))
        : expanded,
    );
  }
  for (const file of systemPythons()) add(file);
  if (WINDOWS) add('py', ['-3']);
  add(WINDOWS ? 'python' : 'python3');
  if (WINDOWS) add('python3');
  return candidates;
}

export async function probePythonCandidate(
  cmd: string,
  args: string[] = [],
  signal?: AbortSignal,
): Promise<PythonProbeOutcome> {
  const probe = await runChild(
    cmd,
    [...args, '-c', PYTHON_PROBE_SCRIPT],
    { timeoutMs: 15_000, signal, includeProxy: false },
  );
  const output = probe.lines.join('\n').trim();
  const tagged = /^(ok|no-venv|old):(\d+\.\d+)/m.exec(output);
  if (tagged) {
    const [, tag, version] = tagged;
    if (tag === 'ok') return { state: 'ok', version };
    if (tag === 'no-venv') return { state: 'no-venv', version };
    return { state: 'outdated', version };
  }
  if (probe.ok) {
    const plain = /^(\d+)\.(\d+)/m.exec(output);
    if (plain) {
      const major = Number(plain[1]);
      const minor = Number(plain[2]);
      const version = `${major}.${minor}`;
      if (major > MIN_PYTHON[0] || (major === MIN_PYTHON[0] && minor >= MIN_PYTHON[1])) {
        return { state: 'ok', version };
      }
      return { state: 'outdated', version };
    }
  }
  const errText = `${probe.error ?? ''} ${output}`.toLowerCase();
  if (errText.includes('timed out') || errText.includes('cancelled')) return { state: 'unknown' };
  if (errText.includes('enoent') || probe.code === 9009 || probe.code === 127 || probe.code === 1) {
    return { state: 'missing' };
  }
  return probe.code === null && probe.error ? { state: 'missing' } : { state: 'unknown' };
}

type FindPythonResult =
  | { ok: true; python: PythonRun }
  | { ok: false; missingVenv?: { cmd: string; version: string } };

async function findPython(signal?: AbortSignal): Promise<FindPythonResult> {
  let missingVenv: { cmd: string; version: string } | undefined;
  for (const candidate of pythonCandidates()) {
    if (signal?.aborted) return { ok: false };
    const outcome = await probePythonCandidate(candidate.cmd, candidate.args, signal);
    if (outcome.state === 'ok') return { ok: true, python: candidate };
    if (outcome.state === 'no-venv' && !missingVenv) {
      missingVenv = { cmd: candidate.cmd, version: outcome.version };
    }
  }
  return { ok: false, ...(missingVenv ? { missingVenv } : {}) };
}

/** One helper child with pipes drained into a bounded line buffer. Resolves on
 *  `close` or `exit`; kills on abort and timeout so no step can hang. */
export function runChild(
  cmd: string,
  args: string[],
  opts: {
    cwd?: string;
    timeoutMs?: number;
    signal?: AbortSignal;
    env?: Record<string, string>;
    includeProxy?: boolean;
  } = {},
): Promise<ChildRun> {
  // ES2022 lib (repo target): Promise.withResolvers is unavailable — executor form.
  return new Promise<ChildRun>((resolve) => {
    const host = polyHost();
    const lines: string[] = [];
    const push = (line: string) => {
      if (!line.trim()) return;
      lines.push(line);
      if (lines.length > 400) lines.shift();
    };
    let child;
    try {
      const baseEnv: Record<string, string | undefined> = opts.includeProxy === false
        ? { ...process.env }
        : { ...process.env, ...host.proxyEnv() };
      if (opts.env && WINDOWS && Object.hasOwn(opts.env, 'PATH') && Object.hasOwn(baseEnv, 'Path')) {
        delete baseEnv.Path;
      }
      const env = opts.env ? { ...baseEnv, ...opts.env } : baseEnv;
      child = host.spawnChild(cmd, args, {
        cwd: opts.cwd,
        env,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch (err) {
      resolve({ ok: false, code: null, lines, error: message(err) });
      return;
    }
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: ChildRun) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
      resolve(result);
    };
    const kill = () => {
      try {
        host.killChild(child);
      } catch {
        /* already gone */
      }
    };
    const onAbort = () => {
      kill();
      finish({ ok: false, code: null, lines, error: 'cancelled' });
    };
    if (opts.signal?.aborted) {
      onAbort();
      return;
    }
    opts.signal?.addEventListener('abort', onAbort, { once: true });
    host.pipeChildLines(child.stdout, push);
    host.pipeChildLines(child.stderr, push);
    child.on?.('error', (err: unknown) => {
      finish({ ok: false, code: null, lines, error: message(err) });
    });
    const onExit = (code: unknown) => {
      // `exit` can fire before the pipes drain on Windows. Give the readers a
      // turn, then settle; `close` below wins when it arrives first.
      setTimeout(() => {
        const numeric = typeof code === 'number' ? code : null;
        finish({
          ok: numeric === 0,
          code: numeric,
          lines,
          ...(numeric === 0 ? {} : { error: lines.at(-1) ?? `exit ${String(code)}` }),
        });
      }, 25);
    };
    child.on?.('close', onExit);
    child.on?.('exit', onExit);
    if (opts.timeoutMs) {
      timer = setTimeout(() => {
        kill();
        finish({ ok: false, code: null, lines, error: `timed out after ${opts.timeoutMs}ms` });
      }, opts.timeoutMs);
    }
  });
}

/** pip env for install children: only a CONSOLE-stored index is injected — an
 *  inherited PIP_INDEX_URL and the interpreter's own pip config already reach
 *  the child, and forcing the default would override them. Plain-HTTP indexes
 *  need PIP_TRUSTED_HOST or pip refuses them. */
function pipIndexEnv(host: EngineHostSdk): Record<string, string> {
  const index = host.readLocalModelSettings().pipIndex?.trim();
  if (!index) return {};
  const env: Record<string, string> = { PIP_INDEX_URL: index };
  try {
    const url = new URL(index);
    if (url.protocol === 'http:') env.PIP_TRUSTED_HOST = url.host;
  } catch {
    /* an unparseable value is left for pip to refuse */
  }
  return env;
}

/** pip's real cause sits in the last few lines (a resolution conflict lists
 *  the requirements above the final "No matching distribution"); one line
 *  alone hides it. */
function pipFailureReason(run: ChildRun): string {
  const lines = run.lines.filter((line) => line.trim());
  return lines.slice(-3).join(' | ') || run.error || 'no output';
}

/** Python's venv output leads with the real reason ("ensurepip is not
 *  available") and ends with a bare "Failing command:" line; reporting only
 *  the last line hid the fix (install python3-venv) behind a cryptic path. */
function venvFailureReason(run: ChildRun): string {
  const text = [run.error ?? '', ...run.lines].join('\n');
  if (/ensurepip is not available|No module named ['"]?ensurepip|python3(?:\.\d+)?-venv/i.test(text)) {
    return 'Python is missing the venv/pip bootstrap module (ensurepip) — install the venv package for this interpreter '
      + '(on Debian/Ubuntu: apt-get install python3-venv; on Fedora/RHEL: dnf install python3-pip), then retry';
  }
  const lines = run.lines.filter((line) => line.trim());
  return lines.slice(-3).join(' | ') || run.error || 'no output';
}

function aborted(): EngineAssetResult {
  return { ok: false, code: 'download-aborted', error: 'front-end install cancelled' };
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
