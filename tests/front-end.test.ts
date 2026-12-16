/**
 * The front-end row must be a closed loop: discover an existing PolyStrata
 * terminal, or install one into the gateway home and report it as managed.
 * These tests pin the three states (absent / operator / managed) and the
 * install/remove guard rails without touching the operator's real OCR home.
 */
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  EngineHostSdk,
  LocalRunChildLike,
} from '../../../backend/src/local/engine-runtime.js';
import { resetPolyHost, setPolyHost } from '../src/host.js';
import { frontEndAsset, installFrontEnd, removeFrontEnd } from '../src/assets.js';
import { configuredWorkspace, readFrontEndState } from '../src/settings.js';
import { FRONT_END_MARKER, FRONT_END_SOURCE_VERSION, TERMINAL_MARKERS } from '../src/types.js';

let home = '';
let settings: { engineSetup?: Record<string, Record<string, string>> } = {};
let installedEnginesList: Array<{ target: string }> = [];
let pythonOk = true;
let pythonStdout: string | null = null;
let pythonCode: number | null = null;
let pipOk = true;
let cudaPipOk = true;
let pipCalls: string[][] = [];
const savedEnv: Record<string, string | undefined> = {};
const roots: string[] = [];

function child(stdout: string, code: number): LocalRunChildLike {
  const events = new EventEmitter();
  const out = new EventEmitter();
  const err = new EventEmitter();
  queueMicrotask(() => {
    if (stdout) out.emit('data', stdout);
    events.emit('close', code);
  });
  return {
    pid: 1,
    stdout: out,
    stderr: err,
    on: (event, listener) => {
      events.on(event, listener);
    },
  };
}

function makeTerminal(dir: string): string {
  for (const marker of TERMINAL_MARKERS) {
    const file = path.join(dir, marker);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '%s\n'.replace('%s', marker));
  }
  fs.writeFileSync(path.join(dir, 'requirements.txt'), '');
  return dir;
}

const host: EngineHostSdk = {
  ocrHome: () => home,
  defaultCtx: () => 8192,
  readGgufMeta: () => null,
  readLocalModelSettings: () => settings,
  hfCredentials: () => ({ endpoint: 'https://hf-mirror.invalid' }),
  modelsDir: () => path.join(home, 'models'),
  proxyEnv: () => ({}),
  installedEngines: () => installedEnginesList,
  engineInstallRoot: () => path.join(home, 'engines'),
  installArchive: async (input) => {
    await fs.promises.mkdir(input.dest, { recursive: true });
    const wrapper = path.join(input.dest, 'PolyStrata-0.2.20-poly.14');
    makeTerminal(path.join(wrapper, 'terminal'));
    input.onEvent?.({ phase: 'progress', done: 1, total: 2 });
    return { ok: true, dir: input.dest };
  },
  pipeChildLines: (pipe, onLine) => {
    pipe?.on('data', (chunk) => onLine(String(chunk).trim()));
  },
  spawnChild: (cmd, args) => {
    if (args.includes('venv')) {
      const dir = args[args.indexOf('venv') + 1] ?? '';
      const python = process.platform === 'win32'
        ? path.join(dir, 'Scripts', 'python.exe')
        : path.join(dir, 'bin', 'python');
      fs.mkdirSync(path.dirname(python), { recursive: true });
      fs.writeFileSync(python, '');
      return child('', 0);
    }
    if (args.includes('-c')) {
      if (pythonStdout !== null) return child(pythonStdout, pythonCode ?? 0);
      return child(pythonOk ? '3.12\n' : '', pythonOk ? 0 : 1);
    }
    if (args.includes('pip')) {
      pipCalls.push(args);
      const cuda = args.some((arg) => arg.startsWith('nvidia-'));
      return child('', (cuda ? cudaPipOk : pipOk) ? 0 : 1);
    }
    return child('', 0);
  },
  killChild: () => {},
};

beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-front-'));
  roots.push(home);
  savedEnv.APPDATA ??= process.env.APPDATA;
  savedEnv.LOCALAPPDATA ??= process.env.LOCALAPPDATA;
  savedEnv.USERPROFILE ??= process.env.USERPROFILE;
  savedEnv.HOME ??= process.env.HOME;
  process.env.APPDATA = path.join(home, 'AppData', 'Roaming');
  process.env.LOCALAPPDATA = path.join(home, 'AppData', 'Local');
  process.env.USERPROFILE = home;
  process.env.HOME = home;
  delete process.env.POLYSTRATA_HOME;
  delete process.env.POLYSTRATA_DIR;
  delete process.env.STRATA_INSTALL_DIR;
  settings = {};
  installedEnginesList = [];
  pythonOk = true;
  pythonStdout = null;
  pythonCode = null;
  pipOk = true;
  cudaPipOk = true;
  pipCalls = [];
  resetPolyHost();
  setPolyHost(host);
});

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

afterAll(() => {
  resetPolyHost();
  for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true });
});

describe('front-end asset', () => {
  test('offers the pinned source when no terminal exists', () => {
    const asset = frontEndAsset();
    expect(asset.installed).toBeUndefined();
    expect(asset.offered?.version).toBe(FRONT_END_SOURCE_VERSION);
  });

  test('discovers a vendor settings install as operator-owned', () => {
    const vendor = makeTerminal(path.join(home, 'vendor', 'terminal'));
    const file = path.join(process.env.APPDATA!, 'PolyStrata', 'settings.json');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ installs: { 'poly-strata': { directory: path.dirname(vendor) } } }));
    expect(configuredWorkspace()?.dir).toBe(vendor);
    const asset = frontEndAsset();
    expect(asset.installed?.managed).toBe(false);
    expect(asset.installed?.installDir).toBe(vendor);
  });

  test('does not call a managed tree installed before its marker exists', () => {
    const managed = makeTerminal(path.join(home, 'engines', 'poly-strata-engine', 'terminal'));
    settings = { engineSetup: { 'poly-strata-engine': { workspace: managed } } };
    expect(frontEndAsset().installed).toBeUndefined();
    fs.writeFileSync(path.join(managed, FRONT_END_MARKER), JSON.stringify({ version: FRONT_END_SOURCE_VERSION, installedAt: 1 }));
    expect(frontEndAsset().installed?.managed).toBe(true);
  });
});

describe('front-end install', () => {
  test('installs source, venv and marker into the managed root', async () => {
    const events: string[] = [];
    const result = await installFrontEnd('front-end', { onEvent: (event) => events.push(event.type) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const managed = path.join(home, 'engines', 'poly-strata-engine', 'terminal');
    const python = process.platform === 'win32'
      ? path.join(managed, '.venv', 'Scripts', 'python.exe')
      : path.join(managed, '.venv', 'bin', 'python');
    expect(fs.existsSync(python)).toBe(true);
    expect(fs.existsSync(path.join(managed, FRONT_END_MARKER))).toBe(true);
    expect(events).toContain('resolve');
    const asset = frontEndAsset();
    expect(asset.installed?.managed).toBe(true);
    expect(asset.installed?.version).toBe(FRONT_END_SOURCE_VERSION);
  });

  test('installs the vendor CUDA wheels beside the requirements', async () => {
    const result = await installFrontEnd('front-end');
    if (process.platform !== 'win32' && process.platform !== 'linux') {
      // macOS runs the Metal build; the wheels are not part of its front-end.
      expect(result.ok).toBe(true);
      expect(pipCalls.length).toBe(1);
      return;
    }
    expect(result.ok).toBe(true);
    expect(pipCalls.length).toBe(2);
    expect(pipCalls[1].join(' ')).toContain('nvidia-cublas==13.0.2.14');
    expect(pipCalls[1].join(' ')).toContain('nvidia-cuda-runtime==13.0.96');
  });

  test('fails the install when the CUDA wheels cannot be installed', async () => {
    cudaPipOk = false;
    const result = await installFrontEnd('front-end');
    if (process.platform !== 'win32' && process.platform !== 'linux') {
      expect(result.ok).toBe(true);
      return;
    }
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('cuda-libs-failed');
    const managed = path.join(home, 'engines', 'poly-strata-engine', 'terminal');
    expect(fs.existsSync(path.join(managed, FRONT_END_MARKER))).toBe(false);
  });

  test('keeps the previous tree when no Python is available', async () => {
    pythonOk = false;
    const managed = makeTerminal(path.join(home, 'engines', 'poly-strata-engine', 'terminal'));
    settings = { engineSetup: { 'poly-strata-engine': { workspace: managed } } };
    const sentinel = path.join(managed, 'sentinel.txt');
    fs.writeFileSync(sentinel, 'old');
    const result = await installFrontEnd('front-end');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('python-missing');
    expect(fs.readFileSync(sentinel, 'utf8')).toBe('old');
  });

  test('refuses a managed install that a complete operator tree would shadow', async () => {
    const operator = makeTerminal(path.join(home, 'operator', 'terminal'));
    settings = { engineSetup: { 'poly-strata-engine': { workspace: operator } } };
    const result = await installFrontEnd('front-end');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('pinned-workspace');
    expect(result.error).toContain(operator);
    expect(fs.existsSync(path.join(home, 'engines', 'poly-strata-engine', 'terminal'))).toBe(false);
  });

  test('installs the managed copy when the external tree is incomplete', async () => {
    const operator = path.join(home, 'operator', 'terminal');
    fs.mkdirSync(operator, { recursive: true });
    settings = { engineSetup: { 'poly-strata-engine': { workspace: operator } } };
    const result = await installFrontEnd('front-end');
    expect(result.ok).toBe(true);
    expect(fs.existsSync(path.join(home, 'engines', 'poly-strata-engine', 'terminal', FRONT_END_MARKER))).toBe(true);
  });

  test('skips NVIDIA CUDA wheels on non-NVIDIA AMD/CPU machines when detect reports nvidia=false', async () => {
    const result = await installFrontEnd('front-end', {
      detect: { platform: process.platform, arch: 'x64', nvidia: false, cudaMajor: 0, amdRocm: true, vulkan: true },
    });
    expect(result.ok).toBe(true);
    expect(pipCalls.length).toBe(1);
    const managed = path.join(home, 'engines', 'poly-strata-engine', 'terminal');
    const marker = JSON.parse(fs.readFileSync(path.join(managed, FRONT_END_MARKER), 'utf8'));
    expect(marker.cudaWheelsInstalled).toBe(false);
    expect(readFrontEndState(managed)?.version).toBe(FRONT_END_SOURCE_VERSION);
  });

  test('installs CUDA wheels when a cuda target is already installed even if detect.nvidia is false', async () => {
    installedEnginesList = [{ target: 'cuda13' }];
    const result = await installFrontEnd('front-end', {
      detect: { platform: process.platform, arch: 'x64', nvidia: false, cudaMajor: 0, amdRocm: true, vulkan: true },
    });
    if (process.platform === 'win32' || process.platform === 'linux') {
      expect(result.ok).toBe(true);
      expect(pipCalls.length).toBe(2);
    } else {
      expect(result.ok).toBe(true);
    }
  });

  test('unpinned conventional folder never blocks managed install, and managed wins discovery order', async () => {
    const conv = makeTerminal(path.join(home, 'Downloads', 'PolyStrata-main', 'terminal'));
    expect(configuredWorkspace()?.dir).toBe(conv);
    const result = await installFrontEnd('front-end');
    expect(result.ok).toBe(true);
    const managed = path.join(home, 'engines', 'poly-strata-engine', 'terminal');
    expect(configuredWorkspace()?.dir).toBe(managed);
    expect(frontEndAsset().installed?.managed).toBe(true);
  });

  test('reports a clear python3-venv hint when Python exists without venv', async () => {
    pythonStdout = 'no-venv:3.12\n';
    pythonCode = 3;
    const result = await installFrontEnd('front-end');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('python-missing');
      expect(result.error).toContain('python3-venv');
    }
  });
});

describe('front-end removal', () => {
  test('deletes the managed tree', async () => {
    expect((await installFrontEnd('front-end')).ok).toBe(true);
    const managed = path.join(home, 'engines', 'poly-strata-engine', 'terminal');
    const result = await removeFrontEnd('front-end');
    expect(result.ok).toBe(true);
    expect(fs.existsSync(managed)).toBe(false);
  });

  test('refuses a pinned operator tree', async () => {
    const operator = makeTerminal(path.join(home, 'operator', 'terminal'));
    settings = { engineSetup: { 'poly-strata-engine': { workspace: operator } } };
    const result = await removeFrontEnd('front-end');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe('not-managed');
    expect(fs.existsSync(operator)).toBe(true);
  });

  test('cleans up a partial managed tree left by a failed install', async () => {
    const managed = path.join(home, 'engines', 'poly-strata-engine', 'terminal');
    fs.mkdirSync(managed, { recursive: true });
    fs.writeFileSync(path.join(managed, 'half-extracted.txt'), 'x');
    const result = await removeFrontEnd('front-end');
    expect(result.ok).toBe(true);
    expect(fs.existsSync(managed)).toBe(false);
  });
});
