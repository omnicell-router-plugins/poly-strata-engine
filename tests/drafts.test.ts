/**
 * The drafter facts the run page renders (llama.cpp's candidate-driven
 * select, now this engine's too): the model's own draft layer from its GGUF
 * header, the vendor setup's sidecars beside the weights, and the one
 * hand-picked file the operator may store. Every row must be provable on
 * disk, and a shared folder's sidecar of ANOTHER family must never appear.
 */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EngineHostSdk } from '../../../backend/src/local/engine-runtime.js';
import { resetPolyHost, setPolyHost } from '../src/host.js';
import { runConfigFor } from '../src/launch.js';
import type { PolyPackPaths } from '../src/paths.js';
import { POLY_RUNTIME } from '../src/runtime.js';

let root = '';
let modelDir = '';
let model = '';

function withModelsDir<T>(fn: () => T): T {
  setPolyHost({ modelsDir: () => root } as unknown as EngineHostSdk);
  try {
    return fn();
  } finally {
    resetPolyHost();
  }
}

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'poly-drafts-'));
  modelDir = path.join(root, 'Inkling-2-Mini');
  fs.mkdirSync(modelDir, { recursive: true });
  model = path.join(modelDir, 'Inkling-2-Mini-Q4_K_M.gguf');
  fs.writeFileSync(model, '');
});

afterEach(() => resetPolyHost());

describe('the drafter rows', () => {
  test('the model\'s own draft layer is a builtin row Auto may pick', () => {
    const rows = withModelsDir(() => POLY_RUNTIME.draftChoices!({
      filePath: model,
      meta: { ok: true, hasNextn: true } as never,
    }));
    expect(rows).toEqual([{ value: 'mtp', source: 'builtin', label: 'MTP' }]);
  });

  test('a model without a draft layer offers no builtin row', () => {
    expect(withModelsDir(() => POLY_RUNTIME.draftChoices!({ filePath: model, meta: { ok: true } as never }))).toEqual([]);
    expect(withModelsDir(() => POLY_RUNTIME.draftChoices!({ filePath: model, meta: null }))).toEqual([]);
  });

  test('the vendor setup\'s sidecars beside the weights become artifact rows', () => {
    const sidecar = path.join(modelDir, 'mtp-inkling-2-mini-Q8_0.gguf');
    const pack = path.join(modelDir, 'Inkling-2-Mini-DFlash2-mix.safetensors');
    fs.writeFileSync(sidecar, '');
    fs.writeFileSync(pack, '');
    try {
      const rows = withModelsDir(() => POLY_RUNTIME.draftChoices!({ filePath: model, meta: null })) as Array<Record<string, unknown>>;
      expect(rows.sort((a, b) => String(a.filePath).localeCompare(String(b.filePath)))).toEqual([
        { value: 'dflash2', filePath: pack, source: 'artifact', label: 'DFlash2' },
        { value: 'mtp', filePath: sidecar, source: 'artifact', label: 'MTP' },
      ]);
    } finally {
      fs.rmSync(sidecar, { force: true });
      fs.rmSync(pack, { force: true });
    }
  });

  test('a sidecar for ANOTHER model family is never offered', () => {
    // A shared models root holds everyone's drafters; pairing the wrong one
    // drafts with the wrong tokenizer.
    const wrongFamily = path.join(root, 'mtp-gemma-4-26B-A4B-it-Q8_0.gguf');
    const wrongSize = path.join(modelDir, 'mtp-inkling-2-large-Q8_0.gguf');
    fs.writeFileSync(wrongFamily, '');
    fs.writeFileSync(wrongSize, '');
    try {
      expect(withModelsDir(() => POLY_RUNTIME.draftChoices!({ filePath: model, meta: null }))).toEqual([]);
    } finally {
      fs.rmSync(wrongFamily, { force: true });
      fs.rmSync(wrongSize, { force: true });
    }
  });

  test('a sidecar in the parent folder (a repo-style install) is found too', () => {
    const sidecar = path.join(root, 'mtp-inkling-2-mini-Q8_0.gguf');
    fs.writeFileSync(sidecar, '');
    try {
      const rows = withModelsDir(() => POLY_RUNTIME.draftChoices!({ filePath: model, meta: null })) as Array<Record<string, unknown>>;
      expect(rows.map((row) => row.filePath)).toEqual([sidecar]);
    } finally {
      fs.rmSync(sidecar, { force: true });
    }
  });
});

describe('the hand-picked drafter file', () => {
  test('a sidecar GGUF stores the path and returns the mode to Auto', () => {
    const file = path.join(root, 'my-drafter.gguf');
    fs.writeFileSync(file, '');
    const verdict = POLY_RUNTIME.inspectDraftFile!({ filePath: file, modelPath: model, meta: null });
    // `drafting: null` clears a stored `off`, which would refuse the file.
    expect(verdict).toEqual({ ok: true, patch: { drafting: null, draftModel: path.resolve(file) }, label: 'MTP' });
  });

  test('a DFlash2 pack is labelled as one', () => {
    const file = path.join(root, 'Inkling-2-Mini-DFlash2-mix.safetensors');
    fs.writeFileSync(file, '');
    const verdict = POLY_RUNTIME.inspectDraftFile!({ filePath: file, modelPath: model, meta: null });
    expect(verdict).toMatchObject({ ok: true, label: 'DFlash2' });
  });

  test('a missing path, a folder and a foreign file are refused by name', () => {
    expect(POLY_RUNTIME.inspectDraftFile!({ filePath: path.join(root, 'nope.gguf'), modelPath: model, meta: null }))
      .toMatchObject({ ok: false, code: 'drafter-missing' });
    expect(POLY_RUNTIME.inspectDraftFile!({ filePath: root, modelPath: model, meta: null }))
      .toMatchObject({ ok: false, code: 'drafter-not-a-file' });
    const notes = path.join(root, 'notes.txt');
    fs.writeFileSync(notes, '');
    expect(POLY_RUNTIME.inspectDraftFile!({ filePath: notes, modelPath: model, meta: null }))
      .toMatchObject({ ok: false, code: 'drafter-unsupported' });
  });
});

describe('the saved drafting mode reaches the vendor config', () => {
  const pack = {
    packDir: path.join(os.tmpdir(), 'poly-pack'),
    tokenizerDir: path.join(os.tmpdir(), 'poly-pack', 'tokenizer'),
    profilePath: path.join(os.tmpdir(), 'poly-pack', 'profile.txt'),
  } as unknown as PolyPackPaths;

  function config(profile: { drafting: 'auto' | 'mtp' | 'dflash2' | 'off'; draftModel?: string }) {
    return runConfigFor({
      binary: 'strata-poly.exe',
      modelPath: model,
      profile,
      ctx: 32768,
      port: 51234,
      target: 'cuda',
      workspace: 'ws',
      dataRoot: os.tmpdir(),
      pack,
      projector: null,
      headroom: false,
      extraArgs: [],
    }).config;
  }

  test('auto leaves the key to the vendor\'s own resolution', () => {
    expect(config({ drafting: 'auto' }).drafting).toBeUndefined();
    expect(config({ drafting: 'auto' }).mtp).toBeUndefined();
  });

  test('an explicit mode is written verbatim', () => {
    expect(config({ drafting: 'mtp' }).drafting).toBe('mtp');
    expect(config({ drafting: 'dflash2' }).drafting).toBe('dflash2');
    expect(config({ drafting: 'dflash2', draftModel: 'D:/packs/draft.safetensors' }).drafting).toBe('dflash2');
  });

  test('off is the vendor\'s `mtp: false` equivalence', () => {
    const off = config({ drafting: 'off' });
    expect(off.mtp).toBe(false);
    expect(off.drafting).toBeUndefined();
  });

  test('a safetensors sidecar under Auto still names DFlash2', () => {
    expect(config({ drafting: 'auto', draftModel: 'D:/packs/draft.safetensors' }).drafting).toBe('dflash2');
  });
});
