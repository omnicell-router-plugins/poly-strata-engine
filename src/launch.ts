/**
 * The engine's launch inputs: `--model/--max-context/--expert-profile` argv,
 * and the run config the vendor's Python front-end reads. PolyStrata's engine
 * is not an HTTP server of its own — the config is the contract between the
 * gateway and `serve/server.py`, and every flag here was read from the
 * vendor's `setup.py`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { familySupportsKvStreaming, kvOptionsForFamily } from './catalog-info.js';
import { isWsl } from './cpu.js';
import { profileSource, runConfigPath, runLogPath, type PolyPackPaths } from './paths.js';
import { libDirsFor } from './settings.js';
import { visionConfig, type ProjectorChoice } from './vision.js';
import type { PolyCatalogFamily, PolyProfile } from './types.js';

/** `setup.py`: --kv-streaming on becomes --kv-resident 32768 from a 64K
 *  context, and never under WSL. */
const KV_STREAMING_MIN_CTX = 65536;
const KV_RESIDENT_TOKENS = 32768;
/** `setup.py` writes --prompt-batch 2048 when its poly_batch rule holds. */
const PROMPT_BATCH_TOKENS = 2048;

/** `setup.py` offers the conversation cache with the default answer "y" only
 *  when total RAM can spare `POLY_CONV_CACHE_MIB` (8192 MiB = 8 GB) on top of
 *  the model's RAM estimate. */
const CONV_CACHE_HEADROOM_GB = 8;

/** The vendor's conversation-cache resolution: a saved choice stands (`auto`
 *  or a MiB budget; 0 = off, the last conversation kept), and an unset profile
 *  takes setup's default ANSWER for this machine — `auto` when the RAM gate
 *  passes, off otherwise. `auto` itself keeps up to 8 GiB, less when little
 *  RAM is left free once the model is loaded. `ramGb` is the catalog's RAM
 *  estimate (quoted beside an 8 GB card, so the gate errs strict on larger
 *  cards); unknown → auto, whose engine side is self-limiting. */
function conversationCacheArg(
  value: PolyProfile['conversationCacheMib'],
  ramGb: number | undefined,
  ramBytes: number | undefined,
): string | null {
  if (value === 'auto') return 'auto';
  if (typeof value === 'number') return value > 0 ? String(value) : null;
  const totalGb = (ramBytes ?? os.totalmem()) / 2 ** 30;
  if (ramGb !== undefined && totalGb < ramGb + CONV_CACHE_HEADROOM_GB) return null;
  return 'auto';
}

/** `strata_control/user_args.py`: split argv into option groups (an option
 *  and its values, up to the next `--option`). */
function argGroups(args: readonly string[]): string[][] {
  const out: string[][] = [];
  for (const raw of args) {
    const token = String(raw);
    if (token.startsWith('--') || out.length === 0) out.push([token]);
    else out[out.length - 1].push(token);
  }
  return out;
}

function groupFlag(group: string[]): string {
  const first = group[0] ?? '';
  return first.startsWith('--') ? first : '';
}

/** The vendor's `user_args.merge`, applied when the config is written: an
 *  extra-arguments group replaces every generated group with the same flag,
 *  and the person's groups go last. The engine then sees exactly one
 *  occurrence of each flag with the person's value winning — the vendor's own
 *  "set by hand over the generated ones at every start" contract. */
export function mergeUserArgs(args: readonly string[], user: readonly string[]): string[] {
  const userGroups = argGroups(user);
  const mine = new Set(userGroups.map(groupFlag).filter(Boolean));
  const kept = argGroups(args).filter((group) => !mine.has(groupFlag(group)));
  return [...kept, ...userGroups].flat();
}

export interface EngineArgInput {
  profile: PolyProfile;
  ctx: number;
  modelPath: string;
  profilePath: string;
  family?: PolyCatalogFamily;
  headroom: boolean;
  extraArgs: string[];
  /** The vendor's `--threads` for a hybrid CPU (null/absent = the engine's own
   *  count stays). */
  threads?: number | null;
  /** The model's RAM estimate, for the conversation-cache default gate. */
  ramGb?: number;
  /** Total system RAM in bytes (absent = read the host). */
  ramBytes?: number;
}

export function engineArgs(input: EngineArgInput): string[] {
  const args = ['--model', input.modelPath];
  if (Number.isFinite(input.ctx) && input.ctx > 0) {
    args.push('--max-context', String(Math.max(256, Math.floor(input.ctx))));
  }
  args.push('--expert-profile', input.profilePath);
  if (input.family?.tailSkip) args.push('--tail-skip', String(input.family.tailSkip));
  const draftModel = draftPath(input.profile.draftModel);
  if (input.profile.drafting === 'off') {
    args.push('--no-draft');
  } else if (draftModel) {
    args.push('--draft-model', draftModel);
  }
  const cache = conversationCacheArg(input.profile.conversationCacheMib, input.ramGb, input.ramBytes);
  if (cache) args.push('--conversation-cache-mib', cache);
  const kv = input.profile.kv?.trim();
  if (kv && kv !== 'fp16' && kvOptionsForFamily(input.family).includes(kv)) args.push('--kv', kv);
  // The vendor's `--kv-streaming on`: the attention caches live in RAM and only
  // the window in VRAM, so more experts fit on the card. Opt-in only (it can
  // decode slower, setup.py PR #180), and its event gates apply.
  if (
    input.profile.kvStreaming === true
    && familySupportsKvStreaming(input.family)
    && input.ctx >= KV_STREAMING_MIN_CTX
    && !isWsl()
  ) {
    args.push('--kv-resident', String(KV_RESIDENT_TOKENS));
  }
  if (input.profile.promptBatch === true) {
    args.push('--prompt-batch', String(PROMPT_BATCH_TOKENS));
  }
  if (typeof input.threads === 'number' && input.threads > 0) {
    args.push('--threads', String(input.threads));
  }
  const reserve = input.profile.vramReserveMib;
  if (typeof reserve === 'number' && reserve >= 0) {
    args.push('--vram-reserve-mib', String(reserve));
  } else if (input.headroom) {
    // The vendor's own default reservation; stating it from the console's
    // "leave room" switch makes the two controls agree.
    args.push('--vram-reserve-mib', '700');
  }
  return mergeUserArgs(args, input.extraArgs);
}

export interface RunConfigInput {
  binary: string;
  modelPath: string;
  family?: PolyCatalogFamily;
  profile: PolyProfile;
  ctx: number;
  port: number;
  servedName?: string;
  target: string;
  workspace: string;
  dataRoot: string;
  pack: PolyPackPaths;
  projector: ProjectorChoice | null;
  headroom: boolean;
  extraArgs: string[];
  threads?: number | null;
  ramGb?: number;
  ramBytes?: number;
}

export interface RunConfigResult {
  configPath: string;
  logPath: string;
  content: string;
  config: Record<string, unknown>;
}

/** A DFlash2 drafter folder is resolved to the `model.safetensors` file the
 *  engine's `--draft-model` reads; a `.safetensors` file passes through, and
 *  anything else is a GGUF MTP sidecar. */
function draftPath(raw: string | undefined): string | undefined {
  const p = raw?.trim();
  if (!p) return undefined;
  try {
    if (fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, 'model.safetensors'))) {
      return path.join(p, 'model.safetensors');
    }
  } catch {
    /* not a folder: the path is used as written */
  }
  return p;
}

function isDflash2Path(p: string): boolean {
  return /\.safetensors$/i.test(p);
}

/** Assemble the JSON config; writes nothing (preview and real launch share it). */
export function runConfigFor(input: RunConfigInput): RunConfigResult {
  const engineDir = path.dirname(input.binary);
  const draftModel = draftPath(input.profile.draftModel);
  const modelName = input.servedName?.trim()
    || (input.family ? `${input.family.id}-${path.basename(input.modelPath, '.gguf').toLowerCase()}` : path.basename(input.modelPath));
  const displayName = input.family ? `${input.family.title} ${path.basename(input.modelPath, '.gguf')}` : modelName;
  const config: Record<string, unknown> = {
    exe: input.binary,
    args: engineArgs({
      profile: input.profile,
      ctx: input.ctx,
      modelPath: input.modelPath,
      profilePath: input.pack.profilePath,
      family: input.family,
      headroom: input.headroom,
      extraArgs: input.extraArgs,
      threads: input.threads,
      ramGb: input.ramGb,
      ramBytes: input.ramBytes,
    }),
    tokenizer: input.pack.tokenizerDir,
    model_name: modelName,
    display_name: displayName,
    lib_dirs: libDirsFor(input.workspace, engineDir),
    log: runLogPath(input.modelPath, input.dataRoot),
    port: input.port,
    host: '127.0.0.1',
    open_browser: false,
    cwd: input.workspace,
  };
  if (input.family?.layout.arch) config.arch = input.family.layout.arch;
  if ((input.profile.parallel ?? 1) > 1) config.parallel = input.profile.parallel;
  // The vendor's saved `drafting` mode wins at every start (`drafting.py`:
  // auto = per-hardware resolution, mtp = the model's own layer, dflash2 =
  // the fetched pack, off = the same as `"mtp": false`). A `.safetensors`
  // sidecar names DFlash2 even when Auto was left in place.
  if (input.profile.drafting === 'off') config.mtp = false;
  else if (input.profile.drafting !== 'auto') config.drafting = input.profile.drafting;
  else if (draftModel && isDflash2Path(draftModel)) config.drafting = 'dflash2';
  if (input.target.startsWith('hip')) config.backend = 'hip';
  if (input.family?.toolCallRecovery) config.tool_call_recovery = true;
  if (input.projector) {
    const vision = visionConfig({
      projector: input.projector.path,
      engineDir,
      modelPath: input.modelPath,
      target: input.target,
    });
    if (vision) config.vision = vision;
  }
  return {
    configPath: runConfigPath(input.modelPath, input.dataRoot),
    logPath: runLogPath(input.modelPath, input.dataRoot),
    content: `${JSON.stringify(config, null, 1)}\n`,
    config,
  };
}

/** Seed a new pack's expert profile once from the vendor's `data/` copy; the
 *  engine updates its own counts from there. A family with no shipped profile
 *  starts from an absent file, exactly as the vendor's own setup does - it does
 *  NOT borrow another family's counts. A preview writes nothing. */
export function seedExpertProfile(input: {
  workspace: string;
  pack: PolyPackPaths;
  profileName?: string;
  preview: boolean;
}): void {
  if (input.preview) return;
  fs.mkdirSync(input.pack.packDir, { recursive: true });
  if (fs.existsSync(input.pack.profilePath) || !input.profileName) return;
  const source = profileSource(input.workspace, input.profileName);
  if (!fs.existsSync(source)) return;
  fs.copyFileSync(source, input.pack.profilePath);
}
