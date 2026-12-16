/**
 * The projector resolver must obey the console's vision switch: an explicit
 * `off` is a decision, not a missing value — it resolves to NO projector even
 * when a sibling `mmproj*.gguf` would otherwise auto-discover.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PolyCatalogFamily } from '../src/types.js';
import { resetCapabilitiesCache } from '../src/capabilities.js';
import { resolveMachineContext } from '../src/machine.js';
import { isSelfProjector, resolveProjector, visionConfig } from '../src/vision.js';

let root = '';
let model = '';
let projector = '';

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-vision-'));
  model = path.join(root, 'repo', 'Q4', 'model.gguf');
  projector = path.join(root, 'repo', 'mmproj-F16.gguf');
  fs.mkdirSync(path.dirname(model), { recursive: true });
  fs.writeFileSync(model, '');
  fs.writeFileSync(projector, '');
});

afterAll(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('resolveProjector', () => {
  test('blank scans beside the weights and finds the sibling', () => {
    expect(resolveProjector(model, undefined, undefined)?.path).toBe(projector);
    expect(resolveProjector(model, '   ', undefined)?.path).toBe(projector);
  });

  test('the vision switch off resolves to no projector, sibling or not', () => {
    expect(resolveProjector(model, 'off', undefined)).toBeNull();
    expect(resolveProjector(model, 'OFF', undefined)).toBeNull();
    expect(resolveProjector(model, 'none', undefined)).toBeNull();
  });

  test('an explicit pin wins, absolute or relative to the weights', () => {
    const absolute = resolveProjector(model, projector, undefined);
    expect(absolute?.path).toBe(projector);
    expect(absolute?.explicit).toBe(true);
    const relative = resolveProjector(model, '../mmproj-F16.gguf', undefined);
    expect(relative?.path).toBe(projector);
  });

  test('a pinned path that does not exist is reported for the preflight, not hidden', () => {
    const missing = resolveProjector(model, path.join(root, 'nope.gguf'), undefined);
    expect(missing?.exists).toBe(false);
  });

  test('a pin naming the weights themselves is refused, the sibling scan is not', () => {
    // A real generated config had `vision.mmproj` == the model file; handed to
    // `strata-vision --mmproj`, the LLM GGUF is not a projector.
    expect(isSelfProjector(resolveProjector(model, model, undefined), model)).toBe(true);
    expect(isSelfProjector(resolveProjector(model, '../Q4/model.gguf', undefined), model)).toBe(true);
    expect(isSelfProjector(resolveProjector(model, undefined, undefined), model)).toBe(false);
    expect(isSelfProjector(null, model)).toBe(false);
  });

  test('a companion projector from another repository wins over the sibling scan', () => {
    const otherDir = path.join(root, 'other-repo');
    const companion = path.join(otherDir, 'mmproj-BF16.gguf');
    fs.mkdirSync(otherDir, { recursive: true });
    fs.writeFileSync(companion, '');
    try {
      const picked = resolveProjector(model, undefined, root, [path.join(root, 'gone.gguf'), companion]);
      expect(picked?.path).toBe(companion);
      expect(picked?.explicit).toBe(false);
      // An explicit pin still beats the companion; an explicit off disables both.
      expect(resolveProjector(model, projector, root, [companion])?.path).toBe(projector);
      expect(resolveProjector(model, 'off', root, [companion])).toBeNull();
    } finally {
      fs.rmSync(otherDir, { recursive: true, force: true });
    }
  });
});

describe('visionConfig', () => {
  const exe = process.platform === 'win32' ? '.exe' : '';
  const flash = {
    id: 'qwen',
    architectures: ['qwen4exp'],
    layout: { kind: 'gguf-inplace', arch: 'qwen4exp' },
  } as unknown as PolyCatalogFamily;
  const poly = {
    id: 'ornith',
    architectures: ['qwen35moe'],
    layout: { kind: 'gguf-inplace' },
  } as unknown as PolyCatalogFamily;
  let engineDir = '';
  let hipDir = '';

  beforeAll(() => {
    engineDir = path.join(root, 'engine-cpu');
    hipDir = path.join(root, 'engine-hip');
    fs.mkdirSync(engineDir, { recursive: true });
    fs.mkdirSync(hipDir, { recursive: true });
    fs.writeFileSync(path.join(engineDir, `strata-vision${exe}`), '');
    fs.writeFileSync(path.join(hipDir, `strata-vision${exe}`), '');
    fs.writeFileSync(path.join(hipDir, `strata-vision-hip${exe}`), '');
  });

  test('a small card runs the encoder on the CPU with the vendor CPU limits', () => {
    const cfg = visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 8192,
      family: poly,
    })!;
    expect(cfg.exe).toBe(path.join(engineDir, `strata-vision${exe}`));
    expect(cfg.gpu).toBe(false);
    expect(cfg.max_tokens).toBe(300);
    expect(cfg.threads).toBe(Math.max(1, Math.floor(os.cpus().length / 2)));
    expect(cfg).not.toHaveProperty('cpu_exe');
  });

  test('a card past the poly/qwen4 15.5 GiB threshold keeps the encoder on the GPU', () => {
    const cfg = visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 16 * 1024,
      family: poly,
    })!;
    expect(cfg.gpu).toBe(true);
    expect(cfg.max_tokens).toBe(1024);
    expect(cfg).not.toHaveProperty('threads');
    expect(cfg).not.toHaveProperty('cpu_exe');
  });

  test('Flash-Next needs 23.5 GiB for the GPU encoder', () => {
    const cpu = visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 16 * 1024,
      family: flash,
    })!;
    expect(cpu.gpu).toBe(false);
    expect(cpu.max_tokens).toBe(300);
    expect(cpu.threads).toBeGreaterThanOrEqual(1);
    const gpu = visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 24 * 1024,
      family: flash,
    })!;
    expect(gpu.gpu).toBe(true);
    expect(gpu.max_tokens).toBe(1024);
  });

  test('an unreadable VRAM reading keeps the vendor GPU default; a CPU target is CPU', () => {
    expect(visionConfig({ engineDir, modelPath: model, projector, target: 'cuda', family: flash })?.gpu).toBe(true);
    expect(visionConfig({ engineDir, modelPath: model, projector, target: 'cpu', vramMb: 24 * 1024, family: flash })?.gpu).toBe(false);
  });

  test('HIP uses the HIP reader on GPU with the CPU reader as cpu_exe, and CPU otherwise', () => {
    const gpu = visionConfig({
      engineDir: hipDir,
      modelPath: model,
      projector,
      target: 'hip',
      vramMb: 24 * 1024,
      family: flash,
    })!;
    expect(gpu.exe).toBe(path.join(hipDir, `strata-vision-hip${exe}`));
    expect(gpu.gpu).toBe(true);
    expect(gpu.cpu_exe).toBe(path.join(hipDir, `strata-vision${exe}`));
    expect(gpu).not.toHaveProperty('threads');
    const cpu = visionConfig({
      engineDir: hipDir,
      modelPath: model,
      projector,
      target: 'hip',
      vramMb: 8192,
      family: flash,
    })!;
    expect(cpu.exe).toBe(path.join(hipDir, `strata-vision${exe}`));
    expect(cpu.gpu).toBe(false);
    expect(cpu.max_tokens).toBe(300);
    expect(cpu).not.toHaveProperty('cpu_exe');
  });

  test('the operator CPU choice overrides a large card and GPU overrides a small one', () => {
    const forcedCpu = visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 24 * 1024,
      family: flash,
      visionDevice: 'cpu',
    })!;
    expect(forcedCpu.gpu).toBe(false);
    expect(forcedCpu.max_tokens).toBe(300);
    expect(forcedCpu.threads).toBeGreaterThanOrEqual(1);

    const forcedGpu = visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 8192,
      family: flash,
      visionDevice: 'gpu',
    })!;
    expect(forcedGpu.gpu).toBe(true);
    expect(forcedGpu.max_tokens).toBe(1024);
    expect(forcedGpu).not.toHaveProperty('threads');
  });

  test('a CPU execution target wins over a forced GPU encoder', () => {
    expect(visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cpu',
      vramMb: 24 * 1024,
      family: flash,
      visionDevice: 'gpu',
    })?.gpu).toBe(false);
  });

  test('a forced CPU choice on HIP uses the CPU reader rather than the HIP reader', () => {
    const cfg = visionConfig({
      engineDir: hipDir,
      modelPath: model,
      projector,
      target: 'hip',
      vramMb: 24 * 1024,
      family: flash,
      visionDevice: 'cpu',
    })!;
    expect(cfg.exe).toBe(path.join(hipDir, `strata-vision${exe}`));
    expect(cfg.gpu).toBe(false);
    expect(cfg.max_tokens).toBe(300);
    expect(cfg).not.toHaveProperty('cpu_exe');
  });

  test('no reader binary means no vision block', () => {
    const empty = path.join(root, 'engine-empty');
    fs.mkdirSync(empty, { recursive: true });
    expect(visionConfig({ engineDir: empty, modelPath: model, projector, target: 'cuda' })).toBeUndefined();
  });

  test('macOS Metal unified memory runs GPU encoder and sets cpu_exe', () => {
    const metalDir = path.join(root, 'engine-metal');
    fs.mkdirSync(metalDir, { recursive: true });
    fs.writeFileSync(path.join(metalDir, 'strata-vision'), '');
    const metal = resolveMachineContext({ target: 'metal', vramMb: 16384, platform: 'darwin', arch: 'arm64' });
    const cfg = visionConfig({
      engineDir: metalDir,
      modelPath: model,
      projector,
      target: 'metal',
      vramMb: 16384,
      family: flash,
      machine: metal,
    })!;
    expect(cfg.gpu).toBe(true);
    expect(cfg.exe).toBe(path.join(metalDir, 'strata-vision'));
    expect(cfg.cpu_exe).toBe(path.join(metalDir, 'strata-vision'));
  });

  test('HIP vision_archs mismatch degrades to CPU encoder unless operator forces GPU', () => {
    resetCapabilitiesCache();
    const hipFilteredDir = path.join(root, 'engine-hip-filtered');
    fs.mkdirSync(hipFilteredDir, { recursive: true });
    fs.writeFileSync(path.join(hipFilteredDir, `strata-vision${exe}`), '');
    fs.writeFileSync(path.join(hipFilteredDir, `strata-vision-hip${exe}`), '');
    fs.writeFileSync(path.join(hipFilteredDir, 'BUILD.json'), JSON.stringify({
      backend: 'hip',
      archs: ['gfx1100'],
      vision_archs: ['gfx1100'],
    }));
    const mismatchedHip = resolveMachineContext({
      target: 'hip-rdna2',
      vramMb: 24 * 1024,
      binary: path.join(hipFilteredDir, `strata-poly${exe}`),
      gpuHw: { amdGfx: ['gfx1030'], probed: true },
    });
    const degraded = visionConfig({
      engineDir: hipFilteredDir,
      modelPath: model,
      projector,
      target: 'hip-rdna2',
      vramMb: 24 * 1024,
      machine: mismatchedHip,
    })!;
    expect(degraded.gpu).toBe(false);
    expect(degraded.exe).toBe(path.join(hipFilteredDir, `strata-vision${exe}`));

    const forced = visionConfig({
      engineDir: hipFilteredDir,
      modelPath: model,
      projector,
      target: 'hip-rdna2',
      vramMb: 24 * 1024,
      machine: mismatchedHip,
      visionDevice: 'gpu',
    })!;
    expect(forced.gpu).toBe(true);
    expect(forced.exe).toBe(path.join(hipFilteredDir, `strata-vision-hip${exe}`));
  });

  test('structural threshold works without a catalog family (besideGb >= 9 or 48L/512E needs 23.5 GiB, 40L/256E needs 15.5 GiB)', () => {
    expect(visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 16 * 1024,
      arch: 'qwen4exp',
      layers: 48,
      experts: 512,
    })?.gpu).toBe(false);
    expect(visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 16 * 1024,
      arch: 'qwen4exp',
      layers: 40,
      experts: 256,
    })?.gpu).toBe(true);
    expect(visionConfig({
      engineDir,
      modelPath: model,
      projector,
      target: 'cuda',
      vramMb: 16 * 1024,
      besideGb: 10.5,
    })?.gpu).toBe(false);
  });
});

describe('the run page combobox rows', () => {
  test('offers the companions and the scanned sibling, deduped', async () => {
    const { POLY_RUNTIME } = await import('../src/runtime.js');
    const choices = POLY_RUNTIME.projectorChoices?.({
      filePath: model,
      meta: null,
      companions: [projector],
      modelsRoot: root,
    }) ?? [];
    // The companion and the scan name the same file; it appears once, as the
    // model's own.
    expect(choices).toEqual([{ filePath: projector, source: 'model' }]);
  });

  test('a model with no projector anywhere offers nothing', async () => {
    const { POLY_RUNTIME } = await import('../src/runtime.js');
    const lonely = path.join(root, 'lonely', 'model.gguf');
    fs.mkdirSync(path.dirname(lonely), { recursive: true });
    fs.writeFileSync(lonely, '');
    expect(POLY_RUNTIME.projectorChoices?.({ filePath: lonely, meta: null, companions: [], modelsRoot: root })).toEqual([]);
  });
});
