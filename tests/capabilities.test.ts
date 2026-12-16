/**
 * Binary, build metadata, workspace architecture discovery, and hardware
 * capability parsers for PolyStrata portability.
 */
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EngineHostSdk, LocalRunChildLike } from '../../../backend/src/local/engine-runtime.js';
import {
  cachedBinaryCapabilities,
  parsePolyHelp,
  probeBinaryCapabilities,
  readBuildMeta,
  readWorkspaceArches,
  resetCapabilitiesCache,
} from '../src/capabilities.js';
import { resetPolyHost, setPolyHost } from '../src/host.js';
import {
  isUnifiedMemory,
  parseComputeCap,
  parseRocmGfx,
  probeGpuHardware,
  resetMachineProbeCache,
} from '../src/machine.js';

const roots: string[] = [];
let home = '';

function tempDir(prefix = 'poly-cap-'): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  roots.push(dir);
  return dir;
}

function fakeChild(stdout: string, code: number): LocalRunChildLike {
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
    on: (event, listener) => events.on(event, listener),
  };
}

beforeEach(() => {
  home = tempDir();
  resetCapabilitiesCache();
  resetMachineProbeCache();
  resetPolyHost();
});

afterEach(() => {
  resetPolyHost();
  resetCapabilitiesCache();
  resetMachineProbeCache();
});

afterAll(() => {
  for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true });
});

describe('parsePolyHelp & binary probe', () => {
  test('extracts accepted flags and real --kv formats without matching prose words', () => {
    const help = [
      'usage: strata-poly --model PATH --max-context N --expert-profile PATH',
      '  --kv FMT              KV cache format: fp16 (default), q8_0, q4_0, nvfp4/fp4, int8, int8k, fp8',
      '  --kv-resident N       Stream KV cache from RAM keeping N window tokens',
      '  --conversation-cache-mib SPEC',
      '  --vram-reserve-mib N  VRAM headroom in MiB',
      '  --prompt-batch N      Prefill batch size',
      '  --no-draft            Disable draft layer',
      '  --draft-model PATH    External draft file',
      '  --threads N           CPU worker threads',
      '  --tail-skip N         Experts omitted at the tail',
    ].join('\n');

    const caps = parsePolyHelp(help);
    expect(caps.probed).toBe(true);
    expect([...caps.kvFormats].sort()).toEqual(['fp16', 'fp8', 'int8', 'int8k', 'nvfp4', 'q4_0', 'q8_0']);
    expect(caps.flags.has('--kv')).toBe(true);
    expect(caps.flags.has('--kv-resident')).toBe(true);
    expect(caps.flags.has('--prompt-batch')).toBe(true);
    expect(caps.flags.has('--vram-reserve-mib')).toBe(true);
    expect(caps.kvFormats.has('k8v4')).toBe(false);
  });

  test('discovers new explicitly-listed KV formats without a plugin-side token list', () => {
    const caps = parsePolyHelp([
      'usage: strata-poly --model PATH --kv FMT',
      '  --kv FMT  KV cache formats: fp16 (default), q8_0, q5_1, fp4',
      '  --threads N  worker threads',
    ].join('\n'));

    expect([...caps.kvFormats].sort()).toEqual(['fp16', 'nvfp4', 'q5_1', 'q8_0']);
  });

  test('probeBinaryCapabilities parses output even when strata-poly --help exits with code 1', async () => {
    const bin = path.join(home, process.platform === 'win32' ? 'strata-poly.exe' : 'strata-poly');
    fs.writeFileSync(bin, 'dummy');
    const seenEnv: Array<Record<string, string | undefined>> = [];

    setPolyHost({
      ocrHome: () => home,
      engineInstallRoot: () => path.join(home, 'engines'),
      proxyEnv: () => ({ HTTP_PROXY: 'http://ignored.invalid:9999' }),
      pipeChildLines: (pipe, onLine) => {
        pipe?.on('data', (chunk) => {
          for (const line of String(chunk).split(/\r?\n/)) onLine(line);
        });
      },
      spawnChild: (_cmd, args, opts) => {
        seenEnv.push((opts as { env: Record<string, string | undefined> }).env);
        expect(args).toEqual(['--help']);
        // Real strata-poly.exe exits 1 while printing help!
        return fakeChild(
          'usage: strata-poly --model M --kv FMT\n  --kv FMT (fp16, q8_0, q4_0, nvfp4, int8, int8k, fp8)\n  --prompt-batch N\n',
          1,
        );
      },
      killChild: () => {},
    } as unknown as EngineHostSdk);

    expect(cachedBinaryCapabilities(bin)).toBeNull();
    const caps = await probeBinaryCapabilities(bin, [path.join(home, 'cuda-dlls')]);
    expect(caps?.probed).toBe(true);
    expect(caps?.kvFormats.has('nvfp4')).toBe(true);
    expect(caps?.flags.has('--prompt-batch')).toBe(true);
    expect(cachedBinaryCapabilities(bin)).toEqual(caps!);
    // Local binary probe must not merge host.proxyEnv(), and must carry libDirs.
    expect(seenEnv[0]?.HTTP_PROXY).not.toBe('http://ignored.invalid:9999');
    const pathKey = process.platform === 'win32' ? 'PATH' : process.platform === 'linux' ? 'LD_LIBRARY_PATH' : 'DYLD_LIBRARY_PATH';
    expect(seenEnv[0]?.[pathKey]).toContain('cuda-dlls');
  });
});

describe('readBuildMeta & readWorkspaceArches', () => {
  test('reads backend, cudaMajor, archs, vision_archs, and lib_dirs from BUILD.json', () => {
    const dir = path.join(home, 'build');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'BUILD.json'), JSON.stringify({
      backend: 'cuda',
      version: '0.2.20-poly.14',
      cuda: '13.0',
      archs: ['sm_80', 'sm_86', 'sm_89', 'sm_120'],
      vision: true,
      vision_archs: ['sm_80', 'sm_89'],
      lib_dirs: ['cuda/bin'],
    }));
    const meta = readBuildMeta(dir);
    expect(meta).toEqual({
      backend: 'cuda',
      version: '0.2.20-poly.14',
      cuda: '13.0',
      cudaMajor: 13,
      archs: ['sm_80', 'sm_86', 'sm_89', 'sm_120'],
      vision: true,
      visionArchs: ['sm_80', 'sm_89'],
      libDirs: ['cuda/bin'],
      cudaDirs: [],
    });
    expect(readBuildMeta(path.join(home, 'nonexistent'))).toBeNull();
  });

  test('discovers new GGUF architectures declared in workspace setup.py', () => {
    const ws = path.join(home, 'terminal');
    fs.mkdirSync(ws, { recursive: true });
    fs.writeFileSync(path.join(ws, 'setup.py'), [
      'POLY_GGUF_ARCHS = {',
      '    "qwen35moe",',
      '    "qwen5moe",',
      '}',
      'NEW_FAMILIES = [{"id": "future", "arch": "future_moe"}]',
    ].join('\n'));
    const arches = readWorkspaceArches(ws);
    expect(arches.has('qwen35moe')).toBe(true);
    expect(arches.has('qwen5moe')).toBe(true);
    expect(arches.has('future_moe')).toBe(true);
  });
});

describe('hardware capability parsers & unified memory detection', () => {
  test('parseComputeCap chooses minimum compute capability across multiple GPUs', () => {
    expect(parseComputeCap('8.9\n7.5\n')).toBe(75);
    expect(parseComputeCap('12.0\n')).toBe(120);
    expect(parseComputeCap('not-a-gpu\n')).toBeUndefined();
  });

  test('parseRocmGfx extracts unique gfx targets and filters gfx000', () => {
    const output = [
      'Agent 1: gfx000',
      '  Name: gfx1100',
      'Agent 3: gfx1100',
      'Agent 4: gfx1151',
    ].join('\n');
    expect(parseRocmGfx(output)).toEqual(['gfx1100', 'gfx1151']);
  });

  test('isUnifiedMemory handles Metal, hip-igpu, Ryzen AI APUs, and GB10 arm64 CUDA', () => {
    expect(isUnifiedMemory({ target: 'metal', backend: 'metal', platform: 'darwin', arch: 'arm64' })).toBe(true);
    expect(isUnifiedMemory({ target: 'hip-igpu', backend: 'hip', platform: 'win32', arch: 'x64' })).toBe(true);
    expect(isUnifiedMemory({ target: 'hip-rdna3', backend: 'hip', platform: 'linux', arch: 'x64', amdGfx: ['gfx1151'] })).toBe(true);
    expect(isUnifiedMemory({ target: 'hip-rdna3', backend: 'hip', platform: 'linux', arch: 'x64', amdGfx: ['gfx1100'] })).toBe(false);
    expect(isUnifiedMemory({ target: 'cuda13', backend: 'cuda', platform: 'linux', arch: 'arm64' })).toBe(true);
    expect(isUnifiedMemory({ target: 'cuda13', backend: 'cuda', platform: 'linux', arch: 'x64' })).toBe(false);
  });

  test('probeGpuHardware parses nvidia-smi output once per backend and handles failures softly', async () => {
    let calls = 0;
    setPolyHost({
      pipeChildLines: (pipe, onLine) => {
        pipe?.on('data', (chunk) => {
          for (const line of String(chunk).split(/\r?\n/)) onLine(line);
        });
      },
      spawnChild: (cmd) => {
        calls += 1;
        if (cmd === 'nvidia-smi') return fakeChild('8.6\n', 0);
        return fakeChild('', 1);
      },
      killChild: () => {},
    } as unknown as EngineHostSdk);

    const first = await probeGpuHardware('cuda');
    const second = await probeGpuHardware('cuda');
    expect(first).toEqual({ cudaSm: 86, probed: true });
    expect(second).toEqual(first);
    expect(calls).toBe(1);

    const metal = await probeGpuHardware('metal');
    expect(metal).toEqual({ probed: true });
    expect(calls).toBe(1);
  });
});
