/**
 * The conversation-cache profile value: 'auto' is a first-class choice (the
 * vendor's a saved "y"), 0 is a saved "n" and must survive normalization, and
 * an unset field stays unset (the launch resolves setup's default answer).
 */
import { afterEach, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resetCapabilitiesCache } from '../src/capabilities.js';
import { POLY_CATALOG } from '../src/catalog.js';
import { resetMachineProbeCache } from '../src/machine.js';
import { asProfile, POLY_PROFILE } from '../src/profile.js';
import { POLY_RUNTIME } from '../src/runtime.js';
import { writePolyGguf } from './gguf-fixture.js';

afterEach(() => {
  resetCapabilitiesCache();
  resetMachineProbeCache();
});

function normalize(raw: unknown) {
  return POLY_PROFILE.normalize(raw);
}

function catalogModelPath(familyId: string): string {
  const file = POLY_CATALOG.families.find((family) => family.id === familyId)?.models[0]?.files[0]?.path;
  if (!file) throw new Error(`catalog family '${familyId}' has no model file`);
  return file;
}

describe('conversationCacheMib normalization', () => {
  test('unset stays unset', () => {
    const result = normalize({});
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.profile.conversationCacheMib).toBeUndefined();
    expect(asProfile(null).conversationCacheMib).toBeUndefined();
  });

  test("'auto' is accepted", () => {
    const result = normalize({ conversationCacheMib: 'auto' });
    expect(result.ok && result.profile.conversationCacheMib).toBe('auto');
    expect(asProfile({ conversationCacheMib: 'AUTO' }).conversationCacheMib).toBe('auto');
  });

  test('0 (off) survives normalization', () => {
    const result = normalize({ conversationCacheMib: 0 });
    expect(result.ok && result.profile.conversationCacheMib).toBe(0);
  });

  test('numbers and numeric strings are budgets', () => {
    const numeric = normalize({ conversationCacheMib: 4096 });
    expect(numeric.ok && numeric.profile.conversationCacheMib).toBe(4096);
    const text = normalize({ conversationCacheMib: '2048' });
    expect(text.ok && text.profile.conversationCacheMib).toBe(2048);
  });

  test('anything else is refused by name', () => {
    for (const bad of [-1, 65537, 'lots']) {
      const result = normalize({ conversationCacheMib: bad });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.code).toBe('conversationCacheMib');
    }
  });
});

describe('the advanced tuning knobs', () => {
  test('threads and the VRAM reserve take integers, 0 reserve included', () => {
    const result = normalize({ threads: 15, vramReserveMib: 0 });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.threads).toBe(15);
      expect(result.profile.vramReserveMib).toBe(0);
    }
  });

  test('their bounds are enforced', () => {
    for (const raw of [{ threads: 0 }, { threads: 129 }, { vramReserveMib: -1 }, { vramReserveMib: 65537 }]) {
      expect(normalize(raw).ok).toBe(false);
    }
  });

  test('promptBatch and kvStreaming are booleans and only true persists', () => {
    const on = normalize({ promptBatch: true, kvStreaming: true });
    expect(on.ok).toBe(true);
    if (on.ok) expect([on.profile.promptBatch, on.profile.kvStreaming]).toEqual([true, true]);
    const off = normalize({ promptBatch: false, kvStreaming: false });
    expect(off.ok).toBe(true);
    if (off.ok) {
      expect(off.profile.promptBatch).toBeUndefined();
      expect(off.profile.kvStreaming).toBeUndefined();
    }
    expect(normalize({ promptBatch: 'yes' }).ok).toBe(false);
  });
});

describe('KV cache normalization and fields', () => {
  test("'auto' is unset, fp4 normalizes to nvfp4, and malformed types are refused", () => {
    const auto = normalize({ kv: 'auto' });
    expect(auto.ok).toBe(true);
    if (auto.ok) expect(auto.profile.kv).toBeUndefined();
    expect(normalize({ kv: 'AUTO' }).ok).toBe(true);
    expect(normalize({ kv: 'q4_0' }).ok).toBe(true);
    const fp4 = normalize({ kv: 'fp4' });
    expect(fp4.ok && fp4.profile.kv).toBe('nvfp4');
    expect(normalize({ kv: 'q5_1' }).ok).toBe(true);
    expect(normalize({ kv: 'not-a-type' }).ok).toBe(false);
  });

  test('qwen4exp offers generic KV formats for unknown models and Qwen4-only NVFP4 for catalog Qwen4 models', () => {
    for (const modelPath of [
      'D:/models/Swift-Qwen3.8-Flash-Next-GSQ-RCO-abliterated-IQ2_XS-00001-of-00002.gguf',
      'D:/models/Custom-Community-Abliterated.gguf',
      'D:/models/Qwen4-35B-A3B-UD-Q4_K_XL.gguf',
    ]) {
      const groups = POLY_PROFILE.fieldsFor?.({
        modelPath,
        meta: { ok: true, arch: 'qwen4exp', name: 'Arbitrary Model' },
        profile: {},
      }) ?? [];
      const field = groups.flatMap((group) => group.fields).find((entry) => entry.key === 'kv');
      expect(field?.kind).toBe('select');
      expect(field?.defaultValue).toBe('fp16');
      expect(field?.options?.map((option) => option.value)).toEqual(['fp16', 'q8_0', 'q4_0']);
      expect(field?.options?.[0].labelKey).toHaveProperty('en-US');
      expect(field?.hint).toHaveProperty('en-US');
    }

    const qwen4 = POLY_PROFILE.fieldsFor?.({
      modelPath: catalogModelPath('qwen4'),
      meta: { ok: true, arch: 'qwen4exp' },
      profile: {},
    }) ?? [];
    expect(qwen4.flatMap((group) => group.fields).find((entry) => entry.key === 'kv')?.options?.map((option) => option.value))
      .toEqual(['fp16', 'q8_0', 'q4_0', 'nvfp4']);
  });

  test('architecture and target filter KV choices cleanly across models', () => {
    const gemma = POLY_PROFILE.fieldsFor?.({
      modelPath: 'D:/models/some-gemma.gguf',
      meta: { ok: true, arch: 'gemma4' },
      profile: {},
    }) ?? [];
    expect(gemma.flatMap((g) => g.fields).find((f) => f.key === 'kv')?.options?.map((o) => o.value))
      .toEqual(['fp16', 'int8', 'int8k']);

    const qwen35 = POLY_PROFILE.fieldsFor?.({
      modelPath: 'D:/models/unnamed-35b.gguf',
      meta: { ok: true, arch: 'qwen35moe' },
      profile: {},
    }) ?? [];
    expect(qwen35.flatMap((g) => g.fields).find((f) => f.key === 'kv')).toBeUndefined();
    expect(qwen35.flatMap((g) => g.fields).find((f) => f.key === 'kvStreaming')).toBeUndefined();

    const ornith = POLY_PROFILE.fieldsFor?.({
      modelPath: catalogModelPath('ornith'),
      meta: { ok: true, arch: 'qwen35moe' },
      profile: {},
    }) ?? [];
    const ornithKv = ornith.flatMap((group) => group.fields).find((field) => field.key === 'kv');
    expect(ornithKv?.options?.map((option) => option.value)).toEqual(['fp16', 'q8_0']);
    expect(ornith.flatMap((group) => group.fields).find((field) => field.key === 'kvStreaming')).toBeDefined();

    const groot = POLY_PROFILE.fieldsFor?.({
      modelPath: catalogModelPath('groot'),
      meta: { ok: true, arch: 'qwen35moe' },
      profile: {},
    }) ?? [];
    expect(groot.flatMap((group) => group.fields).find((field) => field.key === 'kv')).toBeUndefined();
    expect(groot.flatMap((group) => group.fields).find((field) => field.key === 'kvStreaming')).toBeUndefined();

    // Inkling2 on Metal excludes q8_0 and fp8, leaving no extra KV selector beyond fp16.
    const inklingMetal = POLY_PROFILE.fieldsFor?.({
      modelPath: 'D:/models/inkling.gguf',
      meta: { ok: true, arch: 'inkling2' },
      target: 'metal',
      profile: {},
    }) ?? [];
    expect(inklingMetal.flatMap((g) => g.fields).find((f) => f.key === 'kv')).toBeUndefined();

    // On HIP, qwen4exp excludes CUDA-only nvfp4 while keeping q8_0 and q4_0.
    const qwenHip = POLY_PROFILE.fieldsFor?.({
      modelPath: 'D:/models/custom.gguf',
      meta: { ok: true, arch: 'qwen4exp' },
      target: 'hip-rdna3',
      profile: {},
    }) ?? [];
    expect(qwenHip.flatMap((g) => g.fields).find((f) => f.key === 'kv')?.options?.map((o) => o.value))
      .toEqual(['fp16', 'q8_0', 'q4_0']);
  });
});

describe('the run page owns the drafter and the projector', () => {
  test('the drafting mode is a run-page select whose Auto is the empty choice', () => {
    const groups = POLY_PROFILE.groups ?? [];
    const field = groups.flatMap((group) => group.fields).find((entry) => entry.key === 'drafting');
    expect(field?.runPageOwned).toBe(true);
    expect(field?.kind).toBe('select');
    // The empty choice renders from the placeholder (the vendor's Auto).
    expect(field?.placeholderKey).toHaveProperty('en-US');
    // Auto is the placeholder; Off is always there. The explicit MTP/DFlash2
    // rows arrive from the `draftChoices` scan, not a static table, so the
    // select only ever offers what this machine can run (llama.cpp's rule).
    expect(field?.options?.map((option) => option.value)).toEqual(['off']);
    // `--draft-model` takes an operator-picked file, so the console appends
    // its "custom…" row and a paired-file row.
    expect(field?.draftFile).toBe(true);
    const file = groups.flatMap((group) => group.fields).find((entry) => entry.key === 'draftModel');
    // The drawer must not paint a second copy of the drafter pick.
    expect(file?.runPageOwned).toBe(true);
  });

  test('the engine declares the run-page drafter axis', () => {
    expect(POLY_RUNTIME.accepts?.spec).toBe(true);
    expect(POLY_RUNTIME.acceptsFor?.({ modelPath: '', meta: undefined }).spec).toBe(true);
    // The scan and the custom-file check live on the runtime the console
    // reads, so a poly model gets the same rows llama.cpp's select has.
    expect(typeof POLY_RUNTIME.draftChoices).toBe('function');
    expect(typeof POLY_RUNTIME.inspectDraftFile).toBe('function');
  });

  test('the vendor drafting modes survive normalization', () => {
    for (const mode of ['mtp', 'dflash2', 'off'] as const) {
      const result = normalize({ drafting: mode });
      expect(result.ok && result.profile.drafting).toBe(mode);
    }
    expect(normalize({ drafting: 'auto' }).ok).toBe(true);
    expect(normalize({ drafting: 'sometimes' }).ok).toBe(false);
  });

  test('the projector path is a run-page field on EVERY model, vision facts or not', () => {
    // llama.cpp's run page always shows 图片识别 + the projector combobox; a
    // poly gate on the family/catalog hid the whole section on text-only
    // rows. The field is declared unconditionally now.
    for (const profile of [{}, { mmproj: 'D:/m/mmproj-F16.gguf' }]) {
      const groups = POLY_PROFILE.fieldsFor?.({ modelPath: '', profile }) ?? [];
      const field = groups.flatMap((group) => group.fields).find((entry) => entry.key === 'mmproj');
      expect(field?.runPageOwned).toBe(true);
    }
    // Same declaration as llama: the control is accepted for any model.
    expect(POLY_RUNTIME.accepts?.vision).toBe(true);
    expect(POLY_RUNTIME.acceptsFor?.({ modelPath: '', meta: undefined }).vision).toBe(true);
  });

  test('a pinned-off projector stays off: the sentinel is kept and never stat-checked', () => {
    const result = normalize({ mmproj: 'off' });
    expect(result.ok && result.profile.mmproj).toBe('off');
    expect(asProfile({ mmproj: 'None' }).mmproj).toBe('off');
    expect(POLY_PROFILE.paths?.({ mmproj: 'off' })).toEqual([]);
    expect(POLY_PROFILE.paths?.({ mmproj: 'D:/m/mmproj-F16.gguf' })).toEqual(['D:/m/mmproj-F16.gguf']);
  });

  test('the image-encoder device is selectable, with Auto first', () => {
    const groups = POLY_PROFILE.fieldsFor?.({ modelPath: '', profile: {} }) ?? [];
    const field = groups.flatMap((group) => group.fields).find((entry) => entry.key === 'visionDevice');
    expect(field?.kind).toBe('select');
    expect(field?.defaultValue).toBe('auto');
    expect(field?.options?.map((option) => option.value)).toEqual(['auto', 'gpu', 'cpu']);
    expect(field?.hint).toHaveProperty('en-US');
  });

  test('the image-encoder device normalization: Auto is unset and unknown values are refused', () => {
    expect(normalize({}).ok).toBe(true);
    const auto = normalize({ visionDevice: 'AUTO' });
    expect(auto.ok).toBe(true);
    if (auto.ok) expect(auto.profile.visionDevice).toBeUndefined();
    const cpu = normalize({ visionDevice: ' cpu ' });
    expect(cpu.ok && cpu.profile.visionDevice).toBe('cpu');
    const gpu = normalize({ visionDevice: 'GPU' });
    expect(gpu.ok && gpu.profile.visionDevice).toBe('gpu');
    expect(normalize({ visionDevice: 'npu' }).ok).toBe(false);
  });

  test('a blank projector still drops to unset (auto-discovery)', () => {
    expect(asProfile({ mmproj: '' }).mmproj).toBeUndefined();
  });

  test('pleMode normalization, visibility, and describe output across architectures', () => {
    expect(normalize({}).ok).toBe(true);
    const auto = normalize({ pleMode: 'AUTO' });
    expect(auto.ok).toBe(true);
    if (auto.ok) expect(auto.profile.pleMode).toBeUndefined();
    const direct = normalize({ pleMode: ' direct ' });
    expect(direct.ok && direct.profile.pleMode).toBe('direct');
    const mmap = normalize({ pleMode: 'MMAP' });
    expect(mmap.ok && mmap.profile.pleMode).toBe('mmap');
    const invalid = normalize({ pleMode: 'nvme' });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.code).toBe('pleMode');

    // Shown on PLE-capable architecture (`qwen4exp`), hidden on non-PLE architectures.
    const qwen4Fields = POLY_PROFILE.fieldsFor?.({
      modelPath: 'D:/models/Swift-Qwen3.8.gguf',
      meta: { ok: true, arch: 'qwen4exp' },
      profile: {},
    }) ?? [];
    const pleField = qwen4Fields.flatMap((g) => g.fields).find((f) => f.key === 'pleMode');
    expect(pleField?.kind).toBe('select');
    expect(pleField?.defaultValue).toBe('auto');
    expect(pleField?.options?.map((o) => o.value)).toEqual(['auto', 'direct', 'mmap']);

    for (const nonPleArch of ['qwen35moe', 'gemma4']) {
      const fields = POLY_PROFILE.fieldsFor?.({
        modelPath: `D:/models/${nonPleArch}.gguf`,
        meta: { ok: true, arch: nonPleArch },
        profile: {},
      }) ?? [];
      expect(fields.flatMap((g) => g.fields).find((f) => f.key === 'pleMode')).toBeUndefined();
    }

    // Describe reflects explicit direct / mmap on argv, features, and resolved.
    const declDirect = POLY_PROFILE.describe(
      { pleMode: 'direct' },
      32768,
      false,
      { modelPath: 'D:/models/Swift.gguf', meta: { ok: true, arch: 'qwen4exp' } },
    );
    expect(declDirect.argv).toContain('--ple-direct');
    expect(declDirect.features.some((f) => f.label === 'PLE SSD')).toBe(true);
    expect(declDirect.resolved?.pleMode).toBe('direct');

    const declMmap = POLY_PROFILE.describe(
      { pleMode: 'mmap' },
      32768,
      false,
      { modelPath: 'D:/models/Swift.gguf', meta: { ok: true, arch: 'qwen4exp' } },
    );
    expect(declMmap.argv).toContain('--ple-mmap');
    expect(declMmap.features.some((f) => f.label === 'PLE RAM')).toBe(true);
    expect(declMmap.resolved?.pleMode).toBe('mmap');
    expect(declMmap.warnings).toBeUndefined();

    // Pinned direct PLE on HDD or network warns operator loudly; clean on SSD.
    const warnHdd = POLY_PROFILE.describe(
      { pleMode: 'direct' },
      32768,
      false,
      { modelPath: 'D:/models/Swift.gguf', meta: { ok: true, arch: 'qwen4exp' }, storage: { media: 'hdd', bus: 'sata', mount: 'D:' } },
    );
    expect(warnHdd.warnings?.[0]?.code).toBe('ple-direct-slow-storage');
    expect(warnHdd.warnings?.[0]?.severity).toBe('warning');

    const warnNet = POLY_PROFILE.describe(
      { pleMode: 'direct' },
      32768,
      false,
      { modelPath: 'Z:/models/Swift.gguf', meta: { ok: true, arch: 'qwen4exp' }, storage: { media: 'network', bus: 'network', mount: 'Z:' } },
    );
    expect(warnNet.warnings?.[0]?.code).toBe('ple-direct-slow-storage');
    expect(warnNet.warnings?.[0]?.severity).toBe('warning');

    const okSsd = POLY_PROFILE.describe(
      { pleMode: 'direct' },
      32768,
      false,
      { modelPath: 'C:/models/Swift.gguf', meta: { ok: true, arch: 'qwen4exp' }, storage: { media: 'ssd', bus: 'nvme', mount: 'C:' } },
    );
    expect(okSsd.warnings).toBeUndefined();

    // Auto on HDD with measured large PLE table and tight RAM keeps mmap + emits info advisory.
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-prof-ple-'));
    try {
      const ggufPath = path.join(tmpDir, 'Qwen4-Ple.gguf');
      writePolyGguf(ggufPath, {
        metadata: [
          { key: 'general.architecture', type: 'string', value: 'qwen4exp' },
          { key: 'qwen4exp.block_count', type: 'u32', value: 48 },
          { key: 'qwen4exp.expert_count', type: 'u32', value: 512 },
        ],
        tensors: [
          { name: 'per_layer_token_embd.weight', dims: [27_000_000_000], type: 8 },
          { name: 'blk.0.ffn_gate_exps.weight', dims: [8_000_000_000], type: 8 },
        ],
      });
      const autoHdd = POLY_PROFILE.describe(
        {},
        32768,
        false,
        {
          modelPath: ggufPath,
          meta: { ok: true, arch: 'qwen4exp', layers: 48, experts: 512 },
          ramBytes: 64 * (2 ** 30),
          ramAvailableBytes: 8 * (2 ** 30),
          storage: { media: 'hdd', bus: 'sata', mount: 'D:' },
        },
      );
      expect(autoHdd.argv).toContain('--ple-mmap');
      expect(autoHdd.resolved?.pleMode).toBe('mmap');
      expect(autoHdd.warnings?.[0]).toMatchObject({
        code: 'ple-auto-kept-mmap-slow-storage',
        severity: 'info',
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
