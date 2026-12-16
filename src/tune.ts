/**
 * PolyStrata Auto-Tune candidate generator.
 *
 * Proposes real launch variations that the gateway benchmarks via warmup + reps:
 *   1. Current/auto baseline (already resolves resource-aware PLE & vision on first launch)
 *   2. Combined resource-aware auto recovery if both PLE and vision were manually pinned away
 *   3. PLE table I/O toggle (`direct` <-> `mmap`) on PLE-bearing architectures
 *   4. Vision encoder device toggle (`cpu` <-> `gpu`) on discrete-GPU vision models
 *   5. KV cache compression toggle (`fp16` <-> preferred valid quantized KV)
 *   6. Optional drafting-off toggle (`axes.drafting === true`)
 *   7. Leave-room resource toggle (`headroom: true/false`) where applicable
 *   8. Smaller context rungs from the shared ladder (up to 6 candidates total)
 */
import type {
  EngineTuneCandidate,
  EngineTuneCandidatesInput,
} from '../../../backend/src/local/engine-runtime.js';
import {
  ARCH_SPECS,
  effectiveKvType,
  effectivePleMode,
  effectiveVisionOnGpu,
  kvOptionsForArch,
  resolveModelArch,
} from './arch-adapter.js';
import { polyBudgetSource } from './budget.js';
import { cachedBinaryCapabilities } from './capabilities.js';
import { findCatalogModel, resolveFamily } from './catalog-info.js';
import { readPolyLayout } from './gguf-layout.js';
import { polyHost } from './host.js';
import { resolveMachineContext } from './machine.js';
import { polyLaunchBudget } from './memory.js';
import { asProfile } from './profile.js';
import { ENGINE_ID } from './types.js';
import { resolveProjector } from './vision.js';

const POLY_TUNE_CTX_LADDER = [4096, 8192, 16384, 32768, 65536, 131072] as const;
const KV_ALT_ORDER = ['q8_0', 'int8', 'fp8', 'q4_0', 'nvfp4'] as const;
const MAX_CANDIDATES = 6;

function safeModelsDir(): string | undefined {
  try {
    return polyHost().modelsDir();
  } catch {
    return undefined;
  }
}

function safeDefaultCtx(): number {
  try {
    return polyHost().defaultCtx();
  } catch {
    return 32768;
  }
}

function stablePatchKey(patch: Record<string, unknown> | undefined): string {
  if (!patch) return '';
  const keys = Object.keys(patch).sort();
  if (keys.length === 0) return '';
  return JSON.stringify(keys.map((key) => [key, patch[key]]));
}

/** Propose deduplicated launch variations for Auto-Tune (up to 6). */
export function polyTuneCandidates(input: EngineTuneCandidatesInput): EngineTuneCandidate[] {
  const profile = asProfile(input.profile);
  const modelPath = input.modelPath?.trim() ?? '';
  const hit = modelPath ? findCatalogModel(modelPath) : undefined;
  const budgetSource = modelPath ? polyBudgetSource(modelPath) : undefined;
  const layout = modelPath ? readPolyLayout(modelPath) : null;
  const family = (modelPath ? resolveFamily({ modelPath, meta: input.meta }) : undefined) ?? budgetSource?.family;
  const arch = resolveModelArch({
    arch: input.meta?.arch ?? layout?.arch ?? budgetSource?.arch,
    family,
  });
  const machine = resolveMachineContext({
    target: input.target,
    vramMb: input.vramMb,
    ramBytes: input.ramBytes,
    binary: input.binary,
  });
  const binaryCaps = cachedBinaryCapabilities(input.binary);

  const ceiling = input.meta?.maxCtx && input.meta.maxCtx >= 256 ? input.meta.maxCtx : undefined;
  const rawCtx = input.ctx && input.ctx > 0 ? input.ctx : safeDefaultCtx();
  const baseCtx = ceiling ? Math.min(rawCtx, ceiling) : rawCtx;
  const baseHeadroom = input.headroom ?? true;

  let hasProjector = false;
  try {
    const projectorCandidates = input.projectorMatch?.candidates?.[ENGINE_ID] ?? [];
    const projector = modelPath
      ? resolveProjector(
          modelPath,
          profile.mmproj,
          safeModelsDir(),
          projectorCandidates.map((candidate) => candidate.filePath),
        )
      : null;
    hasProjector = Boolean(projector?.exists);
  } catch {
    hasProjector = false;
  }

  const canTuneVision = hasProjector && machine.backend !== 'cpu' && !machine.unified;
  const layers = layout?.layers ?? budgetSource?.layers ?? input.meta?.layers;
  const experts = layout?.experts ?? budgetSource?.experts ?? input.meta?.experts;
  const besideGb = hit?.model.vramBesideGb ?? budgetSource?.model.vramBesideGb;
  const autoVisionOnGpu = effectiveVisionOnGpu({
    besideGb,
    arch,
    family,
    layers,
    experts,
    vramMb: input.vramMb,
    choice: 'auto',
    machine,
  });
  const currentVisionOnGpu = effectiveVisionOnGpu({
    besideGb,
    arch,
    family,
    layers,
    experts,
    vramMb: input.vramMb,
    choice: profile.visionDevice,
    machine,
  });
  const budget = polyLaunchBudget({
    model: budgetSource?.model,
    family: budgetSource?.family,
    ctx: baseCtx,
    ...(input.vramMb != null ? { vramMb: input.vramMb } : {}),
    visionOnGpu: currentVisionOnGpu,
  });
  const storageMedia = input.storage?.media;
  const slowStorage = storageMedia === 'hdd' || storageMedia === 'network';
  const pleBytes = layout?.pleBytes ?? budgetSource?.pleBytes;
  const hasPle = Boolean(arch && ARCH_SPECS[arch]?.hasPleSupport) && (pleBytes === undefined || pleBytes > 0);
  const autoPle = hasPle
    ? effectivePleMode({
        arch,
        pleBytes,
        choice: 'auto',
        ramBytes: input.ramBytes,
        ramAvailableBytes: input.ramAvailableBytes,
        ramExpertsBytes: budget?.ramBytes,
        storageMedia,
      })
    : null;
  const currentPle = hasPle
    ? effectivePleMode({
        arch,
        pleBytes,
        choice: profile.pleMode,
        ramBytes: input.ramBytes,
        ramAvailableBytes: input.ramAvailableBytes,
        ramExpertsBytes: budget?.ramBytes,
        storageMedia,
      })
    : null;

  const kvAlts = kvOptionsForArch({ arch, family, machine, binaryCaps });
  const currentKv = effectiveKvType({ arch, family, kv: profile.kv, machine, binaryCaps });

  const out: EngineTuneCandidate[] = [];
  const seen = new Set<string>();
  const push = (candidate: EngineTuneCandidate): void => {
    if (out.length >= MAX_CANDIDATES) return;
    const ctxKey = candidate.ctx ?? baseCtx;
    const headroomKey = candidate.headroom ?? baseHeadroom;
    const key = `${ctxKey}|${headroomKey}|${stablePatchKey(candidate.patch)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(candidate);
  };

  // 1. Baseline (for first-time/auto profiles this already reflects auto PLE + vision choices).
  push({
    ctx: baseCtx,
    headroom: baseHeadroom,
    label: 'baseline',
  });

  // 2. Combined auto recovery if operator pinned BOTH PLE and vision away from auto picks.
  const autoVisionDevice = autoVisionOnGpu ? 'gpu' : 'cpu';
  const currentVisionDevice = currentVisionOnGpu ? 'gpu' : 'cpu';
  const pinnedPleAway = profile.pleMode === 'direct' || profile.pleMode === 'mmap'
    ? (autoPle === 'direct' || autoPle === 'mmap') && profile.pleMode !== autoPle
    : false;
  const pinnedVisionAway = profile.visionDevice === 'gpu' || profile.visionDevice === 'cpu'
    ? profile.visionDevice !== autoVisionDevice
    : false;
  if (hasPle && canTuneVision && (autoPle === 'direct' || autoPle === 'mmap') && pinnedPleAway && pinnedVisionAway) {
    push({
      ctx: baseCtx,
      headroom: baseHeadroom,
      patch: { pleMode: autoPle, visionDevice: autoVisionDevice },
      label: `${autoPle === 'direct' ? 'PLE SSD' : 'PLE RAM'} · vision ${autoVisionOnGpu ? 'GPU' : 'CPU'}`,
    });
  }

  // 3. PLE table I/O axis. Never propose `--ple-direct` on HDD/network shares
  //    (random seeks drop tok/s sharply), while still offering `mmap` to rescue
  //    a manually pinned `direct`.
  if (hasPle) {
    const altPle: 'direct' | 'mmap' = currentPle === 'direct' ? 'mmap' : 'direct';
    if (!(slowStorage && altPle === 'direct')) {
      push({
        ctx: baseCtx,
        headroom: baseHeadroom,
        patch: { pleMode: altPle },
        label: altPle === 'direct' ? 'PLE SSD' : 'PLE RAM',
      });
    }
  }

  // 4. Vision encoder device axis.
  if (canTuneVision) {
    const altVision: 'cpu' | 'gpu' = currentVisionDevice === 'gpu' ? 'cpu' : 'gpu';
    push({
      ctx: baseCtx,
      headroom: baseHeadroom,
      patch: { visionDevice: altVision },
      label: altVision === 'cpu' ? 'vision CPU' : 'vision GPU',
    });
  }

  // 5. KV cache axis.
  if (kvAlts.length > 0) {
    if (currentKv === 'fp16') {
      const altKv = KV_ALT_ORDER.find((fmt) => kvAlts.includes(fmt)) ?? kvAlts[0];
      if (altKv) {
        push({
          ctx: baseCtx,
          headroom: baseHeadroom,
          patch: { kv: altKv },
          label: `KV ${altKv}`,
        });
      }
    } else {
      push({
        ctx: baseCtx,
        headroom: baseHeadroom,
        patch: { kv: 'fp16' },
        label: 'KV fp16',
      });
    }
  }

  // 6. Optional drafting axis.
  if (input.axes?.drafting === true && profile.drafting !== 'off') {
    push({
      ctx: baseCtx,
      headroom: baseHeadroom,
      patch: { drafting: 'off' },
      label: 'drafting off',
    });
  }

  // 7. Resource mode toggle (when VRAM reserve wasn't fixed and backend honors headroom).
  if (machine.backend !== 'metal' && profile.vramReserveMib === undefined) {
    push({
      ctx: baseCtx,
      headroom: !baseHeadroom,
      label: baseHeadroom ? 'full performance' : 'leave room',
    });
  }

  // 8. Smaller context rungs up to capacity.
  const smallerRungs = POLY_TUNE_CTX_LADDER
    .filter((step) => step < baseCtx && (ceiling === undefined || step <= ceiling))
    .slice(-2)
    .reverse();
  for (const smaller of smallerRungs) {
    push({
      ctx: smaller,
      headroom: baseHeadroom,
      label: `${Math.round(smaller / 1024)}K ctx`,
    });
  }

  return out;
}
