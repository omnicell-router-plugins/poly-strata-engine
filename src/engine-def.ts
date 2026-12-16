/**
 * The PolyStrata engine as a `local-engine` plugin (ADR-0049, package form).
 *
 * The engine is the vendor's `strata-poly` build from the PolyStrata release
 * feed. Its model families are GGUF-in-place: the engine reads the checkpoint
 * directly and the Python front-end prepares only a tokenizer pack. The plugin
 * contributes the release table, asset match, serve gate, spawn plan, operator
 * profile and catalog; no core module learns the engine's name.
 *
 * Vendor facts (archive names, target spellings, the engine binary) were read
 * from PolyStrata v0.2.20-poly.14's GitHub release and `setup.py`.
 */
import type {
  AssetMatchContext,
  EngineDef,
  EngineDetectSummary,
  EngineTarget,
  MatchedAssets,
  ResolvedRelease,
} from '../../../backend/src/local/engines.js';
import { ENGINE_BINARIES, APP_REPO, ENGINE_ID, FRONT_END_SOURCE_TAG } from './types.js';
import { DESCRIPTION } from './locale.js';
import { POLY_RUNTIME } from './runtime.js';

const TARGETS = ['cuda13', 'hip-igpu', 'hip-rdna1', 'hip-rdna2', 'hip-rdna3', 'hip-rdna4'] as const;
type PolyTarget = typeof TARGETS[number];

const WINDOWS_BYTES: Record<PolyTarget, number> = {
  cuda13: 120873596,
  'hip-igpu': 156269739,
  'hip-rdna1': 141111381,
  'hip-rdna2': 166277814,
  'hip-rdna3': 214008484,
  'hip-rdna4': 535358270,
};

const LINUX_BYTES: Record<PolyTarget, number> = {
  cuda13: 122324007,
  'hip-igpu': 174657373,
  'hip-rdna1': 159511351,
  'hip-rdna2': 184457938,
  'hip-rdna3': 231721480,
  'hip-rdna4': 553214775,
};

const MAC_BYTES = 2612397;

function targetLabel(id: PolyTarget): string {
  if (id === 'cuda13') return 'CUDA 13';
  if (id === 'hip-igpu') return 'ROCm · iGPU';
  return `ROCm · ${id.replace('hip-', '').toUpperCase()}`;
}

function targetRequires(id: PolyTarget, platform: NodeJS.Platform): EngineTarget['requires'] {
  if (id === 'cuda13') return ['nvidia-driver'];
  // Windows ships a ready-made HIP package: the AMD driver is the only host
  // dependency. Linux builds against ROCm and needs the userspace.
  return platform === 'win32' ? [] : ['amd-rocm'];
}

function targetList(platform: NodeJS.Platform, arch: string): EngineTarget[] {
  if (platform === 'darwin') {
    if (arch !== 'arm64') return [];
    return [{
      id: 'metal',
      backend: 'metal',
      label: 'Metal (Apple Silicon)',
      requires: ['apple-metal'],
      approxBytes: MAC_BYTES,
    }];
  }
  if (arch !== 'x64' || (platform !== 'win32' && platform !== 'linux')) return [];
  const bytes = platform === 'win32' ? WINDOWS_BYTES : LINUX_BYTES;
  return TARGETS.map((id) => ({
    id,
    requires: targetRequires(id, platform),
    backend: id === 'cuda13' ? 'cuda' : 'rocm',
    label: targetLabel(id),
    approxBytes: bytes[id],
  }));
}

function osTagFor(platform: NodeJS.Platform, arch: string): string | null {
  if (platform === 'darwin') return arch === 'arm64' ? 'macos-arm64' : null;
  if (platform === 'win32') return arch === 'x64' ? 'windows-x64' : null;
  if (platform === 'linux') return arch === 'x64' ? 'linux-x64' : null;
  return null;
}

/** The variant token inside the asset name for one target: the Windows CUDA
 *  build is the unlabelled default archive, the Linux CUDA build is labelled,
 *  every HIP build is labelled, and the macOS archive is unlabelled. */
function variantFor(targetId: string, osTag: string): string | null {
  if (targetId === 'metal') return osTag === 'macos-arm64' ? '' : null;
  if (targetId === 'cuda13') return osTag === 'windows-x64' ? '' : osTag === 'linux-x64' ? 'cuda13' : null;
  return (TARGETS as readonly string[]).includes(targetId) && targetId.startsWith('hip-') ? targetId : null;
}

function matchAssets({ platform, arch, targetId, tag, assets }: AssetMatchContext): MatchedAssets | null {
  const osTag = osTagFor(platform, arch);
  if (!osTag) return null;
  const variant = variantFor(targetId, osTag);
  if (variant === null) return null;
  const ext = osTag === 'windows-x64' ? 'zip' : 'tar.gz';
  const prefix = `strata-poly-${osTag}-`;
  const suffix = `.${ext}`;
  for (const name of assets) {
    if (!name.startsWith(prefix) || !name.endsWith(suffix)) continue;
    const rest = name.slice(prefix.length, -suffix.length);
    const hashOnly = /^[0-9a-f]{16}$/.test(rest);
    const hash = hashOnly ? rest : rest.slice(rest.lastIndexOf('-') + 1);
    if (!/^[0-9a-f]{16}$/.test(hash)) continue;
    const got = hashOnly ? '' : rest.slice(0, rest.lastIndexOf('-'));
    if (got === variant) return { assets: [name], version: tag.replace(/^v/, '') };
  }
  return null;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

/** One release item as an installable candidate, or null when it is not one
 *  (a prerelease, no tag, or no strata-poly engine archive). */
function engineRelease(raw: unknown): ResolvedRelease | null {
  const release = record(raw);
  if (!release || release.prerelease === true) return null;
  const tag = typeof release.tag_name === 'string' ? release.tag_name : '';
  if (!tag) return null;
  const rawAssets = Array.isArray(release.assets) ? release.assets : [];
  const names: string[] = [];
  const digests: Record<string, string> = {};
  for (const rawAsset of rawAssets) {
    const asset = record(rawAsset);
    if (!asset || typeof asset.name !== 'string') continue;
    names.push(asset.name);
    if (typeof asset.digest === 'string' && asset.digest.startsWith('sha256:')) {
      digests[asset.name] = asset.digest.slice('sha256:'.length);
    }
  }
  const engineAssets = names.filter((name) => name.startsWith('strata-poly-'));
  if (engineAssets.length === 0) return null;
  return { tag, assets: engineAssets, digests };
}

/** The pinned release fetched BY TAG, so the pin keeps resolving after it
 *  scrolls off the releases list (GitHub lists newest first, one page). */
async function releaseByTag(fetchImpl: typeof fetch, signal?: AbortSignal): Promise<ResolvedRelease | null> {
  try {
    const res = await fetchImpl(
      `https://api.github.com/repos/${APP_REPO}/releases/tags/${encodeURIComponent(FRONT_END_SOURCE_TAG)}`,
      {
        headers: { accept: 'application/vnd.github+json' },
        ...(signal ? { signal } : {}),
      },
    );
    if (!res.ok) return null;
    return engineRelease(await res.json());
  } catch {
    return null;
  }
}

async function resolveRelease(fetchImpl: typeof fetch, signal?: AbortSignal): Promise<ResolvedRelease> {
  // The Python front-end is PINNED to one release; the engine archive is that
  // release's build. The vendor ships the two together and the run-config
  // contract follows the front-end, so a newer engine against the old
  // server.py is exactly the drift the pin exists to stop. The tag endpoint
  // answers the pin directly; the list below is the fallback for a retagged or
  // pruned feed (it only carries the newest page, so the pin can scroll off).
  const pinned = await releaseByTag(fetchImpl, signal);
  if (pinned) return pinned;
  const res = await fetchImpl(`https://api.github.com/repos/${APP_REPO}/releases?per_page=30`, {
    headers: { accept: 'application/vnd.github+json' },
    ...(signal ? { signal } : {}),
  });
  if (!res.ok) throw new Error(`GitHub releases answered ${res.status} for ${APP_REPO}`);
  const body: unknown = await res.json();
  if (!Array.isArray(body)) throw new Error('GitHub releases answered a non-list body');
  let fallback: ResolvedRelease | null = null;
  for (const item of body) {
    const candidate = engineRelease(item);
    if (!candidate) continue;
    if (candidate.tag === FRONT_END_SOURCE_TAG) return candidate;
    fallback ??= candidate;
  }
  if (fallback) return fallback;
  throw new Error(`${APP_REPO} has no release carrying a strata-poly engine archive`);
}

function recommendTarget(detect: EngineDetectSummary): string | null {
  if (detect.platform === 'darwin') return detect.arch === 'arm64' ? 'metal' : null;
  if (detect.arch !== 'x64') return null;
  // Only a CUDA 13 build is published; an AMD machine chooses its RDNA tier by
  // hand because the detect summary does not name the chip.
  return detect.nvidia && detect.cudaMajor >= 13 ? 'cuda13' : null;
}

const POLY_ENGINE_DEF: EngineDef = {
  id: ENGINE_ID,
  legacyHomeDirectory: 'poly-strata',
  name: 'PolyStrata',
  repo: APP_REPO,
  description: 'The PolyStrata strata-poly engine: MoE expert-offload GGUF serving through its Python terminal front-end.',
  descriptionKey: DESCRIPTION,
  binaryNames: [...ENGINE_BINARIES],
  companionBinaries: ['strata-vision'],
  consoleRank: 2,
  targets: targetList,
  matchAssets,
  resolveRelease,
  recommendTarget,
  runtime: POLY_RUNTIME,
};

export { POLY_ENGINE_DEF };
