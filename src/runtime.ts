/**
 * The PolyStrata runtime: serve gate, profile, build step, resource estimator,
 * and spawn plan. Every hardware/architecture adaptation runs through the
 * capability & architecture adapters rather than brand/filename allowlists.
 */
import fs from 'node:fs';
import path from 'node:path';
import type {
  EngineBuildInput,
  EngineBuildRefusal,
  EngineDraftChoice,
  EngineRunFacts,
  EngineRuntime,
  EngineServeInput,
  EngineServeVerdict,
  EngineSpawnSpec,
} from '../../../backend/src/local/engine-runtime.js';
import {
  ARCH_SPECS,
  effectiveKvType,
  effectivePleMode,
  effectiveVisionOnGpu,
  kvOptionsForArch,
  resolveModelArch,
} from './arch-adapter.js';
import { frontEndAsset, installFrontEnd, removeFrontEnd } from './assets.js';
import { polyBudgetSource } from './budget.js';
import { cachedBinaryCapabilities, probeBinaryCapabilities, readBuildMeta } from './capabilities.js';
import { POLY_CATALOG } from './catalog.js';
import { POLY_ARCHES, findCatalogModel, resolveFamily, supportedArches } from './catalog-info.js';
import { hybridThreads } from './cpu.js';
import { readPolyLayout } from './gguf-layout.js';
import { polyHost } from './host.js';
import { runConfigFor, seedExpertProfile } from './launch.js';
import { ESTIMATE_DETAIL, PART_FRONT_END } from './locale.js';
import { backendForTarget, probeGpuHardware, resolveMachineContext } from './machine.js';
import { polyLaunchBudget } from './memory.js';
import {
  expectedShard2,
  isGguf,
  missingShards,
  packPaths,
  serverScript,
  shardGroupReady,
  sharedShardSource,
  tokenizerReady,
  tokenizerTool,
} from './paths.js';
import { asProfile, POLY_PROFILE, pruneProfile } from './profile.js';
import {
  configuredWorkspace,
  cudaLibFilesFor,
  cudaRuntimeAvailable,
  libDirsFor,
  polyDataRoot,
  pythonFor,
  samePath,
  workspaceMissingMarkers,
  workspaceReady,
} from './settings.js';
import { POLY_SETUP } from './setup.js';
import { polyTuneCandidates } from './tune.js';
import { ENGINE_ID, FRONT_END_ASSET_ID } from './types.js';
import { isSelfProjector, resolveProjector } from './vision.js';

function modelsRoot(): string | undefined {
  try {
    return polyHost().modelsDir();
  } catch {
    return undefined;
  }
}

function setupRefusal(reason: string, needsSetup = true): EngineServeVerdict {
  return {
    serves: false,
    family: true,
    ...(needsSetup ? { needsSetup: true } : {}),
    code: 'front-end-required',
    part: { asset: FRONT_END_ASSET_ID, name: 'terminal', label: PART_FRONT_END },
    reason,
  };
}

function serves({ modelPath, meta, profile }: EngineServeInput): EngineServeVerdict {
  if (!isGguf(modelPath)) {
    return { serves: false, family: false, reason: 'PolyStrata loads GGUF checkpoints; this file is not one.' };
  }
  if (!meta || meta.ok === false) {
    return {
      serves: false,
      family: false,
      reason: `this file's GGUF header could not be read${meta?.reason ? ` (${meta.reason})` : ''}; check that it is shard 1 of the model`,
    };
  }
  const workspace = configuredWorkspace();
  const arches = supportedArches(workspace?.dir);
  const arch = meta.arch ?? '';
  if (!arch || !arches.has(arch)) {
    return {
      serves: false,
      family: false,
      reason:
        `this engine has no code path for GGUF architecture '${arch || 'unknown'}'; ` +
        `supported architectures: ${[...arches].join(', ')}.`,
    };
  }
  if ((meta.experts ?? 0) <= 0) {
    return {
      serves: false,
      family: true,
      reason: 'PolyStrata only serves mixture-of-experts models, and this checkpoint declares no routed experts.',
    };
  }
  if (!workspace) {
    return setupRefusal('PolyStrata needs its Python front-end: extract a PolyStrata release and set the engine Setup workspace to its terminal folder.');
  }
  const missing = workspaceMissingMarkers(workspace.dir);
  if (missing.length > 0) {
    return setupRefusal(`the PolyStrata workspace '${workspace.dir}' is incomplete (missing ${missing.join(', ')}); point Setup at the extracted release's terminal folder.`);
  }
  if (!workspaceReady(workspace.dir)) {
    return setupRefusal(`the PolyStrata front-end at '${workspace.dir}' has no virtualenv or install record; reinstall the Python front-end from the engine card.`);
  }
  const python = pythonFor(workspace.dir);
  if (!python || !python.exists) {
    return setupRefusal(`the PolyStrata Python interpreter '${python?.cmd ?? ''}' was not found; set it in Setup (blank uses the workspace .venv).`);
  }
  try {
    const missingFiles = missingShards(modelPath);
    if (missingFiles.length > 0) {
      const shard2 = expectedShard2(modelPath);
      const onlyShard2 = missingFiles.length === 1 && shard2 !== null && samePath(missingFiles[0], shard2);
      const source = onlyShard2 ? sharedShardSource(modelPath) : null;
      return {
        serves: false,
        family: true,
        ...(source ? { buildable: true } : { needsSetup: true }),
        reason: source
          ? 'the shared second shard has not been linked beside this model yet; run Prepare for it.'
          : `missing split shard(s): ${missingFiles.map((file) => path.basename(file)).join(', ')}.`,
      };
    }
    const layout = readPolyLayout(modelPath);
    if (layout?.mixedGateUp) {
      return {
        serves: false,
        family: true,
        reason:
          `this GGUF mixes quantization types on ffn_gate_exps (${layout.mixedGateUp.gateType}) ` +
          `and ffn_up_exps (${layout.mixedGateUp.upType}) at block ${layout.mixedGateUp.block}, which strata-poly cannot load.`,
      };
    }
    const pack = packPaths(modelPath, polyDataRoot());
    if (!tokenizerReady(pack)) {
      return {
        serves: false,
        family: true,
        buildable: true,
        reason: 'the tokenizer pack this engine reads has not been prepared yet; run Prepare for this model.',
      };
    }
    const projector = resolveProjector(modelPath, asProfile(profile).mmproj, modelsRoot());
    return {
      serves: true,
      family: true,
      ...(projector?.exists ? { capabilities: ['vision'] } : {}),
    };
  } catch (err) {
    return {
      serves: false,
      family: true,
      needsSetup: true,
      reason: `the PolyStrata data folder could not be resolved: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function build(input: EngineBuildInput): Promise<EngineSpawnSpec[] | EngineBuildRefusal> {
  const workspace = configuredWorkspace();
  if (!workspace) {
    return { error: 'PolyStrata is not configured: set the engine Setup workspace to the PolyStrata terminal folder.', code: 'front-end-required' };
  }
  const missing = workspaceMissingMarkers(workspace.dir);
  if (missing.length > 0) {
    return { error: `the PolyStrata workspace '${workspace.dir}' is missing ${missing.join(', ')}.`, code: 'front-end-required' };
  }
  const python = pythonFor(workspace.dir);
  if (!python || !python.exists) {
    return { error: `the Python interpreter '${python?.cmd ?? ''}' was not found; set it in Setup.`, code: 'python-missing' };
  }
  const tool = tokenizerTool(workspace.dir);
  if (!fs.existsSync(tool)) {
    return { error: `the vendor tokenizer tool '${tool}' is missing; update the PolyStrata folder.`, code: 'front-end-required' };
  }
  const pack = packPaths(input.modelPath, polyDataRoot());
  const env = { PYTHONPATH: workspace.dir, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' };
  const steps: EngineSpawnSpec[] = [];
  const expected = expectedShard2(input.modelPath);
  if (expected && !fs.existsSync(expected)) {
    const source = sharedShardSource(input.modelPath);
    if (!source) {
      return { error: 'the second shard this split needs is missing; reinstall the model from the catalog.', code: 'shard-missing' };
    }
    const linkScript = [
      'import os, pathlib, shutil, sys',
      'src = pathlib.Path(sys.argv[1]); dst = pathlib.Path(sys.argv[2])',
      'if dst.exists(): raise SystemExit(0)',
      'if not src.is_file(): raise SystemExit("shared shard missing: " + str(src))',
      'dst.parent.mkdir(parents=True, exist_ok=True)',
      'try: os.link(src, dst)',
      'except OSError: shutil.copyfile(src, dst)',
    ].join('\n');
    steps.push({
      key: `${input.jobId}#shard2`,
      cmd: python.cmd,
      args: ['-c', linkScript, source, expected],
      cwd: workspace.dir,
      aux: false,
      name: 'shared shard',
      env,
      network: false,
      skipIf: () => fs.existsSync(expected),
    });
  }
  if (!tokenizerReady(pack)) {
    fs.mkdirSync(pack.packDir, { recursive: true });
    steps.push({
      key: `${input.jobId}#tokenizer`,
      cmd: python.cmd,
      args: [tool, '--gguf', input.modelPath, '--out', pack.packDir],
      cwd: workspace.dir,
      aux: false,
      name: 'tokenizer',
      env,
      network: false,
      skipIf: () => tokenizerReady(pack),
    });
  }
  if (steps.length === 0) return { error: 'the tokenizer pack and the shared shard are already prepared', code: 'nothing-to-do' };
  return steps;
}

async function spawnPlan(facts: EngineRunFacts): Promise<EngineSpawnSpec[] | { error: string }> {
  const workspace = configuredWorkspace();
  if (!workspace) {
    return { error: 'PolyStrata is not configured: open the engine Setup and point the workspace at the PolyStrata terminal folder.' };
  }
  const missing = workspaceMissingMarkers(workspace.dir);
  if (missing.length > 0) {
    return { error: `the PolyStrata workspace '${workspace.dir}' is incomplete (missing ${missing.join(', ')}).` };
  }
  if (!workspaceReady(workspace.dir)) {
    return { error: `the PolyStrata front-end at '${workspace.dir}' has no virtualenv or install record; reinstall it from the engine card.` };
  }
  const python = pythonFor(workspace.dir);
  if (!python || !python.exists) {
    return { error: `the PolyStrata Python interpreter '${python?.cmd ?? ''}' was not found; set it in Setup.` };
  }
  const engineDir = path.dirname(facts.binary);
  const buildMeta = readBuildMeta(engineDir);
  const backend = backendForTarget(facts.target, process.platform, buildMeta);
  if (backend === 'cuda' && !cudaRuntimeAvailable(workspace.dir, engineDir)) {
    const lib = cudaLibFilesFor(buildMeta?.cudaMajor ?? 13)[0];
    return {
      error:
        `the CUDA runtime this build links (${lib}) is not installed: the engine archive carries no CUDA libraries ` +
        "and the Python front-end has none. Reinstall the Python front-end from the engine card - its install brings " +
        "NVIDIA's cuBLAS and CUDA runtime wheels into the front-end venv - then start the model again.",
    };
  }
  const missingFiles = missingShards(facts.modelPath);
  if (missingFiles.length > 0) {
    const shard2 = expectedShard2(facts.modelPath);
    const onlyShard2 = missingFiles.length === 1 && shard2 !== null && samePath(missingFiles[0], shard2);
    if (onlyShard2 && sharedShardSource(facts.modelPath)) {
      return { error: 'the shared second shard is not linked beside this model; run Prepare for it, then start it again.' };
    }
    return {
      error: `missing split shard(s): ${missingFiles.map((file) => path.basename(file)).join(', ')}; restore the model files before starting.`,
    };
  }
  const dataRoot = polyDataRoot();
  const pack = packPaths(facts.modelPath, dataRoot);
  if (!tokenizerReady(pack)) {
    return { error: 'the tokenizer pack is not prepared; run Prepare for this model, then start it again.' };
  }
  const layout = readPolyLayout(facts.modelPath);
  if (layout?.mixedGateUp) {
    return {
      error:
        `this GGUF mixes quantization types on ffn_gate_exps (${layout.mixedGateUp.gateType}) ` +
        `and ffn_up_exps (${layout.mixedGateUp.upType}) at block ${layout.mixedGateUp.block}, which strata-poly cannot load.`,
    };
  }
  const profile = asProfile(facts.profile);
  const hit = findCatalogModel(facts.modelPath);
  const meta = polyHost().readGgufMeta(facts.modelPath);
  const family = resolveFamily({ modelPath: facts.modelPath, meta });
  const arch = resolveModelArch({ arch: meta?.arch ?? layout?.arch, family });
  const libDirs = libDirsFor(workspace.dir, engineDir);
  const [gpuHw, binaryCaps] = await Promise.all([
    probeGpuHardware(backend),
    probeBinaryCapabilities(facts.binary, libDirs),
  ]);
  const machine = resolveMachineContext({
    target: facts.target,
    vramMb: facts.vramMb,
    binary: facts.binary,
    buildMeta,
    gpuHw,
  });

  const projectorCandidates = facts.projectorMatch?.candidates?.[ENGINE_ID] ?? [];
  const projector = resolveProjector(
    facts.modelPath,
    profile.mmproj,
    modelsRoot(),
    projectorCandidates.map((candidate) => candidate.filePath),
  );
  if (profile.mmproj && projector && !projector.exists) {
    return { error: `the vision projector '${projector.path}' set in this model's profile does not exist.` };
  }
  if (isSelfProjector(projector, facts.modelPath)) {
    return {
      error:
        `the vision projector '${projector?.path}' set in this model's profile is the model file itself. ` +
        'Pin the projector GGUF (e.g. mmproj-F16.gguf) instead, or leave the field blank to scan beside the weights.',
    };
  }
  const usableProjector = projector?.exists ? projector : null;
  const layers = layout?.layers ?? meta?.layers;
  const experts = layout?.experts ?? meta?.experts;
  const budgetSource = polyBudgetSource(facts.modelPath);
  const effectiveFamily = family ?? budgetSource?.family;
  const besideGb = hit?.model.vramBesideGb ?? budgetSource?.model.vramBesideGb;
  const visionOnGpu = Boolean(usableProjector) && effectiveVisionOnGpu({
    besideGb,
    arch,
    family: effectiveFamily,
    layers,
    experts,
    vramMb: facts.vramMb,
    choice: profile.visionDevice,
    machine,
  });
  const launchBudget = polyLaunchBudget({
    model: budgetSource?.model,
    family: budgetSource?.family,
    ctx: facts.ctx,
    ...(facts.vramMb != null ? { vramMb: facts.vramMb } : {}),
    visionOnGpu,
  });
  seedExpertProfile({
    workspace: workspace.dir,
    pack,
    profileName: hit?.model.profile,
    engineDir,
    arch,
    layers,
    experts,
    preview: facts.preview === true,
  });
  const run = runConfigFor({
    binary: facts.binary,
    modelPath: facts.modelPath,
    arch,
    family,
    profile,
    ctx: facts.ctx,
    port: facts.port,
    host: facts.host,
    servedName: facts.servedName,
    target: facts.target,
    workspace: workspace.dir,
    dataRoot,
    pack,
    projector: usableProjector,
    visionDevice: profile.visionDevice,
    headroom: facts.options.headroom,
    extraArgs: facts.options.extraArgs,
    threads: profile.threads ?? await hybridThreads(),
    ramGb: hit?.model.ramGb,
    ramBytes: facts.ramBytes,
    ramAvailableBytes: facts.ramAvailableBytes,
    pleBytes: layout?.pleBytes,
    ramExpertsBytes: launchBudget?.ramBytes,
    storageMedia: facts.storage?.media,
    vramMb: facts.vramMb,
    besideGb,
    layers,
    experts,
    machine,
    binaryCaps,
  });
  const env: Record<string, string> = {
    PYTHONPATH: workspace.dir,
    PYTHONUTF8: '1',
    PYTHONIOENCODING: 'utf-8',
  };
  const pleMode = effectivePleMode({
    arch,
    pleBytes: layout?.pleBytes,
    choice: profile.pleMode,
    extraArgs: facts.options.extraArgs,
    ramBytes: facts.ramBytes,
    ramAvailableBytes: facts.ramAvailableBytes,
    ramExpertsBytes: launchBudget?.ramBytes,
    storageMedia: facts.storage?.media,
  });
  if (!process.env.STRATA_PLE_DIRECT && pleMode !== null) {
    if (pleMode === 'auto') {
      env.STRATA_PLE_DIRECT = 'auto';
    } else if (pleMode === 'direct' && !(binaryCaps?.probed ? binaryCaps.flags.has('--ple-direct') : true)) {
      env.STRATA_PLE_DIRECT = '1';
    } else if (pleMode === 'mmap' && !(binaryCaps?.probed ? binaryCaps.flags.has('--ple-mmap') : true)) {
      env.STRATA_PLE_DIRECT = '0';
    }
  }
  const serverArgs = [
    serverScript(workspace.dir),
    '--engine',
    'strata',
    '--config',
    run.configPath,
    '--port',
    String(facts.port),
  ];
  const hostBind = facts.host?.trim();
  if (hostBind && hostBind !== '127.0.0.1') {
    serverArgs.push('--host', hostBind);
  }
  const spec: EngineSpawnSpec = {
    key: facts.runId,
    cmd: python.cmd,
    args: serverArgs,
    cwd: workspace.dir,
    aux: false,
    name: 'poly-strata',
    port: facts.port,
    env,
    network: false,
  };
  if (facts.preview) {
    spec.derived = [{ path: run.configPath, content: run.content }];
    return [spec];
  }
  fs.mkdirSync(path.dirname(run.configPath), { recursive: true });
  fs.mkdirSync(path.dirname(run.logPath), { recursive: true });
  fs.writeFileSync(run.configPath, run.content, 'utf8');
  return [spec];
}

// ---- drafter facts on disk -------------------------------------------------

const DRAFT_NOISE = /^(q\d.*|iq\d.*|gguf|safetensors|imatrix|hf|of|mtp|dflash2|mix|model|draft|\d{4,})$/;
const SIZE_TOKEN = /^\d+b$/;

function familyTokens(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length >= 2 && !DRAFT_NOISE.test(token));
}

function sameNameFamily(modelName: string, fileName: string): boolean {
  const mine = familyTokens(modelName);
  const theirs = familyTokens(fileName);
  const mineSizes = mine.filter((token) => SIZE_TOKEN.test(token));
  const theirSizes = theirs.filter((token) => SIZE_TOKEN.test(token));
  if (mineSizes.length > 0 && theirSizes.length > 0 && !theirSizes.some((token) => mineSizes.includes(token))) return false;
  const have = new Set(mine);
  return theirs.filter((token) => have.has(token)).length >= 2;
}

function draftArtefactDirs(modelPath: string): string[] {
  let root: string | undefined;
  try {
    root = path.resolve(polyHost().modelsDir());
  } catch {
    root = undefined;
  }
  const dirs: string[] = [];
  let dir = path.dirname(path.resolve(modelPath));
  const maxHops = root ? 4 : 2;
  for (let hop = 0; hop < maxHops; hop += 1) {
    if (root && dir !== root && !dir.startsWith(root + path.sep)) break;
    dirs.push(dir);
    if (root && dir === root) break;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return dirs;
}

function draftArtefactsFor(modelPath: string): EngineDraftChoice[] {
  const self = path.resolve(modelPath);
  const modelName = path.basename(self, path.extname(self));
  const out: EngineDraftChoice[] = [];
  const seen = new Set<string>([self]);
  for (const dir of draftArtefactDirs(self)) {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (out.length >= 8) return out;
      if (!entry.isFile()) continue;
      const lower = entry.name.toLowerCase();
      const kind = lower.endsWith('.safetensors') && lower.includes('dflash2')
        ? 'dflash2'
        : lower.endsWith('.gguf') && /^mtp[-_.]/i.test(entry.name)
          ? 'mtp'
          : null;
      if (!kind) continue;
      const abs = path.resolve(dir, entry.name);
      if (seen.has(abs)) continue;
      seen.add(abs);
      if (!sameNameFamily(modelName, entry.name)) continue;
      out.push({ value: kind, filePath: abs, source: 'artifact', label: kind === 'mtp' ? 'MTP' : 'DFlash2' });
    }
  }
  return out;
}

export const POLY_RUNTIME: EngineRuntime = {
  placement: 'engine',
  estimateResources: async ({ modelPath, profile, ctx, vramMb, ramBytes, binary, projectorMatch, target, meta }) => {
    const source = polyBudgetSource(modelPath);
    if (!source) return null;
    const buildMeta = binary ? readBuildMeta(path.dirname(binary)) : null;
    const backend = backendForTarget(target, process.platform, buildMeta);
    let gpuHw = null;
    try {
      const ws = configuredWorkspace();
      const libDirs = binary && ws ? libDirsFor(ws.dir, path.dirname(binary)) : [];
      const [hw] = await Promise.all([
        probeGpuHardware(backend),
        binary ? probeBinaryCapabilities(binary, libDirs) : Promise.resolve(null),
      ]);
      gpuHw = hw;
    } catch {
      gpuHw = null;
    }
    const machine = resolveMachineContext({ target, vramMb, ramBytes, binary, buildMeta, gpuHw });
    let visionOnGpu = false;
    try {
      const candidates = projectorMatch?.candidates?.[ENGINE_ID] ?? [];
      const polyProfile = asProfile(profile);
      const projector = resolveProjector(
        modelPath,
        polyProfile.mmproj,
        modelsRoot(),
        candidates.map((candidate) => candidate.filePath),
      );
      visionOnGpu = Boolean(projector?.exists) && effectiveVisionOnGpu({
        besideGb: source.model.vramBesideGb,
        arch: source.arch ?? meta?.arch,
        family: source.family,
        layers: source.layers ?? meta?.layers,
        experts: source.experts ?? meta?.experts,
        vramMb,
        choice: polyProfile.visionDevice,
        machine,
      });
    } catch {
      visionOnGpu = false;
    }
    const budget = polyLaunchBudget({
      model: source.model,
      family: source.family,
      ctx,
      ...(vramMb != null ? { vramMb } : {}),
      visionOnGpu,
    });
    return budget ? { vramBytes: budget.vramBytes, detail: ESTIMATE_DETAIL } : null;
  },
  accepts: { ngl: false, kv: false, spec: true, vision: true, resources: true },
  acceptsFor: () => ({ ngl: false, kv: false, spec: true, vision: true, resources: true }),
  recommendLaunch: async (input) => {
    const headroom = input.mode === 'balanced';
    const source = polyBudgetSource(input.modelPath);
    const layout = readPolyLayout(input.modelPath);
    const family = resolveFamily({ modelPath: input.modelPath, meta: input.meta }) ?? source?.family;
    const arch = resolveModelArch({
      arch: input.meta?.arch ?? layout?.arch ?? source?.arch,
      family,
    });
    const buildMeta = readBuildMeta(input.binary);
    let gpuHw = null;
    try {
      gpuHw = await probeGpuHardware(input.target);
    } catch {
      gpuHw = null;
    }
    const machine = resolveMachineContext({
      target: input.target,
      vramMb: input.vramMb,
      ramBytes: input.ramBytes,
      binary: input.binary,
      buildMeta,
      gpuHw,
    });
    const ceiling = input.meta?.maxCtx && input.meta.maxCtx >= 256 ? input.meta.maxCtx : undefined;
    let defaultCtx = 32768;
    try {
      defaultCtx = polyHost().defaultCtx();
    } catch {
      defaultCtx = 32768;
    }
    // Scale context to VRAM tier: modest VRAM caps at 16K in balanced mode.
    let targetCtx = defaultCtx;
    if (input.vramMb != null && input.vramMb > 0 && input.vramMb <= 12 * 1024 && headroom) {
      targetCtx = Math.min(targetCtx, 16384);
    } else if (input.mode === 'performance' && input.vramMb != null && input.vramMb >= 24 * 1024) {
      targetCtx = Math.max(targetCtx, 32768);
    }
    const ctx = ceiling ? Math.min(targetCtx, ceiling) : targetCtx;

    const prev = asProfile(input.profile);
    const profile: Record<string, unknown> = {
      drafting: 'auto',
      conversationCacheMib: 'auto',
    };
    if (prev.draftModel) profile.draftModel = prev.draftModel;
    if (prev.mmproj && prev.mmproj !== 'off') profile.mmproj = prev.mmproj;

    // KV precision: respect actual binary capabilities; pick quantized KV when VRAM is tight or balanced.
    const binaryCaps = cachedBinaryCapabilities(input.binary);
    const kvOpts = kvOptionsForArch(arch, binaryCaps);
    const quantKv = kvOpts.find((opt) => opt !== 'fp16' && opt !== 'auto');
    if (input.mode === 'performance' && input.vramMb != null && input.vramMb >= 24 * 1024 && kvOpts.includes('fp16')) {
      profile.kv = 'fp16';
    } else if (quantKv) {
      profile.kv = quantKv;
    } else {
      const effKv = effectiveKvType(arch, undefined, binaryCaps);
      if (effKv) profile.kv = effKv;
    }

    // PLE I/O mode: avoid direct I/O on HDD/network; let arch-adapter choose optimal mode otherwise.
    if (ARCH_SPECS[arch]?.hasPle) {
      const storageMedia = input.storage?.media;
      const ple = storageMedia === 'hdd' || storageMedia === 'network'
        ? 'mmap'
        : effectivePleMode({
            arch,
            ramGb: source?.model.ramGb,
            ramBytes: input.ramBytes,
            storageMedia,
          });
      if (ple === 'direct' || ple === 'mmap') profile.pleMode = ple;
    }

    // Vision encoder placement when a projector exists.
    let hasProjector = false;
    try {
      const candidates = input.projectorMatch?.candidates?.[ENGINE_ID] ?? [];
      const projector = resolveProjector(
        input.modelPath,
        prev.mmproj === 'off' ? undefined : prev.mmproj,
        input.modelsRoot ?? modelsRoot(),
        candidates.map((c) => c.filePath),
      );
      hasProjector = Boolean(projector?.exists);
    } catch {
      hasProjector = false;
    }
    if (hasProjector) {
      const visionGpu = effectiveVisionOnGpu({
        besideGb: source?.model.vramBesideGb,
        arch: source?.arch ?? input.meta?.arch,
        family: source?.family,
        layers: source?.layers ?? input.meta?.layers,
        experts: source?.experts ?? input.meta?.experts,
        vramMb: input.vramMb,
        machine,
      });
      profile.visionDevice = visionGpu ? 'gpu' : 'cpu';
    }

    if (input.mode === 'performance') {
      profile.promptBatch = true;
    }
    const threads = hybridThreads();
    if (threads != null && threads > 0) {
      profile.threads = threads;
    }

    const ctxLabel = ctx >= 1024 ? `${Math.round(ctx / 1024)}K` : String(ctx);
    const zhParts = [`${ctxLabel} 上下文`];
    const enParts = [`${ctxLabel} ctx`];
    if (profile.kv) {
      zhParts.push(`${String(profile.kv).toUpperCase()} KV`);
      enParts.push(`${String(profile.kv).toUpperCase()} KV`);
    }
    if (profile.pleMode) {
      zhParts.push(`PLE ${profile.pleMode}`);
      enParts.push(`PLE ${profile.pleMode}`);
    }
    if (profile.visionDevice) {
      zhParts.push(`视觉 ${String(profile.visionDevice).toUpperCase()}`);
      enParts.push(`Vision ${String(profile.visionDevice).toUpperCase()}`);
    }
    if (profile.promptBatch) {
      zhParts.push('Prompt 批处理');
      enParts.push('Prompt batch');
    }
    return {
      options: { ctx, headroom, extraArgs: [] },
      profile,
      summary: {
        'zh-CN': zhParts.join(' · '),
        'en-US': enParts.join(' · '),
      },
    };
  },
  tune: { candidates: polyTuneCandidates },
  profile: POLY_PROFILE,
  pruneProfile,
  serves,
  draftChoices: ({ filePath, meta }) => [
    ...(meta?.hasNextn ? [{ value: 'mtp', source: 'builtin' as const, label: 'MTP' }] : []),
    ...draftArtefactsFor(filePath),
  ],
  inspectDraftFile: ({ filePath }) => {
    const abs = path.resolve(filePath);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(abs);
    } catch {
      return { ok: false as const, code: 'drafter-missing', error: `the drafter '${filePath}' is not on disk` };
    }
    if (!stat.isFile()) {
      return { ok: false as const, code: 'drafter-not-a-file', error: 'pick a drafter file, not a folder' };
    }
    const lower = abs.toLowerCase();
    if (!lower.endsWith('.gguf') && !lower.endsWith('.safetensors')) {
      return {
        ok: false as const,
        code: 'drafter-unsupported',
        error: 'PolyStrata reads MTP sidecar .gguf files and DFlash2 .safetensors packs as drafters',
      };
    }
    return {
      ok: true as const,
      patch: { drafting: null, draftModel: abs },
      label: lower.endsWith('.safetensors') ? 'DFlash2' : 'MTP',
    };
  },
  projectorChoices: ({ filePath, companions, modelsRoot }) => {
    const out: Array<{ filePath: string; source: 'model' | 'scan' }> = [];
    const seen = new Set<string>();
    const push = (file: string, source: 'model' | 'scan') => {
      const abs = path.resolve(file);
      if (seen.has(abs)) return;
      seen.add(abs);
      out.push({ filePath: abs, source });
    };
    for (const companion of companions) push(companion, 'model');
    try {
      const found = resolveProjector(filePath, undefined, modelsRoot);
      if (found) push(found.path, 'scan');
    } catch {
      // No sibling scan possible; companions still return.
    }
    return out;
  },
  resolveCtx: ({ requested, meta }) => {
    const chosen = Number.isFinite(requested) && requested >= 256
      ? Math.floor(requested)
      : polyHost().defaultCtx();
    const ceiling = meta?.maxCtx && meta.maxCtx >= 256 ? meta.maxCtx : undefined;
    return ceiling ? Math.min(chosen, ceiling) : chosen;
  },
  verdictStale: ({ filePath, verdict }) => {
    if (verdict.code) return false;
    try {
      const workspace = configuredWorkspace();
      if (!workspace || !workspaceReady(workspace.dir)) {
        return verdict.serves || Boolean(verdict.needsSetup);
      }
      if (!shardGroupReady(filePath)) return true;
      const pack = packPaths(filePath, polyDataRoot());
      const ready = tokenizerReady(pack);
      if (!verdict.serves && verdict.buildable && ready) return true;
      if (verdict.serves && !ready) return true;
      return false;
    } catch {
      return false;
    }
  },
  familyArches: [...POLY_ARCHES],
  archForModelType: (modelType) => {
    if (typeof modelType !== 'string') return undefined;
    const table: Record<string, string> = {
      gemma4: 'gemma4',
      lfm2_moe: 'lfm2moe',
    };
    return table[modelType.toLowerCase()];
  },
  catalog: () => POLY_CATALOG,
  setup: POLY_SETUP,
  assets: () => [frontEndAsset()],
  installAsset: installFrontEnd,
  removeAsset: removeFrontEnd,
  build,
  spawnPlan,
};
