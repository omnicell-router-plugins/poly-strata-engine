/**
 * The ctx resolver is the one number every launch writes as `--max-context`.
 * Two rules: an explicit pick is what the operator asked for, and `auto` (0)
 * is the vendor's default answer (32K — the poly setup menu's default choice),
 * never larger than the model's trained window.
 */
import { afterEach, describe, expect, test } from 'bun:test';
import type { EngineHostSdk } from '../../../backend/src/local/engine-runtime.js';
import { resetPolyHost, setPolyHost } from '../src/host.js';
import { POLY_RUNTIME } from '../src/runtime.js';

const host = { defaultCtx: () => 32768 } as unknown as EngineHostSdk;

function ctx(requested: number, maxCtx?: number): number {
  setPolyHost(host);
  try {
    return POLY_RUNTIME.resolveCtx!({
      requested,
      profile: {},
      meta: maxCtx === undefined ? null : ({ ok: true, maxCtx } as never),
    });
  } finally {
    resetPolyHost();
  }
}

afterEach(() => resetPolyHost());

describe('resolveCtx', () => {
  test('auto takes the vendor default, an explicit pick is honored', () => {
    expect(ctx(0)).toBe(32768);
    expect(ctx(131072)).toBe(131072);
    expect(ctx(8192)).toBe(8192);
  });

  test('a model trained for fewer tokens caps both auto and the pick', () => {
    expect(ctx(0, 16384)).toBe(16384);
    expect(ctx(131072, 16384)).toBe(16384);
    expect(ctx(8192, 16384)).toBe(8192);
  });

  test('a nonsensical request falls back to auto instead of becoming the launch', () => {
    expect(ctx(Number.NaN)).toBe(32768);
    expect(ctx(64)).toBe(32768);
  });
});
