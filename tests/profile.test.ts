/**
 * The conversation-cache profile value: 'auto' is a first-class choice (the
 * vendor's a saved "y"), 0 is a saved "n" and must survive normalization, and
 * an unset field stays unset (the launch resolves setup's default answer).
 */
import { describe, expect, test } from 'bun:test';
import { asProfile, POLY_PROFILE } from '../src/profile.js';
import { POLY_RUNTIME } from '../src/runtime.js';

function normalize(raw: unknown) {
  return POLY_PROFILE.normalize(raw);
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

  test('a blank projector still drops to unset (auto-discovery)', () => {
    expect(asProfile({ mmproj: '' }).mmproj).toBeUndefined();
  });
});
