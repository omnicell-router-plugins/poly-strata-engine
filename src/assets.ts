/**
 * The PolyStrata install row: the Python front-end every launch goes through.
 *
 * PolyStrata is an application, not an engine archive the gateway unpacks. The
 * vendor's own release carries the `terminal/` tree AND the engine build, but
 * only the terminal is the front-end: its venv and its pinned packages are
 * what `serve/server.py` needs. Three states are reported by ONE row:
 *
 *  - managed (`<OCR home>/poly-strata/terminal`): install/extract/venv here,
 *    `installAsset` owns it and `removeAsset` may delete it;
 *  - operator tree (a setup pin or vendor install discovery): reported, never
 *    touched — the gateway refuses to delete a directory it did not create;
 *  - absent: offered from the pinned source release, so the row's Install
 *    button is a closed loop instead of a path the operator must find.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EngineAsset, EngineAssetResult, EngineHostSdk } from '../../../backend/src/local/engine-runtime.js';
import type { InstallEvent } from '../../../backend/src/local/install.js';
import { polyHost } from './host.js';
import { PART_FRONT_END } from './locale.js';
import {
  configuredWorkspace,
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
  FRONT_END_ASSET_ID,
  FRONT_END_SOURCE_TAG,
  FRONT_END_SOURCE_URL,
  FRONT_END_SOURCE_VERSION,
  MIN_PYTHON,
} from './types.js';

const WINDOWS = process.platform === 'win32';
const SOURCE_ASSET = FRONT_END_SOURCE_URL.split('/').pop() ?? 'PolyStrata-source.zip';
const CUDA_WHEELS_LABEL = 'NVIDIA CUDA libraries (cuBLAS, CUDA runtime)';

type InstallOpts = {
  signal?: AbortSignal;
  onEvent?: (event: InstallEvent) => void;
};

export interface ChildRun {
  ok: boolean;
  code: number | null;
  lines: string[];
  error?: string;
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
    // Always offered: an absent row installs, and a managed row reinstalls or
    // updates. An operator's own tree is reported as pinned and gets no action
    // because `installed.managed` is false.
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
  // A complete tree outside the gateway wins discovery over the managed root,
  // so a managed install would download and build for minutes and then never
  // launch. Refuse with the fix instead of leaving a shadowed copy behind.
  const active = configuredWorkspace();
  if (active && !isManagedRuntime(active.dir) && workspaceReady(active.dir)) {
    return {
      ok: false,
      code: 'pinned-workspace',
      error:
        `${active.dir} is a complete PolyStrata front-end outside the gateway and discovery always picks it first; ` +
        `a gateway-managed install at ${dest} could never launch. Update that tree yourself, or move it out of the way ` +
        'to let the gateway install and manage its own copy.',
    };
  }
  const staging = path.join(path.dirname(dest), `.source-${process.pid}-${Date.now()}`);
  const emit = (event: InstallEvent) => opts.onEvent?.(event);

  emit({ type: 'resolve', tag: FRONT_END_SOURCE_TAG, version: FRONT_END_SOURCE_VERSION });
  emit({ type: 'stage', stage: 'download', asset: SOURCE_ASSET, assetIndex: 1, assetTotal: 1 });
  try {
    const archive = await host.installArchive({
      url: FRONT_END_SOURCE_URL,
      dest: staging,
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
    const python = await findPython(opts.signal);
    if (!python) {
      return {
        ok: false,
        code: 'python-missing',
        error:
          `Python ${MIN_PYTHON.join('.')}+ is required to build the front-end venv. ` +
          'Install Python (python.org) or pin an interpreter in Engine settings, then retry.',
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
        error: cancelled ? 'front-end install cancelled' : `creating ${venv} failed: ${tail(created)}`,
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
    // `finalize` locks the console's Cancel button, and pip can run for
    // minutes; stay on the download stage (which is what pip is doing) until
    // the packages are in place.
    emit({ type: 'stage', stage: 'download', asset: 'requirements.txt', assetIndex: 1, assetTotal: 1 });
    const pip = await runChild(
      venvPython,
      ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', '-r', requirements],
      { cwd: dest, timeoutMs: 60 * 60_000, signal: opts.signal },
    );
    if (!pip.ok) {
      const cancelled = opts.signal?.aborted;
      return {
        ok: false,
        code: cancelled ? 'download-aborted' : 'pip-failed',
        error: cancelled ? 'front-end install cancelled' : `pip install failed: ${tail(pip)}`,
      };
    }
    // A ready-made NVIDIA engine links cuBLAS and the CUDA runtime but its
    // archive carries neither: the vendor installs NVIDIA's wheels into the
    // front-end Python (`pip_cuda_libs`), and the run config points the
    // engine's PATH at them. Without this step the engine starts and dies at
    // load (exit 0xC0000135, "a DLL the program needs was not found"), so the
    // wheels are part of the front-end, not an optional extra. The plugin
    // publishes NVIDIA builds only on win/linux x64; macOS runs the Metal
    // build and needs none.
    if ((process.platform === 'win32' || process.platform === 'linux') && process.arch === 'x64') {
      emit({ type: 'stage', stage: 'download', asset: CUDA_WHEELS_LABEL, assetIndex: 1, assetTotal: 1 });
      const cuda = await runChild(
        venvPython,
        ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', ...CUDA_WHEELS],
        { cwd: dest, timeoutMs: 60 * 60_000, signal: opts.signal },
      );
      if (!cuda.ok) {
        const cancelled = opts.signal?.aborted;
        return {
          ok: false,
          code: cancelled ? 'download-aborted' : 'cuda-libs-failed',
          error: cancelled
            ? 'front-end install cancelled'
            : `${CUDA_WHEELS_LABEL} install failed: ${tail(cuda)}`,
        };
      }
    }
    emit({ type: 'stage', stage: 'finalize' });
    fs.writeFileSync(
      frontEndMarkerPath(dest),
      `${JSON.stringify({ version: FRONT_END_SOURCE_VERSION, installedAt: Date.now() }, null, 2)}\n`,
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
  // A failed or cancelled install leaves the managed root without its marker
  // (and therefore without a workspace row); it is still the gateway's own
  // directory, so cleaning it up is allowed.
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

/** The release archive's root may be the repo root (with `terminal/`) or the
 *  terminal tree itself; GitHub's zip adds one wrapper directory. */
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
    // A rename can fail on a cross-device staging root (or Windows' lock on a
    // just-written file). Copy + remove is the safe fallback.
    fs.cpSync(source, dest, { recursive: true });
    fs.rmSync(source, { recursive: true, force: true });
  }
}

interface PythonRun {
  cmd: string;
  args: string[];
}

async function findPython(signal?: AbortSignal): Promise<PythonRun | null> {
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

  for (const candidate of candidates) {
    if (signal?.aborted) return null;
    const probe = await runChild(
      candidate.cmd,
      [
        ...candidate.args,
        '-c',
        'import sys; print("%d.%d" % sys.version_info[:2])',
      ],
      { timeoutMs: 15_000, signal },
    );
    if (!probe.ok) continue;
    const version = /(\d+)\.(\d+)/.exec(probe.lines.join('\n'));
    if (!version) continue;
    const major = Number(version[1]);
    const minor = Number(version[2]);
    if (major > MIN_PYTHON[0] || (major === MIN_PYTHON[0] && minor >= MIN_PYTHON[1])) {
      return candidate;
    }
  }
  return null;
}

/** One helper child with pipes drained into a bounded line buffer. Resolves on
 *  `close` or `exit`; kills on abort and timeout so no install step can hang. */
export function runChild(
  cmd: string,
  args: string[],
  opts: { cwd?: string; timeoutMs?: number; signal?: AbortSignal },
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
      child = host.spawnChild(cmd, args, {
        cwd: opts.cwd,
        env: { ...process.env, ...host.proxyEnv() },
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

function tail(run: ChildRun): string {
  return run.error || run.lines.at(-1) || 'no output';
}

function aborted(): EngineAssetResult {
  return { ok: false, code: 'download-aborted', error: 'front-end install cancelled' };
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
