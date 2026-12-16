/**
 * The engine's launch inputs: `--model/--max-context/--expert-profile` argv,
 * and the run config the vendor's Python front-end reads. PolyStrata's engine
 * is not an HTTP server of its own — the config is the contract between the
 * gateway and `serve/server.py`, driven by GGUF architecture, hardware context,
 * and probed binary capabilities.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { EngineStorageMedia } from '../../../backend/src/local/engine-runtime.js';
import {
  ARCH_SPECS,
  archSupportsKvStreaming,
  effectiveKvType,
  effectivePleMode,
  resolveModelArch,
} from './arch-adapter.js';
import type { PolyBinaryCapabilities } from './capabilities.js';
import { resolveMachineContext, type PolyMachineContext } from './machine.js';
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

export function effectiveConversationCacheArg(
  profile: PolyProfile,
  ramGb?: number,
  ramBytes?: number,
): string | null {
  return conversationCacheArg(profile.conversationCacheMib, ramGb, ramBytes);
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

/** Merge generated args with user extraArgs so explicit user overrides win
 *  and appear last with a single occurrence of each flag. */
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
  arch?: string | null;
  family?: PolyCatalogFamily;
  headroom: boolean;
  extraArgs: string[];
  /** The vendor's `--threads` for a hybrid CPU (null/absent = engine default). */
  threads?: number | null;
  /** The model's RAM estimate, for the conversation-cache default gate. */
  ramGb?: number;
  /** Total system RAM in bytes (absent = read the host). */
  ramBytes?: number;
  /** Currently free system RAM in bytes (used for auto PLE I/O mode). */
  ramAvailableBytes?: number;
  /** PLE n-gram table byte footprint (`per_layer_token_embd.weight`). */
  pleBytes?: number;
  /** Estimated routed expert bytes resident in RAM beside VRAM. */
  ramExpertsBytes?: number;
  /** Storage hardware holding the model weights (`ssd`, `hdd`, `network`, `unknown`). */
  storageMedia?: EngineStorageMedia;
  /** Detected total VRAM of the launch card, MiB. */
  vramMb?: number;
  /** Resolved execution target (`cuda`, `hip`, `hip-igpu`, `metal`, `cpu`, ...). */
  target?: string;
  machine?: PolyMachineContext;
  binaryCaps?: PolyBinaryCapabilities | null;
}

/** `server.py`'s Windows WDDM reserve floor for discrete GPUs. */
export function wddmReserveFloorMib(vramMb: number | undefined): number | undefined {
  if (vramMb == null || !Number.isFinite(vramMb) || vramMb <= 0) return undefined;
  const gib = vramMb / 1024;
  if (gib >= 15) return 1280;
  if (gib >= 9.5) return 960;
  if (gib >= 5.5) return 640;
  return undefined;
}

/** Effective `--vram-reserve-mib` value. Apple Silicon Metal unified memory
 *  omits the discrete reserve flag unless set explicitly; Windows AMD UMA
 *  (`hip-igpu` / APU) stays at 700 MiB; Windows discrete GPUs use the vendor
 *  WDDM floor for every model family. */
export function effectiveVramReserveMib(input: {
  profile: PolyProfile;
  headroom: boolean;
  vramMb?: number;
  target?: string;
  machine?: PolyMachineContext;
  platform?: NodeJS.Platform;
}): string | null {
  const reserve = input.profile.vramReserveMib;
  if (typeof reserve === 'number' && reserve >= 0) return String(reserve);
  if (!input.headroom) return null;
  const machine = input.machine ?? resolveMachineContext({
    target: input.target,
    vramMb: input.vramMb,
    platform: input.platform,
  });
  if (machine.backend === 'metal') return null;
  let mib = 700;
  if (
    machine.platform === 'win32'
    && machine.backend !== 'cpu'
    && !machine.unified
  ) {
    const floor = wddmReserveFloorMib(machine.vramMb);
    if (floor !== undefined) mib = Math.max(mib, floor);
  }
  return String(mib);
}

function externalDraftBlocked(
  arch: string | undefined,
  machine: PolyMachineContext,
  parallel: number | undefined,
): boolean {
  const spec = arch ? ARCH_SPECS[arch] : undefined;
  if (!spec?.externalDrafterNoHipOrParallel) return false;
  return machine.backend === 'hip' || (parallel ?? 1) >= 2;
}

export function engineArgs(input: EngineArgInput): string[] {
  const arch = resolveModelArch({ arch: input.arch, family: input.family });
  const machine = input.machine ?? resolveMachineContext({
    target: input.target,
    vramMb: input.vramMb,
    ramBytes: input.ramBytes,
  });
  const caps = input.binaryCaps;
  const flagSupported = (flag: string): boolean => !caps?.probed || caps.flags.has(flag);

  const args = ['--model', input.modelPath];
  if (Number.isFinite(input.ctx) && input.ctx > 0) {
    args.push('--max-context', String(Math.max(256, Math.floor(input.ctx))));
  }
  args.push('--expert-profile', input.profilePath);
  if (input.family?.tailSkip && flagSupported('--tail-skip')) {
    args.push('--tail-skip', String(input.family.tailSkip));
  }
  const draftModel = draftPath(input.profile.draftModel);
  if (input.profile.drafting === 'off') {
    if (flagSupported('--no-draft')) args.push('--no-draft');
  } else if (draftModel && !externalDraftBlocked(arch, machine, input.profile.parallel)) {
    if (flagSupported('--draft-model')) args.push('--draft-model', draftModel);
  }
  const cache = conversationCacheArg(input.profile.conversationCacheMib, input.ramGb, machine.ramBytes ?? input.ramBytes);
  if (cache && flagSupported('--conversation-cache-mib')) {
    args.push('--conversation-cache-mib', cache);
  }
  const kv = effectiveKvType({
    arch,
    family: input.family,
    kv: input.profile.kv,
    machine,
    binaryCaps: caps,
  });
  if (kv !== 'fp16' && flagSupported('--kv')) {
    args.push('--kv', kv);
  }
  if (
    input.profile.kvStreaming === true
    && archSupportsKvStreaming({ arch, family: input.family, binaryCaps: caps })
    && input.ctx >= KV_STREAMING_MIN_CTX
    && !machine.wsl
  ) {
    args.push('--kv-resident', String(KV_RESIDENT_TOKENS));
  }
  if (input.profile.promptBatch === true && flagSupported('--prompt-batch')) {
    args.push('--prompt-batch', String(PROMPT_BATCH_TOKENS));
  }
  if (typeof input.threads === 'number' && input.threads > 0 && flagSupported('--threads')) {
    args.push('--threads', String(input.threads));
  }
  const pleMode = effectivePleMode({
    arch,
    pleBytes: input.pleBytes,
    choice: input.profile.pleMode,
    extraArgs: input.extraArgs,
    ramBytes: machine.ramBytes ?? input.ramBytes,
    ramAvailableBytes: input.ramAvailableBytes,
    ramExpertsBytes: input.ramExpertsBytes,
    storageMedia: input.storageMedia,
  });
  if (pleMode === 'direct' && flagSupported('--ple-direct')) {
    args.push('--ple-direct');
  } else if (pleMode === 'mmap' && flagSupported('--ple-mmap')) {
    args.push('--ple-mmap');
  }
  const reserve = effectiveVramReserveMib({
    profile: input.profile,
    headroom: input.headroom,
    vramMb: input.vramMb,
    target: input.target,
    machine,
  });
  if (reserve !== null && flagSupported('--vram-reserve-mib')) {
    args.push('--vram-reserve-mib', reserve);
  }
  return mergeUserArgs(args, input.extraArgs);
}

export interface RunConfigInput {
  binary: string;
  modelPath: string;
  arch?: string | null;
  family?: PolyCatalogFamily;
  profile: PolyProfile;
  ctx: number;
  port: number;
  host?: string;
  servedName?: string;
  target: string;
  workspace: string;
  dataRoot: string;
  pack: PolyPackPaths;
  projector: ProjectorChoice | null;
  visionDevice?: PolyProfile['visionDevice'];
  headroom: boolean;
  extraArgs: string[];
  threads?: number | null;
  ramGb?: number;
  ramBytes?: number;
  ramAvailableBytes?: number;
  pleBytes?: number;
  ramExpertsBytes?: number;
  storageMedia?: EngineStorageMedia;
  vramMb?: number;
  besideGb?: number;
  layers?: number;
  experts?: number;
  machine?: PolyMachineContext;
  binaryCaps?: PolyBinaryCapabilities | null;
}

export interface RunConfigResult {
  configPath: string;
  logPath: string;
  content: string;
  config: Record<string, unknown>;
}

/** A DFlash2 drafter folder is resolved to `model.safetensors`; a `.safetensors`
 *  file passes through, and anything else is a GGUF MTP sidecar. */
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
  const arch = resolveModelArch({ arch: input.arch, family: input.family });
  const machine = input.machine ?? resolveMachineContext({
    target: input.target,
    vramMb: input.vramMb,
    ramBytes: input.ramBytes,
    binary: input.binary,
  });
  const draftModel = draftPath(input.profile.draftModel);
  const modelName = input.servedName?.trim()
    || (input.family ? `${input.family.id}-${path.basename(input.modelPath, '.gguf').toLowerCase()}` : path.basename(input.modelPath));
  const displayName = input.family ? `${input.family.title} ${path.basename(input.modelPath, '.gguf')}` : modelName;
  const hostBind = input.host?.trim() || '127.0.0.1';
  const config: Record<string, unknown> = {
    exe: input.binary,
    args: engineArgs({
      profile: input.profile,
      ctx: input.ctx,
      modelPath: input.modelPath,
      profilePath: input.pack.profilePath,
      arch,
      family: input.family,
      headroom: input.headroom,
      extraArgs: input.extraArgs,
      threads: input.threads,
      ramGb: input.ramGb,
      ramBytes: input.ramBytes,
      ramAvailableBytes: input.ramAvailableBytes,
      pleBytes: input.pleBytes,
      ramExpertsBytes: input.ramExpertsBytes,
      storageMedia: input.storageMedia,
      vramMb: input.vramMb,
      target: input.target,
      machine,
      binaryCaps: input.binaryCaps,
    }),
    tokenizer: input.pack.tokenizerDir,
    model_name: modelName,
    display_name: displayName,
    lib_dirs: libDirsFor(input.workspace, engineDir),
    log: runLogPath(input.modelPath, input.dataRoot),
    port: input.port,
    host: hostBind,
    open_browser: false,
    cwd: input.workspace,
  };
  const configArch = (arch ? ARCH_SPECS[arch]?.configArch : undefined) ?? input.family?.layout.arch;
  if (configArch) config.arch = configArch;
  if ((input.profile.parallel ?? 1) > 1) config.parallel = input.profile.parallel;
  const draftBlocked = externalDraftBlocked(arch, machine, input.profile.parallel);
  if (input.profile.drafting === 'off') config.mtp = false;
  else if (input.profile.drafting !== 'auto') config.drafting = input.profile.drafting;
  else if (draftModel && !draftBlocked && isDflash2Path(draftModel)) config.drafting = 'dflash2';
  if (machine.backend === 'hip') config.backend = 'hip';
  if (input.family?.toolCallRecovery) config.tool_call_recovery = true;
  if (input.projector) {
    const vision = visionConfig({
      projector: input.projector.path,
      engineDir,
      modelPath: input.modelPath,
      target: input.target,
      vramMb: input.vramMb,
      arch,
      besideGb: input.besideGb,
      layers: input.layers,
      experts: input.experts,
      family: input.family,
      visionDevice: input.visionDevice,
      machine,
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

/** Seed a new pack's expert profile once from catalog `data/<profile>` or a
 *  bundled `<engineDir>/profiles/<arch>-<L>x<E>.prof` when present. */
export function seedExpertProfile(input: {
  workspace: string;
  pack: PolyPackPaths;
  profileName?: string;
  engineDir?: string;
  arch?: string;
  layers?: number;
  experts?: number;
  preview: boolean;
}): void {
  if (input.preview) return;
  fs.mkdirSync(input.pack.packDir, { recursive: true });
  if (fs.existsSync(input.pack.profilePath)) return;
  const candidates: string[] = [];
  if (input.profileName) candidates.push(profileSource(input.workspace, input.profileName));
  if (input.engineDir && input.arch && input.layers != null && input.experts != null) {
    candidates.push(path.join(input.engineDir, 'profiles', `${input.arch}-${input.layers}x${input.experts}.prof`));
  }
  for (const source of candidates) {
    if (!fs.existsSync(source)) continue;
    fs.copyFileSync(source, input.pack.profilePath);
    return;
  }
}
