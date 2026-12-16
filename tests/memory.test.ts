/**
 * The vendor memory model behind PolyStrata's resource budget: the card's
 * fixed part (`vram_beside_gb`, context rows past 32K, GPU image encoder)
 * plus the routed experts it holds; RAM is the experts it cannot hold.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EngineHostSdk } from '../../../backend/src/local/engine-runtime.js';
import { resetPolyHost, setPolyHost } from '../src/host.js';
import { polyLaunchBudget, polyRamResident, VENDOR_BESIDE_GB, VENDOR_ROW_BYTES } from '../src/memory.js';
import { POLY_PROFILE } from '../src/profile.js';
import { POLY_RUNTIME } from '../src/runtime.js';
import { writePolyGguf } from './gguf-fixture.js';

const GIB = 2 ** 30;
const GB = 1e9;
const GB_PER_GIB = GIB / GB;

describe('polyLaunchBudget', () => {
  test('partial fit: the card holds what fits beside the fixed part, the rest is RAM', () => {
    const budget = polyLaunchBudget({
      model: { arenaGb: 21.6, vramBesideGb: 4.4 },
      family: { rowBytes: 26624, visionVramGb: 1.6 },
      ctx: 32768,
      vramMb: 8192,
      visionOnGpu: false,
    });
    // 8 GiB card: 8 - 4.4 = 3.6 GiB of experts, converted to decimal GB.
    expect(budget).toEqual({
      vramBytes: 8 * GIB,
      ramBytes: Math.round((21.6 - 3.6 * GB_PER_GIB) * GB),
    });
  });

  test('all experts on the card leaves no RAM contribution', () => {
    const budget = polyLaunchBudget({
      model: { arenaGb: 21.6, vramBesideGb: 4.4 },
      ctx: 32768,
      vramMb: 32768,
      visionOnGpu: false,
    });
    expect(budget).toEqual({
      vramBytes: Math.round(4.4 * GIB + 21.6 * GB),
      ramBytes: 0,
    });
  });

  test('a GPU image encoder takes VRAM away from the expert cache', () => {
    const model = { arenaGb: 21.6, vramBesideGb: 4.4 };
    const family = { rowBytes: 26624, visionVramGb: 1.6 };
    const plain = polyLaunchBudget({ model, family, ctx: 32768, vramMb: 8192, visionOnGpu: false })!;
    const vision = polyLaunchBudget({ model, family, ctx: 32768, vramMb: 8192, visionOnGpu: true })!;
    // 1.6 GiB of experts moved from the card to RAM; VRAM total is unchanged.
    const moved = Math.round(1.6 * GIB);
    expect(vision.vramBytes).toBe(plain.vramBytes);
    expect(vision.ramBytes).toBe(plain.ramBytes + moved);
  });

  test('context rows past 32K move experts from the card to RAM', () => {
    const model = { arenaGb: 10, vramBesideGb: 4 };
    const family = { rowBytes: 20480 };
    const base = polyLaunchBudget({ model, family, ctx: 32768, vramMb: 8192, visionOnGpu: false })!;
    const longer = polyLaunchBudget({ model, family, ctx: 65536, vramMb: 8192, visionOnGpu: false })!;
    const rowsBytes = 32768 * 20480;
    expect(longer.vramBytes).toBe(base.vramBytes);
    expect(longer.ramBytes - base.ramBytes).toBe(Math.round(rowsBytes));
  });

  test('vendor defaults fill a model without vram_beside_gb or row_bytes', () => {
    const budget = polyLaunchBudget({
      model: { arenaGb: 10 },
      ctx: 32768,
      vramMb: 16384,
      visionOnGpu: false,
    })!;
    expect(VENDOR_BESIDE_GB).toBe(12);
    // (16 - 12) GiB of experts fit beside the 12 GiB fixed part.
    expect(budget.vramBytes).toBe(16 * GIB);
    expect(budget.ramBytes).toBe(Math.round((10 - 4 * GB_PER_GIB) * GB));
    const longer = polyLaunchBudget({ model: { arenaGb: 10 }, ctx: 65536, vramMb: 16384, visionOnGpu: false })!;
    expect(longer.ramBytes - budget.ramBytes).toBe(Math.round(32768 * VENDOR_ROW_BYTES));
  });

  test('a missing catalog entry or VRAM reading yields no estimate', () => {
    expect(polyLaunchBudget({ ctx: 32768, vramMb: 8192, visionOnGpu: false })).toBeNull();
    expect(polyLaunchBudget({ model: { arenaGb: 0 }, ctx: 32768, vramMb: 8192, visionOnGpu: false })).toBeNull();
    expect(polyLaunchBudget({ model: { arenaGb: 10 }, ctx: 32768, visionOnGpu: false })).toBeNull();
    expect(polyLaunchBudget({ model: { arenaGb: 10 }, ctx: 32768, vramMb: 0, visionOnGpu: false })).toBeNull();
  });
});

describe('polyRamResident', () => {
  test('fits when the resident set plus the vendor slack stays inside the free budget', () => {
    const where = { ramBytes: 32 * GIB, ramAvailableBytes: 16 * GIB };
    expect(polyRamResident(14 * GIB, where)).toEqual({ bytes: 14 * GIB, availableBytes: 16 * GIB, fits: true });
    expect(polyRamResident(14 * GIB + 1, where)).toEqual({ bytes: 14 * GIB + 1, availableBytes: 16 * GIB, fits: false });
  });

  test('a missing or nonsensical free reading falls back to the machine total', () => {
    expect(polyRamResident(10 * GIB, { ramBytes: 32 * GIB, ramAvailableBytes: 0 }).availableBytes).toBe(32 * GIB);
    expect(polyRamResident(10 * GIB, { ramBytes: 32 * GIB }).availableBytes).toBe(32 * GIB);
  });

  test('an empty resident set always fits', () => {
    expect(polyRamResident(0, { ramBytes: 32 * GIB, ramAvailableBytes: 4 * GIB }).fits).toBe(true);
  });
});

describe('the plugin declaration and estimate hook', () => {
  let root = '';
  let modelPath = '';
  let projectorPath = '';

  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-memory-'));
    modelPath = path.join(root, 'Ornith-1.5-35B-A3B-APEX-MTP-I-Quality.gguf');
    projectorPath = path.join(root, 'mmproj.gguf');
    fs.writeFileSync(modelPath, '');
    setPolyHost({
      ocrHome: () => root,
      defaultCtx: () => 32768,
      modelsDir: () => root,
      engineInstallRoot: () => path.join(root, 'engines'),
      readLocalModelSettings: () => ({}),
    } as unknown as EngineHostSdk);
  });

  afterAll(() => {
    resetPolyHost();
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('describe declares the resident expert set for the current machine', () => {
    const where = {
      modelPath,
      meta: { ok: true, arch: 'qwen35moe' } as never,
      profile: {},
      vramMb: 8192,
      ramBytes: 32 * GIB,
      ramAvailableBytes: 16 * GIB,
    };
    const declaration = POLY_PROFILE.describe({}, 32768, false, where);
    const need = Math.round((21.6 - 3.6 * GB_PER_GIB) * GB);
    expect(declaration.ramResident).toEqual({ bytes: need, availableBytes: 16 * GIB, fits: false });
    const chip = declaration.features.find((feature) => feature.label.startsWith('RAM '));
    expect(chip).toEqual({ label: `RAM ${(need / GIB).toFixed(1)} GiB`, on: false });
  });

  test('a resolved projector runs the encoder on the CPU below the vendor threshold', async () => {
    const estimate = POLY_RUNTIME.estimateResources!({
      modelPath,
      meta: null,
      profile: {},
      ctx: 32768,
      vramMb: 8192,
    });
    const plain = await estimate;
    expect(plain?.vramBytes).toBe(8 * GIB);
    expect(plain?.detail).toHaveProperty('en-US');
    expect(plain?.detail).toHaveProperty('zh-CN');
    fs.writeFileSync(projectorPath, '');
    try {
      const declaration = POLY_PROFILE.describe({}, 32768, false, {
        modelPath,
        meta: null,
        profile: {},
        vramMb: 8192,
      });
      expect(declaration.resolved?.mmproj).toBe(projectorPath);
      expect(declaration.features.find((feature) => feature.label === 'vision CPU')?.on).toBe(true);
      // 8 GiB is below the 15.5 GiB poly/qwen4 GPU-encoder threshold: the
      // projector adds no VRAM cost, so the expert split is unchanged.
      expect(declaration.ramResident?.bytes).toBe(Math.round((21.6 - 3.6 * GB_PER_GIB) * GB));
      const vision = await POLY_RUNTIME.estimateResources!({
        modelPath,
        meta: null,
        profile: {},
        ctx: 32768,
        vramMb: 8192,
      });
      expect(vision?.vramBytes).toBe(8 * GIB);
      expect(vision?.vramBytes).toBe(plain?.vramBytes);
    } finally {
      fs.rmSync(projectorPath, { force: true });
    }
  });

  test('a card past the vendor threshold keeps the encoder on the GPU and charges its VRAM', async () => {
    fs.writeFileSync(projectorPath, '');
    try {
      const where = {
        modelPath,
        meta: null,
        profile: {},
        vramMb: 16384,
      };
      const declaration = POLY_PROFILE.describe({}, 32768, false, where);
      expect(declaration.resolved?.mmproj).toBe(projectorPath);
      // 16 GiB >= 15.5 GiB: Ornith's 1.6 GiB GPU encoder takes room from experts.
      const heldGb = (16 - 1.6 - 4.4) * GB_PER_GIB;
      expect(declaration.ramResident?.bytes).toBe(Math.round((21.6 - heldGb) * GB));
      const estimate = await POLY_RUNTIME.estimateResources!({
        modelPath,
        meta: null,
        profile: {},
        ctx: 32768,
        vramMb: 16384,
      });
      expect(estimate?.vramBytes).toBe(16 * GIB);
    } finally {
      fs.rmSync(projectorPath, { force: true });
    }
  });

  test('no VRAM reading or non-catalog model stays honestly unknown', async () => {
    expect(await POLY_RUNTIME.estimateResources!({ modelPath, meta: null, profile: {}, ctx: 32768 })).toBeNull();
    expect(await POLY_RUNTIME.estimateResources!({
      modelPath: path.join(root, 'some-other-model.gguf'),
      meta: null,
      profile: {},
      ctx: 32768,
      vramMb: 8192,
    })).toBeNull();
  });

  test('a projector companion recorded outside the model folder resolves without a sibling scan', () => {
    const modelDir = fs.mkdtempSync(path.join(root, 'companion-model-'));
    const localModel = path.join(modelDir, 'Qwen3.8-Flash-Next-UD-Q4_K_XL.gguf');
    const projDir = path.join(root, 'base', 'projector-pack');
    const companion = path.join(projDir, 'mmproj-BF16.gguf');
    fs.writeFileSync(localModel, '');
    fs.mkdirSync(projDir, { recursive: true });
    fs.writeFileSync(companion, '');
    try {
      const where = {
        modelPath: localModel,
        meta: null,
        profile: {},
        vramMb: 8192,
        projectorMatch: {
          candidates: {
            'poly-strata-engine': [{ filePath: companion, available: true }],
          },
        },
      };
      const declaration = POLY_PROFILE.describe({}, 32768, false, where);
      expect(declaration.resolved?.mmproj).toBe(companion);
      expect(declaration.features.find((feature) => feature.label === 'vision CPU')?.on).toBe(true);
      // The vision switch still wins over a recorded companion.
      expect(POLY_PROFILE.describe({ mmproj: 'off' }, 32768, false, where).resolved?.mmproj).toBeUndefined();
    } finally {
      fs.rmSync(modelDir, { recursive: true, force: true });
      fs.rmSync(path.join(root, 'base'), { recursive: true, force: true });
    }
  });

  test('a served GGUF outside the catalog measures its expert arena and borrows the nearest catalog size', async () => {
    const dir = fs.mkdtempSync(path.join(root, 'ornith-local-'));
    const localModel = path.join(dir, 'Ornith-1.5-35B-Q4_K_M.gguf');
    writePolyGguf(localModel, {
      metadata: [
        { key: 'general.architecture', type: 'string', value: 'qwen35moe' },
        { key: 'general.name', type: 'string', value: 'Ornith-1.5-35B' },
        { key: 'qwen35moe.block_count', type: 'u32', value: 41 },
        { key: 'qwen35moe.embedding_length', type: 'u32', value: 2048 },
        { key: 'qwen35moe.expert_count', type: 'u32', value: 256 },
      ],
      tensors: [
        { name: 'blk.0.ffn_gate_exps.weight', dims: [5_000_000_000], type: 0 }, // F32: 20 GB expert arena
        { name: 'token_embd.weight', dims: [1000], type: 0 }, // F32: dense, not arena
      ],
    });
    // 20 GB lands nearest Tiel's UD-Q4_K_XL (arena 20, beside 4.8, rows 26624).
    const heldGb = (8 - 4.8) * GB_PER_GIB;
    const need = Math.round((20 - heldGb) * GB);
    const estimate = await POLY_RUNTIME.estimateResources!({
      modelPath: localModel,
      meta: null,
      profile: {},
      ctx: 32768,
      vramMb: 8192,
    });
    expect(estimate?.vramBytes).toBe(8 * GIB);
    expect(estimate?.detail).toHaveProperty('zh-CN');

    const where = {
      modelPath: localModel,
      meta: null,
      profile: {},
      vramMb: 8192,
      ramBytes: 32 * GIB,
      ramAvailableBytes: 16 * GIB,
    };
    const declaration = POLY_PROFILE.describe({}, 32768, false, where);
    expect(declaration.ramResident).toEqual({ bytes: need, availableBytes: 16 * GIB, fits: false });
    expect(declaration.features.find((feature) => feature.label.startsWith('RAM '))).toEqual({
      label: `RAM ${(need / GIB).toFixed(1)} GiB`,
      on: false,
    });

    // The header claimed 20 GB across the tensor directory; without the
    // matching architecture the file stays outside the engine's catalog world.
    const unknown = path.join(dir, 'unknown-arch.gguf');
    writePolyGguf(unknown, {
      metadata: [{ key: 'general.architecture', type: 'string', value: 'not-a-poly-arch' }],
      tensors: [{ name: 'blk.0.ffn_gate_exps.weight', dims: [1024], type: 0 }],
    });
    expect(await POLY_RUNTIME.estimateResources!({
      modelPath: unknown,
      meta: null,
      profile: {},
      ctx: 32768,
      vramMb: 8192,
    })).toBeNull();
    expect(POLY_PROFILE.describe({}, 32768, false, { ...where, modelPath: unknown }).ramResident).toBeUndefined();
  });

  test('a served split GGUF sums every shard and applies the borrowed family vision budget', async () => {
    const dir = fs.mkdtempSync(path.join(root, 'swift-local-'));
    const shard1 = path.join(dir, 'Swift-Qwen3.8-Flash-Next-GSQ-RCO-abliterated-IQ2_XS-00001-of-00002.gguf');
    const shard2 = path.join(dir, 'Swift-Qwen3.8-Flash-Next-GSQ-RCO-abliterated-IQ2_XS-00002-of-00002.gguf');
    writePolyGguf(shard1, {
      metadata: [
        { key: 'general.architecture', type: 'string', value: 'qwen4exp' },
        { key: 'general.name', type: 'string', value: 'Swift Flash Next' },
        { key: 'qwen4exp.block_count', type: 'u32', value: 48 },
        { key: 'qwen4exp.embedding_length', type: 'u32', value: 2560 },
        { key: 'qwen4exp.expert_count', type: 'u32', value: 512 },
        { key: 'split.count', type: 'u32', value: 2 },
        { key: 'split.no', type: 'u32', value: 0 },
      ],
      tensors: [
        { name: 'blk.0.ffn_gate_exps.weight', dims: [2_339_635_200], type: 0 }, // 9,358,540,800 B expert
        { name: 'token_embd.weight', dims: [1000], type: 0 },
      ],
    });
    writePolyGguf(shard2, {
      metadata: [
        { key: 'split.count', type: 'u32', value: 2 },
        { key: 'split.no', type: 'u32', value: 1 },
      ],
      tensors: [
        { name: 'blk.24.ffn_down_exps.weight', dims: [6_524_108_800], type: 0 }, // 26,096,435,200 B expert
      ],
    });
    // Total expert bytes 35,454,976,000 => arena 35.454976 GB. The qwen4exp
    // table pins the Flash-Next defaults: beside 12 GiB (GLM_VRAM_BESIDE_GB),
    // 28160 row bytes and a 1.4 GiB GPU encoder. An 8 GiB card is below the
    // Flash-Next 23.5 GiB encoder threshold, so the projector runs on the CPU
    // and adds no VRAM cost; the fixed 12 GiB beside already exceeds the card,
    // leaving every expert in RAM.
    const arenaGb = 35_454_976_000 / 1e9;
    const besideGb = 12;
    const need = Math.round(arenaGb * GB);
    const estimate = await POLY_RUNTIME.estimateResources!({
      modelPath: shard1,
      meta: null,
      profile: {},
      ctx: 32768,
      vramMb: 8192,
    });
    expect(estimate?.vramBytes).toBe(Math.round(besideGb * GIB));

    const projector = path.join(dir, 'mmproj.gguf');
    fs.writeFileSync(projector, '');
    const declaration = POLY_PROFILE.describe({}, 32768, false, {
      modelPath: shard1,
      meta: null,
      profile: {},
      vramMb: 8192,
      ramBytes: 64 * GIB,
      ramAvailableBytes: 32 * GIB,
    });
    expect(declaration.resolved?.mmproj).toBe(projector);
    expect(declaration.ramResident).toEqual({ bytes: need, availableBytes: 32 * GIB, fits: false });
    expect(declaration.features.find((feature) => feature.label === 'vision CPU')?.on).toBe(true);
    expect(declaration.ramResident).toEqual({ bytes: need, availableBytes: 32 * GIB, fits: false });
    const visionEstimate = await POLY_RUNTIME.estimateResources!({
      modelPath: shard1,
      meta: null,
      profile: {},
      ctx: 32768,
      vramMb: 8192,
    });
    expect(visionEstimate?.vramBytes).toBe(Math.round(besideGb * GIB));

    // Past the 23.5 GiB Flash-Next threshold the 1.4 GiB encoder is on the GPU
    // and takes room from the expert cache.
    const bigVramMb = 24 * 1024;
    const bigWhere = {
      modelPath: shard1,
      meta: null,
      profile: {},
      vramMb: bigVramMb,
      ramBytes: 64 * GIB,
      ramAvailableBytes: 64 * GIB,
    };
    const big = POLY_PROFILE.describe({}, 32768, false, bigWhere);
    const bigHeldGb = (24 - 1.4 - besideGb) * GB_PER_GIB;
    expect(big.ramResident?.bytes).toBe(Math.round((arenaGb - bigHeldGb) * GB));
    const bigEstimate = await POLY_RUNTIME.estimateResources!({
      modelPath: shard1,
      meta: null,
      profile: {},
      ctx: 32768,
      vramMb: bigVramMb,
    });
    expect(bigEstimate?.vramBytes).toBe(Math.round((besideGb + 1.4) * GIB + bigHeldGb * GB));
  });
});
