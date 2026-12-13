/**
 * The projector resolver must obey the console's vision switch: an explicit
 * `off` is a decision, not a missing value — it resolves to NO projector even
 * when a sibling `mmproj*.gguf` would otherwise auto-discover.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isSelfProjector, resolveProjector } from '../src/vision.js';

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
