/**
 * `libDirsFor` must find the CUDA libraries the front-end venv carries by
 * FILE NAME, like the vendor's `cuda_lib_dirs()`: the cu13 wheels keep them at
 * `nvidia/cu13/bin/x86_64` (Windows) / `nvidia/cu13/lib` (Linux), which the old
 * fixed `.../<pkg>/bin` guess missed. BUILD.json stays the first authority.
 */
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EngineHostSdk } from '../../../backend/src/local/engine-runtime.js';
import { resetPolyHost, setPolyHost } from '../src/host.js';
import { cudaRuntimeAvailable, libDirsFor } from '../src/settings.js';

const WINDOWS = process.platform === 'win32';

let home = '';
let settings: { engineSetup?: Record<string, Record<string, string>> } = {};
const roots: string[] = [];
const savedPath = process.env.PATH;

const host: EngineHostSdk = {
  ocrHome: () => home,
  defaultCtx: () => 8192,
  readGgufMeta: () => null,
  readLocalModelSettings: () => settings,
  hfCredentials: () => ({ endpoint: 'https://hf-mirror.invalid' }),
  modelsDir: () => path.join(home, 'models'),
  proxyEnv: () => ({}),
  installedEngines: () => [],
  engineInstallRoot: () => path.join(home, 'engines'),
  installArchive: async () => ({ ok: false, code: 'unused', error: 'unused' }),
  pipeChildLines: () => {},
  spawnChild: () => {
    throw new Error('unused');
  },
  killChild: () => {},
};

function venvSitePackages(workspace: string): string {
  return WINDOWS
    ? path.join(workspace, '.venv', 'Lib', 'site-packages')
    : path.join(workspace, '.venv', 'lib', 'python3.12', 'site-packages');
}

/** Lay out the cu13 wheel tree the vendor's pinned wheels install. */
function makeCu13Wheels(workspace: string): string {
  const site = venvSitePackages(workspace);
  const dir = WINDOWS
    ? path.join(site, 'nvidia', 'cu13', 'bin', 'x86_64')
    : path.join(site, 'nvidia', 'cu13', 'lib');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, WINDOWS ? 'cublas64_13.dll' : 'libcublas.so.13'), '');
  return dir;
}

beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-libs-'));
  roots.push(home);
  settings = {};
  resetPolyHost();
  setPolyHost(host);
});

afterEach(() => {
  if (savedPath === undefined) delete process.env.PATH;
  else process.env.PATH = savedPath;
});

afterAll(() => {
  resetPolyHost();
  for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true });
});

describe('libDirsFor', () => {
  test('returns nothing without wheels or BUILD.json', () => {
    const workspace = path.join(home, 'terminal');
    const engineDir = path.join(home, 'engine');
    fs.mkdirSync(workspace, { recursive: true });
    fs.mkdirSync(engineDir, { recursive: true });
    expect(libDirsFor(workspace, engineDir)).toEqual([]);
  });

  test('finds the cu13 wheel libraries by file name', () => {
    const workspace = path.join(home, 'terminal');
    const expected = makeCu13Wheels(workspace);
    const engineDir = path.join(home, 'engine');
    fs.mkdirSync(engineDir, { recursive: true });
    expect(libDirsFor(workspace, engineDir)).toEqual([expected]);
  });

  test('prefers a BUILD.json lib_dirs list, resolved inside the engine folder', () => {
    const workspace = path.join(home, 'terminal');
    makeCu13Wheels(workspace);
    const engineDir = path.join(home, 'engine');
    const rocm = path.join(engineDir, 'rocm', 'bin');
    fs.mkdirSync(rocm, { recursive: true });
    fs.writeFileSync(path.join(engineDir, 'BUILD.json'), JSON.stringify({ lib_dirs: ['rocm/bin', '../../escape'] }));
    expect(libDirsFor(workspace, engineDir)).toEqual([rocm]);
  });

  test('a hip build without a lib_dirs list gets no wheel dirs', () => {
    const workspace = path.join(home, 'terminal');
    makeCu13Wheels(workspace);
    const engineDir = path.join(home, 'engine');
    fs.mkdirSync(engineDir, { recursive: true });
    fs.writeFileSync(path.join(engineDir, 'BUILD.json'), JSON.stringify({ backend: 'hip' }));
    expect(libDirsFor(workspace, engineDir)).toEqual([]);
  });
});

describe('cudaRuntimeAvailable', () => {
  test('false when nothing carries the CUDA libraries', () => {
    const workspace = path.join(home, 'terminal');
    const engineDir = path.join(home, 'engine');
    fs.mkdirSync(workspace, { recursive: true });
    fs.mkdirSync(engineDir, { recursive: true });
    process.env.PATH = path.join(home, 'empty-path');
    expect(cudaRuntimeAvailable(workspace, engineDir)).toBe(false);
  });

  test('true when the venv wheels are present', () => {
    const workspace = path.join(home, 'terminal');
    makeCu13Wheels(workspace);
    const engineDir = path.join(home, 'engine');
    fs.mkdirSync(engineDir, { recursive: true });
    expect(cudaRuntimeAvailable(workspace, engineDir)).toBe(true);
  });

  test('true when the engine folder carries the libraries beside the exe', () => {
    const workspace = path.join(home, 'terminal');
    const engineDir = path.join(home, 'engine');
    fs.mkdirSync(workspace, { recursive: true });
    fs.mkdirSync(engineDir, { recursive: true });
    fs.writeFileSync(path.join(engineDir, WINDOWS ? 'cublas64_13.dll' : 'libcublas.so.13'), '');
    process.env.PATH = '';
    expect(cudaRuntimeAvailable(workspace, engineDir)).toBe(true);
  });

  test('true when a system CUDA on PATH names the library', () => {
    const workspace = path.join(home, 'terminal');
    const engineDir = path.join(home, 'engine');
    fs.mkdirSync(workspace, { recursive: true });
    fs.mkdirSync(engineDir, { recursive: true });
    const cudaBin = path.join(home, 'cuda-bin');
    fs.mkdirSync(cudaBin, { recursive: true });
    fs.writeFileSync(path.join(cudaBin, WINDOWS ? 'cublas64_13.dll' : 'libcublas.so.13.0.96'), '');
    process.env.PATH = cudaBin;
    expect(cudaRuntimeAvailable(workspace, engineDir)).toBe(true);
  });
});
