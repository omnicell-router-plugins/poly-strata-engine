/**
 * The engine archive must come from the SAME release the Python front-end is
 * pinned to (`FRONT_END_SOURCE_TAG`): the vendor ships the engine and its
 * `serve/server.py` together, and the run config is that server's contract.
 * A newer engine against the pinned front-end is the drift the pin exists to
 * stop; the newest release is only a fallback for a feed missing the tag.
 */
import { describe, expect, test } from 'bun:test';
import { POLY_ENGINE_DEF } from '../src/engine-def.js';
import { FRONT_END_SOURCE_TAG } from '../src/types.js';

function release(tag: string, names: string[], prerelease = false) {
  return {
    tag_name: tag,
    prerelease,
    assets: names.map((name) => ({ name, digest: `sha256:${'0'.repeat(64)}` })),
  };
}

function fakeFetch(releases: unknown[]): typeof fetch {
  return (async () => ({
    ok: true,
    status: 200,
    json: async () => releases,
  })) as unknown as typeof fetch;
}

/** Route-aware fake: the tag endpoint and the list answer different bodies,
 *  like the real GitHub API. */
function routedFetch(routes: { tags?: unknown; tagStatus?: number; list?: unknown; urls?: string[] }): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    routes.urls?.push(url);
    if (url.includes('/releases/tags/')) {
      const status = routes.tagStatus ?? 200;
      return { ok: status === 200, status, json: async () => routes.tags } as unknown as Response;
    }
    return { ok: true, status: 200, json: async () => routes.list } as unknown as Response;
  }) as unknown as typeof fetch;
}

const ENGINE_ASSET = 'strata-poly-windows-x64-0123456789abcdef.zip';

describe('resolveRelease', () => {
  test('prefers the release the front-end is pinned to', async () => {
    const newest = `v9.9.9`;
    const resolved = await POLY_ENGINE_DEF.resolveRelease(
      fakeFetch([release(newest, [ENGINE_ASSET]), release(FRONT_END_SOURCE_TAG, [ENGINE_ASSET])]),
    );
    expect(resolved.tag).toBe(FRONT_END_SOURCE_TAG);
  });

  test('the pin is fetched by tag, so it resolves after scrolling off the first page', async () => {
    const urls: string[] = [];
    const resolved = await POLY_ENGINE_DEF.resolveRelease(
      routedFetch({
        tags: release(FRONT_END_SOURCE_TAG, [ENGINE_ASSET]),
        list: [release('v9.9.9', [ENGINE_ASSET])],
        urls,
      }),
    );
    expect(resolved.tag).toBe(FRONT_END_SOURCE_TAG);
    expect(urls[0]).toContain(`/releases/tags/${FRONT_END_SOURCE_TAG}`);
  });

  test('a removed or renamed pin falls back to the newest engine-carrying release', async () => {
    const resolved = await POLY_ENGINE_DEF.resolveRelease(
      routedFetch({ tagStatus: 404, list: [release('v9.9.9', [ENGINE_ASSET])] }),
    );
    expect(resolved.tag).toBe('v9.9.9');
  });

  test('falls back to the newest engine-carrying release when the pin is absent', async () => {
    const resolved = await POLY_ENGINE_DEF.resolveRelease(fakeFetch([release('v9.9.9', [ENGINE_ASSET])]));
    expect(resolved.tag).toBe('v9.9.9');
  });

  test('skips prereleases and releases without a strata-poly archive', async () => {
    const resolved = await POLY_ENGINE_DEF.resolveRelease(
      fakeFetch([
        release(FRONT_END_SOURCE_TAG, [ENGINE_ASSET], true),
        release('v1.0.0', ['unrelated.zip']),
        release('v0.9.0', [ENGINE_ASSET]),
      ]),
    );
    expect(resolved.tag).toBe('v0.9.0');
  });

  test('throws when nothing carries an engine archive', async () => {
    expect(POLY_ENGINE_DEF.resolveRelease(fakeFetch([release('v1.0.0', ['unrelated.zip'])]))).rejects.toThrow(
      /no release carrying a strata-poly engine archive/,
    );
  });
});
