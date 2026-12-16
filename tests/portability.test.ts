/**
 * End-to-end portability suite for PolyStrata:
 * - arbitrary non-catalog GGUFs across platforms/targets (CUDA, HIP, Metal, WSL)
 * - dynamic workspace `setup.py` architecture discovery
 * - multi-shard completeness and `mixedGateUp` validation
 * - `STRATA_PLE_DIRECT=auto` env injection and `--host` forwarding
 * - physics-based `vramBesideGb` measurement for real-scale GGUFs
 * - bundled `<engineDir>/profiles/<arch>-<L>x<E>.prof` fallback
 * - ADR-0042 `probePolyEnvironment()` preflight
 */
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EngineHostSdk, GgufMeta, LocalRunChildLike } from '../../../backend/src/local/engine-runtime.js';
import { createPlugin } from '../index.js';
import { polyBudgetSource } from '../src/budget.js';
import { resetCapabilitiesCache } from '../src/capabilities.js';
import { resetHybridThreadsCache } from '../src/cpu.js';
import { probePolyEnvironment } from '../src/environment.js';
import { resetPolyHost } from '../src/host.js';
import { seedExpertProfile } from '../src/launch.js';
import { resetMachineProbeCache } from '../src/machine.js';
import { missingShards, packPaths } from '../src/paths.js';
import { POLY_RUNTIME } from '../src/runtime.js';
import { FRONT_END_MARKER, TERMINAL_MARKERS } from '../src/types.js';
import { writePolyGguf } from './gguf-fixture.js';

const roots: string[] = [];
let home = '';
let workspace = '';
let engineDir = '';
let binary = '';
let installedTargets: Array<{ target: string }> = [];
let pythonProbeHandler: (cmd: string, args: string[]) => { stdout: string; code: number; error?: string } = () => ({
  stdout: 'ok:3.12\n',
  code: 0,
});
let binaryHelpText = [
  'usage: strata-poly --model M --max-context C --expert-profile P',
  '  --kv FMT (fp16, q8_0, q4_0, nvfp4, int8, int8k, fp8)',
  '  --kv-resident N',
  '  --conversation-cache-mib N',
  '  --vram-reserve-mib N',
  '  --prompt-batch N',
  '  --threads N',
  '  --no-draft',
  '  --draft-model PATH',
  '  --ple-direct',
  '  --ple-mmap',
].join('\n');
let gpuSmiStdout = '8.9\n';

const savedEnv: Record<string, string | undefined> = {};

function makeChild(stdout: string, code: number, errMsg?: string): LocalRunChildLike {
  const events = new EventEmitter();
  const out = new EventEmitter();
  const err = new EventEmitter();
  queueMicrotask(() => {
    if (errMsg) {
      events.emit('error', new Error(errMsg));
      return;
    }
    if (stdout) out.emit('data', stdout);
    events.emit('close', code);
  });
  return {
    pid: 42,
    stdout: out,
    stderr: err,
    on: (event, listener) => events.on(event, listener),
  };
}

function makeTerminal(dir: string): string {
  for (const marker of TERMINAL_MARKERS) {
    const file = path.join(dir, marker);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `# ${marker}\n`);
  }
  const venvPy = process.platform === 'win32'
    ? path.join(dir, '.venv', 'Scripts', 'python.exe')
    : path.join(dir, '.venv', 'bin', 'python');
  fs.mkdirSync(path.dirname(venvPy), { recursive: true });
  fs.writeFileSync(venvPy, '');
  return dir;
}

function makeHost(): EngineHostSdk {
  return {
    ocrHome: () => home,
    defaultCtx: () => 32768,
    readGgufMeta: (filePath: string): GgufMeta | null => {
      if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) return null;
      return { ok: true, arch: 'qwen4exp', experts: 512, layers: 48 } as unknown as GgufMeta;
    },
    readLocalModelSettings: () => ({}),
    hfCredentials: () => ({ endpoint: 'https://hf.invalid' }),
    modelsDir: () => path.join(home, 'models'),
    proxyEnv: () => ({}),
    installedEngines: () => installedTargets,
    engineInstallRoot: () => path.join(home, 'engines'),
    installArchive: async () => ({ ok: false, code: 'unused', error: 'unused' }),
    pipeChildLines: (pipe, onLine) => {
      pipe?.on('data', (chunk) => {
        for (const line of String(chunk).split(/\r?\n/)) onLine(line);
      });
    },
    spawnChild: (cmd, args) => {
      if (args.includes('--help')) return makeChild(binaryHelpText, 1);
      if (cmd === 'nvidia-smi') return makeChild(gpuSmiStdout, 0);
      if (cmd === 'rocminfo') return makeChild('Name: gfx1100\n', 0);
      if (cmd === 'powershell.exe') return makeChild('', 1);
      if (args.includes('-c')) {
        const res = pythonProbeHandler(cmd, args);
        return makeChild(res.stdout, res.code, res.error);
      }
      return makeChild('', 0);
    },
    killChild: () => {},
  };
}

function preparePack(modelPath: string): void {
  const pack = packPaths(modelPath, path.join(home, 'engines', 'poly-strata-engine', 'data'));
  fs.mkdirSync(pack.tokenizerDir, { recursive: true });
  fs.writeFileSync(pack.marker, '{}');
}

beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-port-'));
  roots.push(home);
  savedEnv.APPDATA ??= process.env.APPDATA;
  savedEnv.LOCALAPPDATA ??= process.env.LOCALAPPDATA;
  savedEnv.USERPROFILE ??= process.env.USERPROFILE;
  savedEnv.HOME ??= process.env.HOME;
  savedEnv.STRATA_PLE_DIRECT ??= process.env.STRATA_PLE_DIRECT;
  process.env.APPDATA = path.join(home, 'AppData', 'Roaming');
  process.env.LOCALAPPDATA = path.join(home, 'AppData', 'Local');
  process.env.USERPROFILE = home;
  process.env.HOME = home;
  delete process.env.POLYSTRATA_HOME;
  delete process.env.POLYSTRATA_DIR;
  delete process.env.STRATA_INSTALL_DIR;
  delete process.env.STRATA_PLE_DIRECT;

  workspace = makeTerminal(path.join(home, 'engines', 'poly-strata-engine', 'terminal'));
  fs.writeFileSync(path.join(workspace, FRONT_END_MARKER), JSON.stringify({ version: '0.2.20-poly.14', installedAt: 1 }));
  engineDir = path.join(home, 'engines', 'poly-strata-engine', '0.2.20-poly.14-cuda13');
  fs.mkdirSync(engineDir, { recursive: true });
  binary = path.join(engineDir, process.platform === 'win32' ? 'strata-poly.exe' : 'strata-poly');
  fs.writeFileSync(binary, 'bin');
  fs.writeFileSync(path.join(engineDir, 'BUILD.json'), JSON.stringify({
    backend: 'cuda',
    cuda: '13.0',
    archs: ['sm_80', 'sm_86', 'sm_89', 'sm_120'],
  }));
  installedTargets = [{ target: 'cuda13' }];
  pythonProbeHandler = () => ({ stdout: 'ok:3.12\n', code: 0 });
  gpuSmiStdout = '8.9\n';

  resetCapabilitiesCache();
  resetMachineProbeCache();
  resetHybridThreadsCache();
  resetPolyHost();
  createPlugin(makeHost());
});

afterEach(() => {
  for (const [key, val] of Object.entries(savedEnv)) {
    if (val === undefined) delete process.env[key];
    else process.env[key] = val;
  }
  resetPolyHost();
  resetCapabilitiesCache();
  resetMachineProbeCache();
  resetHybridThreadsCache();
});

afterAll(() => {
  for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true });
});

describe('cross-machine and arbitrary-model portability', () => {
  test('non-catalog qwen4exp model with PLE launches with arch config, STRATA_PLE_DIRECT=auto, --host, and physics besideGb', async () => {
    const modelPath = path.join(home, 'models', 'Completely-Custom-Model.gguf');
    fs.mkdirSync(path.dirname(modelPath), { recursive: true });
    writePolyGguf(modelPath, {
      metadata: [
        { key: 'general.architecture', type: 'string', value: 'qwen4exp' },
        { key: 'general.name', type: 'string', value: 'Custom Abliterated Build' },
        { key: 'qwen4exp.block_count', type: 'u32', value: 48 },
        { key: 'qwen4exp.expert_count', type: 'u32', value: 512 },
      ],
      tensors: [
        { name: 'per_layer_token_embd.weight', dims: [1_000_000_000], type: 8 }, // 1.06 GB PLE
        { name: 'token_embd.weight', dims: [1_000_000_000], type: 1 }, // 2.0 GB real dense (>= 100 MiB)
        { name: 'blk.0.ffn_gate_exps.weight', dims: [5_000_000_000], type: 0 }, // 20 GB expert
      ],
    });
    preparePack(modelPath);

    const verdict = POLY_RUNTIME.serves({
      modelPath,
      meta: { ok: true, arch: 'qwen4exp', experts: 512, layers: 48 } as unknown as GgufMeta,
      profile: {},
    });
    expect(verdict.serves).toBe(true);

    // Physics-based besideGb uses real 2.0 GB dense + 32K KV + 1.5 GiB reserve (never catalog guess!).
    const budget = polyBudgetSource(modelPath)!;
    expect(budget.origin).toBe('measured');
    expect(budget.pleBytes).toBeGreaterThan(1_000_000_000);
    expect(budget.model.vramBesideGb).toBeGreaterThan(3.5);
    expect(budget.model.vramBesideGb).toBeLessThan(6);

    // Launch via spawnPlan preview (with HIP backend target so CUDA DLL check is not required here).
    // Ample RAM -> emits --ple-mmap and omits STRATA_PLE_DIRECT so there is no conflict.
    const amplePlan = await POLY_RUNTIME.spawnPlan({
      runId: 'run-custom-1',
      modelPath,
      profile: {},
      port: 19001,
      host: '0.0.0.0',
      ctx: 32768,
      ngl: -1,
      options: { kvCacheQ8: false, headroom: true, extraArgs: [] },
      backend: 'rocm',
      target: 'hip-rdna3',
      binary,
      vramMb: 24576,
      ramBytes: 128 * (2 ** 30),
      ramAvailableBytes: 96 * (2 ** 30),
      preview: true,
    });
    expect(Array.isArray(amplePlan)).toBe(true);
    if (!Array.isArray(amplePlan)) return;
    const spec = amplePlan[0];
    expect(spec.env?.STRATA_PLE_DIRECT).toBeUndefined();
    expect(spec.args).toContain('--host');
    expect(spec.args).toContain('0.0.0.0');

    const cfg = JSON.parse(spec.derived![0].content) as Record<string, unknown>;
    expect(cfg.arch).toBe('qwen4exp');
    expect(cfg.host).toBe('0.0.0.0');
    expect(cfg.backend).toBe('hip');
    expect(cfg.args).toContain('--ple-mmap');
    expect(cfg.args).not.toContain('--ple-direct');
    expect(cfg.args).not.toContain('int8');
    expect(cfg.args).not.toContain('k8v4');
    // ADR-0045 §12 invariant: never write lazy_load / --lazy / idle_unload_s.
    expect(spec.derived![0].content).not.toContain('lazy_load');
    expect(spec.derived![0].content).not.toContain('--lazy');
    expect(spec.derived![0].content).not.toContain('idle_unload_s');

    // Tight available RAM -> automatically selects --ple-direct without operator edits.
    const tightPlan = await POLY_RUNTIME.spawnPlan({
      runId: 'run-custom-tight',
      modelPath,
      profile: {},
      port: 19002,
      host: '127.0.0.1',
      ctx: 32768,
      ngl: -1,
      options: { kvCacheQ8: false, headroom: true, extraArgs: [] },
      backend: 'rocm',
      target: 'hip-rdna3',
      binary,
      vramMb: 24576,
      ramBytes: 24 * (2 ** 30),
      ramAvailableBytes: 2 * (2 ** 30),
      preview: true,
    });
    expect(Array.isArray(tightPlan)).toBe(true);
    if (!Array.isArray(tightPlan)) return;
    const tightCfg = JSON.parse(tightPlan[0].derived![0].content) as Record<string, unknown>;
    expect(tightCfg.args).toContain('--ple-direct');
    expect(tightCfg.args).not.toContain('--ple-mmap');
    expect(tightPlan[0].env?.STRATA_PLE_DIRECT).toBeUndefined();

    // Mechanical HDD under tight RAM -> keeps --ple-mmap instead of --ple-direct.
    const hddTightPlan = await POLY_RUNTIME.spawnPlan({
      runId: 'run-custom-hdd-tight',
      modelPath,
      profile: {},
      port: 19006,
      host: '127.0.0.1',
      ctx: 32768,
      ngl: -1,
      options: { kvCacheQ8: false, headroom: true, extraArgs: [] },
      backend: 'rocm',
      target: 'hip-rdna3',
      binary,
      vramMb: 24576,
      ramBytes: 24 * (2 ** 30),
      ramAvailableBytes: 2 * (2 ** 30),
      storage: { media: 'hdd', bus: 'sata', mount: 'D:' },
      preview: true,
    });
    expect(Array.isArray(hddTightPlan)).toBe(true);
    if (!Array.isArray(hddTightPlan)) return;
    const hddTightCfg = JSON.parse(hddTightPlan[0].derived![0].content) as Record<string, unknown>;
    expect(hddTightCfg.args).toContain('--ple-mmap');
    expect(hddTightCfg.args).not.toContain('--ple-direct');

    // Older binary lacking --ple-direct/--ple-mmap falls back cleanly to STRATA_PLE_DIRECT=1 / 0 / auto.
    const savedHelp = binaryHelpText;
    binaryHelpText = savedHelp
      .split('\n')
      .filter((line) => !line.includes('--ple-direct') && !line.includes('--ple-mmap'))
      .join('\n');
    resetCapabilitiesCache();
    try {
      const envTight = await POLY_RUNTIME.spawnPlan({
        runId: 'run-old-tight',
        modelPath,
        profile: {},
        port: 19003,
        ctx: 32768,
        ngl: -1,
        options: { kvCacheQ8: false, headroom: true, extraArgs: [] },
        backend: 'rocm',
        target: 'hip-rdna3',
        binary,
        vramMb: 24576,
        ramBytes: 24 * (2 ** 30),
        ramAvailableBytes: 2 * (2 ** 30),
        preview: true,
      });
      expect(Array.isArray(envTight) && envTight[0].env?.STRATA_PLE_DIRECT).toBe('1');

      const envAmple = await POLY_RUNTIME.spawnPlan({
        runId: 'run-old-ample',
        modelPath,
        profile: {},
        port: 19004,
        ctx: 32768,
        ngl: -1,
        options: { kvCacheQ8: false, headroom: true, extraArgs: [] },
        backend: 'rocm',
        target: 'hip-rdna3',
        binary,
        vramMb: 24576,
        ramBytes: 128 * (2 ** 30),
        ramAvailableBytes: 96 * (2 ** 30),
        preview: true,
      });
      expect(Array.isArray(envAmple) && envAmple[0].env?.STRATA_PLE_DIRECT).toBe('0');

      const noPlePath = path.join(home, 'models', 'Qwen4-NoPleHeader.gguf');
      writePolyGguf(noPlePath, {
        metadata: [{ key: 'general.architecture', type: 'string', value: 'qwen4exp' }],
        tensors: [{ name: 'blk.0.ffn_gate_exps.weight', dims: [1_000_000], type: 8 }],
      });
      preparePack(noPlePath);
      const envAuto = await POLY_RUNTIME.spawnPlan({
        runId: 'run-old-auto',
        modelPath: noPlePath,
        profile: {},
        port: 19005,
        ctx: 32768,
        ngl: -1,
        options: { kvCacheQ8: false, headroom: true, extraArgs: [] },
        backend: 'rocm',
        target: 'hip-rdna3',
        binary,
        vramMb: 24576,
        preview: true,
      });
      expect(Array.isArray(envAuto) && envAuto[0].env?.STRATA_PLE_DIRECT).toBe('auto');
    } finally {
      binaryHelpText = savedHelp;
      resetCapabilitiesCache();
    }
  });

  test('new workspace setup.py architectures are accepted automatically by serves and budget', () => {
    fs.writeFileSync(path.join(workspace, 'setup.py'), 'POLY_GGUF_ARCHS = ["qwen5moe"]\n');
    const modelPath = path.join(home, 'models', 'Future-Qwen5.gguf');
    fs.mkdirSync(path.dirname(modelPath), { recursive: true });
    writePolyGguf(modelPath, {
      metadata: [
        { key: 'general.architecture', type: 'string', value: 'qwen5moe' },
        { key: 'qwen5moe.block_count', type: 'u32', value: 32 },
        { key: 'qwen5moe.attention.head_count_kv', type: 'u32', value: 8 },
        { key: 'qwen5moe.attention.key_length', type: 'u32', value: 128 },
      ],
      tensors: [
        { name: 'token_embd.weight', dims: [150_000_000], type: 1 }, // 300 MB dense
        { name: 'blk.0.ffn_gate_exps.weight', dims: [1_000_000_000], type: 0 }, // 4 GB expert
      ],
    });
    preparePack(modelPath);

    const verdict = POLY_RUNTIME.serves({
      modelPath,
      meta: { ok: true, arch: 'qwen5moe', experts: 128, layers: 32 } as unknown as GgufMeta,
      profile: {},
    });
    expect(verdict.serves).toBe(true);

    const budget = polyBudgetSource(modelPath);
    expect(budget?.origin).toBe('measured');
    expect(budget?.arch).toBe('qwen5moe');
    expect(budget?.model.vramBesideGb).toBeGreaterThan(2);
  });

  test('rejects missing shard 3 in a 4-shard split and mixed gate/up types before spawn', async () => {
    const dir = path.join(home, 'models', 'split4');
    fs.mkdirSync(dir, { recursive: true });
    const s1 = path.join(dir, 'Model-00001-of-00004.gguf');
    const s2 = path.join(dir, 'Model-00002-of-00004.gguf');
    const s4 = path.join(dir, 'Model-00004-of-00004.gguf');
    for (const f of [s1, s2, s4]) fs.writeFileSync(f, 'x');
    preparePack(s1);

    expect(missingShards(s1)).toEqual([path.join(dir, 'Model-00003-of-00004.gguf')]);
    const shardVerdict = POLY_RUNTIME.serves({
      modelPath: s1,
      meta: { ok: true, arch: 'qwen4exp', experts: 256 } as unknown as GgufMeta,
      profile: {},
    });
    expect(shardVerdict.serves).toBe(false);
    expect(shardVerdict.reason).toContain('00003-of-00004');

    const mixed = path.join(home, 'models', 'MixedGateUp.gguf');
    writePolyGguf(mixed, {
      metadata: [{ key: 'general.architecture', type: 'string', value: 'qwen4exp' }],
      tensors: [
        { name: 'blk.2.ffn_gate_exps.weight', dims: [32], type: 8 }, // Q8_0
        { name: 'blk.2.ffn_up_exps.weight', dims: [256], type: 12 }, // Q4_K
      ],
    });
    preparePack(mixed);
    const mixedVerdict = POLY_RUNTIME.serves({
      modelPath: mixed,
      meta: { ok: true, arch: 'qwen4exp', experts: 128 } as unknown as GgufMeta,
      profile: {},
    });
    expect(mixedVerdict.serves).toBe(false);
    expect(mixedVerdict.reason).toContain('ffn_gate_exps');
    expect(mixedVerdict.reason).toContain('Q8_0');
    expect(mixedVerdict.reason).toContain('Q4_K');
  });

  test('seeds bundled <engineDir>/profiles/<arch>-<L>x<E>.prof when no catalog profile is set', () => {
    const profilesDir = path.join(engineDir, 'profiles');
    fs.mkdirSync(profilesDir, { recursive: true });
    const bundled = path.join(profilesDir, 'qwen4exp-40x256.prof');
    fs.writeFileSync(bundled, 'seed-from-engine\n');

    const dataRoot = path.join(home, 'engines', 'poly-strata-engine', 'data');
    const pack = packPaths(path.join(home, 'models', 'Any-40x256.gguf'), dataRoot);
    seedExpertProfile({
      workspace,
      pack,
      engineDir,
      arch: 'qwen4exp',
      layers: 40,
      experts: 256,
      preview: false,
    });
    expect(fs.readFileSync(pack.profilePath, 'utf8')).toBe('seed-from-engine\n');
  });
});

describe('ADR-0042 probePolyEnvironment', () => {
  test('reports present frontend and python on a healthy non-CUDA setup without emitting cuda_runtime', async () => {
    installedTargets = [{ target: 'hip-rdna3' }];
    const reports = await probePolyEnvironment();
    expect(reports).toEqual([
      { code: 'frontend_workspace', status: 'present' },
      { code: 'python_runtime', status: 'present' },
    ]);
  });

  test('reports cuda_runtime missing when cuda13 is installed without CUDA libraries, and present when engine carries DLL', async () => {
    installedTargets = [{ target: 'cuda13' }];
    const missing = await probePolyEnvironment();
    const cudaMissing = missing.find((r) => r.code === 'cuda_runtime');
    expect(cudaMissing?.status).toBe('missing');
    expect(cudaMissing?.params?.lib).toBeTruthy();

    fs.writeFileSync(
      path.join(engineDir, process.platform === 'win32' ? 'cublas64_13.dll' : 'libcublas.so.13'),
      '',
    );
    const present = await probePolyEnvironment();
    expect(present.find((r) => r.code === 'cuda_runtime')?.status).toBe('present');
  });

  test('distinguishes outdated python, missing python3-venv, and unknown timeout', async () => {
    fs.rmSync(workspace, { recursive: true, force: true });
    installedTargets = [];

    pythonProbeHandler = () => ({ stdout: 'old:3.9\n', code: 2 });
    let reports = await probePolyEnvironment();
    expect(reports.find((r) => r.code === 'frontend_workspace')?.status).toBe('missing');
    expect(reports.find((r) => r.code === 'python_runtime')).toEqual({
      code: 'python_runtime',
      status: 'outdated',
      params: { found: '3.9', min: '3.10' },
    });

    pythonProbeHandler = () => ({ stdout: 'no-venv:3.12\n', code: 3 });
    reports = await probePolyEnvironment();
    expect(reports.find((r) => r.code === 'python_runtime')?.status).toBe('present');
    expect(reports.find((r) => r.code === 'python_venv')?.status).toBe('missing');

    pythonProbeHandler = () => ({ stdout: '', code: null, error: 'timed out after 15000ms' });
    reports = await probePolyEnvironment();
    expect(reports.find((r) => r.code === 'python_runtime')?.status).toBe('unknown');
  });
});
