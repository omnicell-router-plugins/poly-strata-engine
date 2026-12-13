/**
 * The PolyStrata runtime: gate, profile, build step and spawn plan.
 *
 * Vendor facts (the `serve/server.py` entry point, the run-config keys, the
 * `--model/--max-context/--expert-profile/--no-draft/--kv` argv, the tokenizer
 * tool and the `vocab.json` completion marker) were read from PolyStrata
 * v0.2.20-poly.14's `setup.py` and `serve/server.py`.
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
import { PART_FRONT_END } from './locale.js';
import { POLY_ARCHES, familyForArch, findCatalogModel } from './catalog-info.js';
import { hybridThreads } from './cpu.js';
import { polyHost } from './host.js';
import { POLY_CATALOG } from './catalog.js';
import { runConfigFor, seedExpertProfile } from './launch.js';
import { expectedShard2, isGguf, packPaths, serverScript, shardGroupReady, sharedShardSource, tokenizerReady, tokenizerTool } from './paths.js';
import { configuredWorkspace, cudaRuntimeAvailable, polyDataRoot, pythonFor, workspaceMissingMarkers, workspaceReady } from './settings.js';
import { POLY_SETUP } from './setup.js';
import { CUDA_LIB_FILES, FRONT_END_ASSET_ID } from './types.js';
import { frontEndAsset, installFrontEnd, removeFrontEnd } from './assets.js';
import { asProfile, POLY_PROFILE, pruneProfile } from './profile.js';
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
  const arch = meta.arch ?? '';
  if (!arch || !POLY_ARCHES.has(arch)) {
    return {
      serves: false,
      family: false,
      reason: `strata-poly has no code path for GGUF architecture '${arch || 'unknown'}'; its supported families are Qwen, Ornith, Tiel, MiniCPM-V, Gemma, GLM, DeepSeek, LFM, Inkling, Flint, Kolibri, Clover and Groot.`,
    };
  }
  if ((meta.experts ?? 0) <= 0) {
    return {
      serves: false,
      family: true,
      reason: 'PolyStrata only serves mixture-of-experts models, and this checkpoint declares no routed experts.',
    };
  }
  const workspace = configuredWorkspace();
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
    const pack = packPaths(modelPath, polyDataRoot());
    if (!shardGroupReady(modelPath)) {
      const source = sharedShardSource(modelPath);
      return {
        serves: false,
        family: true,
        ...(source ? { buildable: true } : { needsSetup: true }),
        reason: source
          ? 'the shared second shard has not been linked beside this model yet; run Prepare for it.'
          : 'the second shard this split needs is missing; reinstall the model from the catalog.',
      };
    }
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
  // The vendor's ready-made NVIDIA build links cuBLAS and the CUDA runtime
  // and ships neither; a launch without them dies at load (0xC0000135)
  // before the front-end can report anything useful. Answer with the fix.
  if (facts.target.startsWith('cuda') && !cudaRuntimeAvailable(workspace.dir, path.dirname(facts.binary))) {
    const lib = (process.platform === 'win32' ? CUDA_LIB_FILES.win32 : CUDA_LIB_FILES.posix)[0];
    return {
      error:
        `the CUDA runtime this build links (${lib}) is not installed: the engine archive carries no CUDA libraries ` +
        "and the Python front-end has none. Reinstall the Python front-end from the engine card - its install brings " +
        "NVIDIA's cuBLAS and CUDA runtime wheels into the front-end venv - then start the model again.",
    };
  }
  const dataRoot = polyDataRoot();
  const pack = packPaths(facts.modelPath, dataRoot);
  if (!tokenizerReady(pack)) {
    return { error: 'the tokenizer pack is not prepared; run Prepare for this model, then start it again.' };
  }
  if (!shardGroupReady(facts.modelPath)) {
    return { error: 'the shared second shard is not linked beside this model; run Prepare for it, then start it again.' };
  }
  const profile = asProfile(facts.profile);
  const hit = findCatalogModel(facts.modelPath);
  const meta = polyHost().readGgufMeta(facts.modelPath);
  const family = hit?.family ?? familyForArch(meta?.arch);
  const projector = resolveProjector(facts.modelPath, profile.mmproj, modelsRoot());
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
  seedExpertProfile({
    workspace: workspace.dir,
    pack,
    profileName: hit?.model.profile,
    preview: facts.preview === true,
  });
  const run = runConfigFor({
    binary: facts.binary,
    modelPath: facts.modelPath,
    family,
    profile,
    ctx: facts.ctx,
    port: facts.port,
    servedName: facts.servedName,
    target: facts.target,
    workspace: workspace.dir,
    dataRoot,
    pack,
    projector: usableProjector,
    headroom: facts.options.headroom,
    extraArgs: facts.options.extraArgs,
    threads: profile.threads ?? await hybridThreads(),
    ramGb: hit?.model.ramGb,
  });
  const env = { PYTHONPATH: workspace.dir, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' };
  const spec: EngineSpawnSpec = {
    key: facts.runId,
    cmd: python.cmd,
    args: [serverScript(workspace.dir), '--engine', 'strata', '--config', run.configPath, '--port', String(facts.port)],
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
//
// Vendor setup.py downloads its guessed drafters beside the weights: MTP
// sidecars named `mtp-<model>-<quant>.gguf` (passed to the engine as
// `--draft-model`) and DFlash2 packs named `*DFlash2*mix.safetensors`. The run
// page's drafter select offers exactly these, plus the model's own draft layer
// when the GGUF header declares one (`hasNextn` → the engine's `--mtp` path).

/** Name words that say nothing about WHICH model a drafter serves. */
const DRAFT_NOISE = /^(q\d.*|iq\d.*|gguf|safetensors|imatrix|hf|of|mtp|dflash2|mix|model|draft|\d{4,})$/;
const SIZE_TOKEN = /^\d+b$/;

function familyTokens(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length >= 2 && !DRAFT_NOISE.test(token));
}

/** Do these two file names describe the same model family? Two shared family
 *  words, and never two DIFFERENT parameter counts — a shared models folder
 *  may hold another model's drafter, and a sidecar of the wrong size drafts
 *  the wrong tokenizer. */
function sameNameFamily(modelName: string, fileName: string): boolean {
  const mine = familyTokens(modelName);
  const theirs = familyTokens(fileName);
  const mineSizes = mine.filter((token) => SIZE_TOKEN.test(token));
  const theirSizes = theirs.filter((token) => SIZE_TOKEN.test(token));
  if (mineSizes.length > 0 && theirSizes.length > 0 && !theirSizes.some((token) => mineSizes.includes(token))) return false;
  const have = new Set(mine);
  return theirs.filter((token) => have.has(token)).length >= 2;
}

/** The directories a drafter could sit in: beside the weights, then up to the
 *  gateway's models root (the vendor setup flattens its downloads there). */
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
  // `spec` = the model's own draft layer is a drafter the run page can turn
  // off (`--no-draft`). `vision` matches llama.cpp: the profile always
  // declares the run-page `mmproj` field, so the vision section exists for
  // every model; the launch writes the projector args only when one resolves.
  accepts: { ngl: false, kv: false, spec: true, vision: true, resources: true },
  acceptsFor: () => ({ ngl: false, kv: false, spec: true, vision: true, resources: true }),
  profile: POLY_PROFILE,
  pruneProfile,
  serves,
  // The drafter rows beyond the console's own Auto/Off: the model's built-in
  // draft layer when its header declares one, then the sidecars and packs the
  // vendor setup leaves on disk. Everything here launches through the profile
  // the run page writes (`drafting` + `draftModel`).
  draftChoices: ({ filePath, meta }) => [
    ...(meta?.hasNextn ? [{ value: 'mtp', source: 'builtin' as const, label: 'MTP' }] : []),
    ...draftArtefactsFor(filePath),
  ],
  // A hand-picked file becomes `draftModel` with the mode back to Auto (the
  // vendor's own launch shape: a pinned `--draft-model` beside an inferred
  // mode). `drafting: null` also clears a stored `off`, which would otherwise
  // refuse the file at start.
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
  // The files the run page's projector combobox lists: the companions the
  // model shipped with, then the same sibling scan the launch resolves — so
  // every offered row is a path this engine would actually read.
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
      // No sibling scan possible; the companions are still real files.
    }
    return out;
  },
  resolveCtx: ({ requested, meta }) => {
    // The generated config's `--max-context` IS the ctx, so the picker's value
    // wins; `auto` (0) takes the vendor's default answer (32K, the poly setup
    // menu's default). A model whose GGUF declares a smaller trained window
    // caps both: launching above it is not a bigger model, it is a broken one.
    const chosen = Number.isFinite(requested) && requested >= 256
      ? Math.floor(requested)
      : polyHost().defaultCtx();
    const ceiling = meta?.maxCtx && meta.maxCtx >= 256 ? meta.maxCtx : undefined;
    return ceiling ? Math.min(chosen, ceiling) : chosen;
  },
  verdictStale: ({ filePath, verdict }) => {
    // A code-carrying refusal comes from a short-circuit branch (the front-end
    // probe): a code names an installation fact the engines page fixes, and
    // every fix path rescans. Re-deriving here would re-run on every list call.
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


