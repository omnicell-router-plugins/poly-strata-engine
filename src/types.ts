/**
 * The shapes the PolyStrata engine is built from, and the one vendor identity
 * every module shares.
 *
 * A `local-engine` package (ADR-0049 §2, package form) ships the WHOLE engine
 * surface: release table, asset match, launch gate, spawn plan, operator
 * profile, installation parts and model catalog. Core learns no engine name;
 * every core fact this module reads crosses the injected host (ADR-0049 §4).
 */
import type {
  EngineAsset,
  EngineAssetResult,
  EngineCatalog,
  EngineCatalogFamily,
  EngineCatalogLayout,
  EngineCatalogModel,
  EngineHostSdk,
  EngineProfileSpec,
  EngineRuntime,
  EngineSetupSpec,
  EngineSpawnSpec,
} from '../../../backend/src/local/engine-runtime.js';
import type { EngineDef, ResolvedRelease } from '../../../backend/src/local/engines.js';

export type {
  EngineAsset,
  EngineAssetResult,
  EngineCatalog,
  EngineCatalogFamily,
  EngineCatalogModel,
  EngineDef,
  EngineHostSdk,
  EngineProfileSpec,
  EngineRuntime,
  EngineSetupSpec,
  EngineSpawnSpec,
  ResolvedRelease,
};

/** The registry id, manifest id and settings key — one spelling. */
export const ENGINE_ID = 'poly-strata-engine';

/** The vendor's app repository (releases carry the strata-poly engine). */
export const APP_REPO = 'simplexai-labs/PolyStrata';

/** The vendor checkout's terminal directory is the Python front-end. */
export const TERMINAL_MARKERS = ['serve/server.py', 'strata_control/__init__.py', 'tools/strata_tokenizer.py'] as const;

/** The engine binary names the vendor's releases carry (strata-glm is the
 *  pre-rename spelling of the same engine). */
export const ENGINE_BINARIES = ['strata-poly', 'strata-glm'] as const;

/** The profile this engine stores per model. Every field is optional at rest;
 *  `normalizeProfile` fills the defaults the launch reads. */
export interface PolyProfile {
  /** The vendor's `drafting` mode (setup.py / `strata_control/drafting.py`):
   *  `auto` lets the engine pick per hardware, `mtp` pins the model's own
   *  draft layer (heads in the GGUF or an MTP sidecar via `--draft-model`),
   *  `dflash2` pins the fetched DFlash2 pack, `off` starts it with
   *  `--no-draft` (the vendor's `"mtp": false`). */
  drafting: 'auto' | 'mtp' | 'dflash2' | 'off';
  /** A draft model the operator points at (GGUF draft layer, or a DFlash2
   *  folder / `.safetensors`). Blank = the engine's own default. */
  draftModel?: string;
  /** Requests the server may decode at once (2–8). 1 = the vendor default. */
  parallel?: number;
  /** Conversation-cache budget: 'auto' keeps several conversations in RAM,
   *  up to 8 GiB and less when little RAM is left free once the model is
   *  loaded; 0 = off (only the last conversation kept). Unset = the vendor
   *  setup's default answer for this machine (auto when total RAM can spare
   *  8 GiB over the model's estimate). */
  conversationCacheMib?: number | 'auto';
  /** MiB the engine leaves free for other programs (`--vram-reserve-mib`);
   *  the expert cache takes that much less. Unset = the leave-room switch
   *  (700, raised to the WDDM floor on discrete Windows GPUs). */
  vramReserveMib?: number;
  /** CPU threads for the experts outside VRAM (`--threads`). Unset = the
   *  vendor's hybrid rule (only when the CPU has more E-cores than P-cores). */
  threads?: number;
  /** Read prompts in 2,048-token batches (`--prompt-batch 2048`). The vendor's
   *  setup writes it only when a card holds every expert of the size; opt-in
   *  here, where the gateway cannot weigh that. */
  promptBatch?: boolean;
  /** Keep the KV cache in RAM from a 64K context (`--kv-resident 32768`,
   *  families whose engine streams attention caches). Opt-in: the vendor never
   *  turns it on by itself (it can decode slower and leave fewer experts in
   *  VRAM at 64K+, its PR #180). */
  kvStreaming?: boolean;
  /** Vision projector override. Blank = scan beside the weights; `off` (the
   *  run page's vision switch) = never read images for this model. */
  mmproj?: string;
  /** Where the image encoder runs. `auto` (unset) follows the vendor's VRAM
   *  threshold; `cpu` or `gpu` is an operator override. A CPU execution target
   *  always runs the CPU encoder, even when `gpu` is selected. */
  visionDevice?: 'auto' | 'gpu' | 'cpu';
  /** Attention KV cache type (`q8_0`, `int8`, `fp8`, `nvfp4`, ...). Blank/fp16
   *  = the engine's own default; Flash-Next treats blank/auto as the vendor's
   *  context/VRAM-dependent default (int8 past 8K or on low VRAM, else fp16). */
  kv?: string;
  /** PLE n-gram table I/O mode for `qwen4exp`. `auto` (unset) chooses `--ple-mmap`
   *  when host RAM cleanly fits experts + PLE table and `--ple-direct` on tighter
   *  RAM; `direct` forces SSD reads (`--ple-direct`), `mmap` forces host mmap (`--ple-mmap`). */
  pleMode?: 'auto' | 'direct' | 'mmap';
}

/** One engine's installation pins (stored under `engineSetup[ENGINE_ID]`). */
export interface PolySetupValues {
  /** The PolyStrata terminal directory, or the checkout root (normalized to
   *  its `terminal/`). */
  workspace?: string;
  /** Gateway-owned tokenizer packs, configs and logs. Blank = under OCR home. */
  dataRoot?: string;
  /** The interpreter that runs `serve/server.py`. Blank = the workspace venv. */
  python?: string;
}

/** A catalog row with the vendor's seed expert profile and memory table
 *  fields, which are not part of the core catalog contract. */
export interface PolyCatalogModel extends EngineCatalogModel {
  /** `data/<name>` file the pack's expert profile starts from. */
  profile?: string;
  /** Routed-expert bytes of the file, decimal GB (`setup.py` `arena_gb`). */
  arenaGb?: number;
  /** VRAM a size takes before any expert at a 32K context, GiB (`setup.py`
   *  `vram_beside_gb`; absent = the vendor default `GLM_VRAM_BESIDE_GB`). */
  vramBesideGb?: number;
  /** The vendor's `budget` size flag (Unsloth quant tiers): unlocks the wider
   *  low-VRAM rule for Flash-Next KV and the audio/vision budget sizing. */
  budget?: boolean;
}

/** The PolyStrata catalog shape: GGUF-in-place families only. */
export interface PolyCatalogFamily
  extends Omit<EngineCatalogFamily, 'layout' | 'models'> {
  layout: Extract<EngineCatalogLayout, { kind: 'gguf-inplace' }>;
  models: PolyCatalogModel[];
  /** The engine's `--tail-skip` value for this family (a few experts outside
   *  VRAM are left out; the vendor's own measured number). */
  tailSkip?: number;
  /** The vendor's family flag: its template wraps a tool call as JSON, which
   *  the server reads with the recovery path. */
  toolCallRecovery?: boolean;
  /** VRAM one context token takes, bytes (`setup.py` `row_bytes`). */
  rowBytes?: number;
  /** VRAM the GPU image encoder holds once warm (`setup.py` `vision_vram_gb`). */
  visionVramGb?: number;
}

export interface PolyCatalog extends Omit<EngineCatalog, 'families'> {
  version: string;
  families: PolyCatalogFamily[];
}

/** The console's asset id for the Python front-end every launch goes through. */
export const FRONT_END_ASSET_ID = 'front-end';

/** The vendor source release the front-end is unpacked from. Pinned: the
 *  catalog table is generated from the same release (`gen-catalog.py`), so a
 *  source install cannot drift from the labels the console shows. The release
 *  carries no front-end archive of its own; `terminal/` IS the front-end, and
 *  its `.venv` is created here from `requirements.txt`. */
export const FRONT_END_SOURCE_TAG = 'v0.2.20-poly.14';
export const FRONT_END_SOURCE_VERSION = '0.2.20-poly.14';
export const FRONT_END_SOURCE_URL =
  `https://github.com/simplexai-labs/PolyStrata/archive/refs/tags/${FRONT_END_SOURCE_TAG}.zip`;

/** Written after the venv and its pinned packages are in place. A managed
 *  tree without it is a partial install, not a front-end. */
export const FRONT_END_MARKER = '.poly-strata-front-end.json';

/** The vendor's own CUDA wheel pins (`setup.py`: `CUDA_WHEELS`). The ready-made
 *  engine archive carries no CUDA DLLs: NVIDIA's cuBLAS and CUDA runtime are
 *  pip wheels the vendor installs into the Python that runs `serve/server.py`
 *  (`pip_cuda_libs`) before a ready-made NVIDIA engine can start. */
export const CUDA_WHEELS = ['nvidia-cublas==13.0.2.14', 'nvidia-cuda-runtime==13.0.96'] as const;

/** The library files those wheels install. The vendor's `cuda_lib_dirs()`
 *  finds them by name and hands their PARENT directories to the engine's PATH,
 *  so the scan must match files, never assume a layout: cu13 keeps them under
 *  `nvidia/cu13/bin/x86_64` (Windows) and `nvidia/cu13/lib` (Linux). */
export const CUDA_LIB_FILES = {
  win32: ['cublas64_13.dll', 'cudart64_13.dll'],
  posix: ['libcublas.so.13', 'libcudart.so.13'],
} as const;

/** The vendor's own floor (`terminal/requirements.txt`). */
export const MIN_PYTHON = [3, 10] as const;
