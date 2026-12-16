/**
 * Deterministic paths for one model's derived launch inputs. A pack is keyed by
 * the model file's own name plus a short path digest: two folders can hold a
 * file called `model.gguf`, and their expert profiles must not share a pack.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface PolyPackPaths {
  packDir: string;
  tokenizerDir: string;
  profilePath: string;
  /** The vendor tokenizer tool's completion marker. */
  marker: string;
}

function safeStem(modelPath: string): string {
  const base = path.basename(modelPath.replaceAll('\\', '/')).replace(/\.gguf$/i, '');
  const safe = base.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return (safe || 'model').slice(0, 72);
}

/** A stable, collision-resistant pack folder name for one weights path. */
export function modelSlug(modelPath: string): string {
  const normalized = path.resolve(modelPath).replaceAll('\\', '/').toLowerCase();
  const digest = crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 8);
  return `${safeStem(modelPath)}-${digest}`;
}

export function packPaths(modelPath: string, dataRoot: string): PolyPackPaths {
  const packDir = path.join(dataRoot, 'packs', modelSlug(modelPath));
  const tokenizerDir = path.join(packDir, 'tokenizer');
  return {
    packDir,
    tokenizerDir,
    profilePath: path.join(packDir, 'expert-profile.txt'),
    marker: path.join(tokenizerDir, 'vocab.json'),
  };
}

export function tokenizerReady(pack: PolyPackPaths): boolean {
  return fs.existsSync(pack.marker);
}

export function runConfigPath(modelPath: string, dataRoot: string): string {
  return path.join(dataRoot, 'configs', `${modelSlug(modelPath)}.json`);
}

export function runLogPath(modelPath: string, dataRoot: string): string {
  return path.join(dataRoot, 'logs', `${modelSlug(modelPath)}.log`);
}

export function serverScript(workspace: string): string {
  return path.join(workspace, 'serve', 'server.py');
}

export function tokenizerTool(workspace: string): string {
  return path.join(workspace, 'tools', 'strata_tokenizer.py');
}

export function profileSource(workspace: string, name: string): string {
  return path.join(workspace, 'data', name);
}

export function isGguf(modelPath: string): boolean {
  return /\.gguf$/i.test(modelPath);
}

const SHARD1_RE = /-00001-of-(\d{5})\.gguf$/i;
const SHARD_ANY_RE = /^(.*)-(\d{5})-of-(\d{5})(\.gguf)$/i;
const MAX_SPLIT_SHARDS = 64;

/** The sibling second-shard name a GGUF split expects beside shard 1.
 *  Most families publish that file directly; the GSQ-RCO builds publish one
 *  shared `ngram/` table instead, which the vendor's setup hard-links into
 *  each size's folder under this name. */
export function expectedShard2(modelPath: string): string | null {
  const base = path.basename(modelPath);
  const hit = SHARD1_RE.exec(base);
  if (!hit) return null;
  return path.join(path.dirname(modelPath), base.replace(SHARD1_RE, `-00002-of-${hit[1]}.gguf`));
}

/** Every shard file expected on disk for a GGUF checkpoint. Multi-part splits
 *  (`-00001-of-00004.gguf` etc.) require all shards, not just shard 2. */
export function expectedShards(modelPath: string): string[] {
  const dir = path.dirname(modelPath);
  const base = path.basename(modelPath);
  const hit = SHARD_ANY_RE.exec(base);
  if (!hit) return [modelPath];
  const total = Number(hit[3]);
  if (!Number.isSafeInteger(total) || total < 2 || total > MAX_SPLIT_SHARDS) return [modelPath];
  const prefix = hit[1];
  const ext = hit[4];
  return Array.from(
    { length: total },
    (_, i) => path.join(dir, `${prefix}-${String(i + 1).padStart(5, '0')}-of-${String(total).padStart(5, '0')}${ext}`),
  );
}

/** Split shard paths that are absent from disk. */
export function missingShards(modelPath: string): string[] {
  return expectedShards(modelPath).filter((shard) => !fs.existsSync(shard));
}

/** The shared `ngram/` source for a split whose second shard is published
 *  under another name, when it sits beside the model download. */
export function sharedShardSource(modelPath: string): string | null {
  const expected = expectedShard2(modelPath);
  if (!expected) return null;
  if (fs.existsSync(expected)) return expected;
  const dir = path.join(path.dirname(modelPath), 'ngram');
  try {
    const names = fs.readdirSync(dir).filter((name) => /\.gguf$/i.test(name));
    const preferred = names.find((name) => /q8_0/i.test(name)) ?? names[0];
    return preferred ? path.join(dir, preferred) : null;
  } catch {
    return null;
  }
}

export function shardGroupReady(modelPath: string): boolean {
  return missingShards(modelPath).length === 0;
}

