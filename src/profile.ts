/**
 * The operator profile: launch knobs PolyStrata accepts, resolved from the
 * model's GGUF architecture, host hardware context, and binary capabilities.
 */
import type {
  EngineDeclaration,
  EngineDeclarationWarning,
  EngineFieldOption,
  EngineFieldSpec,
  EngineProfileGroup,
  EngineProfileSpec,
  EngineProfileWhere,
} from '../../../backend/src/local/engine-runtime.js';
import {
  OPTION_AUTO,
  OPTION_CACHE_AUTO,
  OPTION_CACHE_OFF,
  OPTION_FP16,
  OPTION_OFF,
  FIELD_CONVERSATION_CACHE,
  FIELD_DRAFT_MODEL,
  FIELD_DRAFTING,
  FIELD_KV,
  FIELD_KV_STREAMING,
  FIELD_MMPROJ,
  FIELD_PARALLEL,
  FIELD_PLE_MODE,
  FIELD_PROMPT_BATCH,
  FIELD_THREADS,
  FIELD_VISION_DEVICE,
  FIELD_VRAM_RESERVE,
  GROUP_DRAFTING,
  GROUP_KV,
  GROUP_PERFORMANCE,
  GROUP_VISION,
  HINT_CONVERSATION_CACHE,
  HINT_DRAFT_MODEL,
  HINT_DRAFTING,
  HINT_KV,
  HINT_KV_STREAMING,
  HINT_MMPROJ,
  HINT_PARALLEL,
  HINT_PLE_MODE,
  HINT_PROMPT_BATCH,
  HINT_THREADS,
  HINT_VISION_DEVICE,
  HINT_VRAM_RESERVE,
  OPTION_PLE_AUTO,
  OPTION_PLE_DIRECT,
  OPTION_PLE_MMAP,
  OPTION_VISION_AUTO,
  OPTION_VISION_CPU,
  OPTION_VISION_GPU,
  INFO_PLE_AUTO_MMAP_ON_HDD,
  PLACEHOLDER_THREADS,
  PROFILE_INTRO,
  WARN_PLE_DIRECT_ON_HDD,
  WARN_PLE_DIRECT_ON_NETWORK,
} from './locale.js';
import {
  ARCH_SPECS,
  archSupportsKvStreaming,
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
import {
  effectiveConversationCacheArg,
  effectiveVramReserveMib,
  engineArgs,
} from './launch.js';
import { resolveMachineContext } from './machine.js';
import { polyLaunchBudget, polyRamResident } from './memory.js';
import { packPaths } from './paths.js';
import { polyDataRoot } from './settings.js';
import { resolveProjector } from './vision.js';
import type { PolyCatalogFamily, PolyProfile } from './types.js';
import { ENGINE_ID } from './types.js';

const DEFAULT_PROFILE: PolyProfile = { drafting: 'auto', parallel: 1 };
const OFF_VALUES: Record<string, true> = { off: true, none: true, no: true, '0': true };
const KV_TYPE_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/i;
const PROFILE_KEYS: Record<string, true> = {
  drafting: true,
  draftModel: true,
  parallel: true,
  conversationCacheMib: true,
  vramReserveMib: true,
  threads: true,
  promptBatch: true,
  kvStreaming: true,
  mmproj: true,
  visionDevice: true,
  kv: true,
  pleMode: true,
};

export function pruneProfile(profile: Record<string, unknown>): string[] {
  return Object.keys(profile).filter((key) => !Object.hasOwn(PROFILE_KEYS, key));
}

export function asProfile(raw: unknown): PolyProfile {
  const normalized = normalizeProfile(raw);
  return normalized.ok ? normalized.profile : DEFAULT_PROFILE;
}

function normalizeProfile(raw: unknown): { ok: true; profile: PolyProfile } | { ok: false; code: string; error: string } {
  if (raw == null) return { ok: true, profile: { ...DEFAULT_PROFILE } };
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, code: 'profile-shape', error: 'the profile must be an object' };
  }
  const source = raw as Record<string, unknown>;
  const drafting = source.drafting === undefined ? 'auto' : source.drafting;
  if (drafting !== 'auto' && drafting !== 'mtp' && drafting !== 'dflash2' && drafting !== 'off') {
    return { ok: false, code: 'drafting', error: "drafting must be 'auto', 'mtp', 'dflash2' or 'off'" };
  }
  const profile: PolyProfile = { drafting };
  for (const key of ['draftModel', 'mmproj', 'kv'] as const) {
    const value = source[key];
    if (value === undefined || value === null || value === '') continue;
    if (typeof value !== 'string') return { ok: false, code: key, error: `${key} must be a string` };
    const trimmed = value.trim();
    if (!trimmed) continue;
    if (OFF_VALUES[trimmed.toLowerCase()]) {
      if (key === 'mmproj') profile.mmproj = 'off';
      continue;
    }
    if (key === 'kv') {
      const lower = trimmed.toLowerCase();
      if (lower === 'auto') continue;
      if (!KV_TYPE_RE.test(lower)) {
        return { ok: false, code: 'kv', error: `unsupported KV cache type '${trimmed}'` };
      }
      profile.kv = lower === 'fp4' ? 'nvfp4' : lower;
      continue;
    }
    profile[key] = trimmed;
  }
  const rawDevice = source.visionDevice;
  if (rawDevice !== undefined && rawDevice !== null && rawDevice !== '') {
    if (typeof rawDevice !== 'string') {
      return { ok: false, code: 'visionDevice', error: 'visionDevice must be a string' };
    }
    const value = rawDevice.trim().toLowerCase();
    if (value === 'auto') {
      // Unset is canonical `auto`.
    } else if (value === 'cpu' || value === 'gpu') {
      profile.visionDevice = value;
    } else {
      return { ok: false, code: 'visionDevice', error: "visionDevice must be 'auto', 'gpu' or 'cpu'" };
    }
  }
  const rawPleMode = source.pleMode;
  if (rawPleMode !== undefined && rawPleMode !== null && rawPleMode !== '') {
    if (typeof rawPleMode !== 'string') {
      return { ok: false, code: 'pleMode', error: 'pleMode must be a string' };
    }
    const value = rawPleMode.trim().toLowerCase();
    if (value === 'auto') {
      // Unset is canonical `auto`.
    } else if (value === 'direct' || value === 'mmap') {
      profile.pleMode = value;
    } else {
      return { ok: false, code: 'pleMode', error: "pleMode must be 'auto', 'direct' or 'mmap'" };
    }
  }
  const parallel = source.parallel === undefined || source.parallel === '' ? 1 : Number(source.parallel);
  if (!Number.isInteger(parallel) || parallel < 1 || parallel > 8) {
    return { ok: false, code: 'parallel', error: 'parallel must be an integer from 1 to 8' };
  }
  profile.parallel = parallel;
  const rawCache = source.conversationCacheMib;
  if (rawCache !== undefined && rawCache !== null && rawCache !== '') {
    if (typeof rawCache === 'string' && rawCache.trim().toLowerCase() === 'auto') {
      profile.conversationCacheMib = 'auto';
    } else {
      const cache = Number(rawCache);
      if (!Number.isInteger(cache) || cache < 0 || cache > 65536) {
        return { ok: false, code: 'conversationCacheMib', error: "conversationCacheMib must be 'auto' or an integer from 0 to 65536" };
      }
      profile.conversationCacheMib = cache;
    }
  }
  const reserve = source.vramReserveMib;
  if (reserve !== undefined && reserve !== null && reserve !== '') {
    const value = Number(reserve);
    if (!Number.isInteger(value) || value < 0 || value > 65536) {
      return { ok: false, code: 'vramReserveMib', error: 'vramReserveMib must be an integer from 0 to 65536' };
    }
    profile.vramReserveMib = value;
  }
  const threads = source.threads;
  if (threads !== undefined && threads !== null && threads !== '') {
    const value = Number(threads);
    if (!Number.isInteger(value) || value < 1 || value > 128) {
      return { ok: false, code: 'threads', error: 'threads must be an integer from 1 to 128' };
    }
    profile.threads = value;
  }
  for (const key of ['promptBatch', 'kvStreaming'] as const) {
    const value = source[key];
    if (value === undefined || value === null) continue;
    if (typeof value !== 'boolean') {
      return { ok: false, code: key, error: `${key} must be a boolean` };
    }
    if (value) profile[key] = true;
  }
  if (!profile.draftModel) delete profile.draftModel;
  if (!profile.mmproj) delete profile.mmproj;
  if (!profile.kv) delete profile.kv;
  if (profile.parallel === 1) delete profile.parallel;
  return { ok: true, profile };
}

function staticGroups(): EngineProfileGroup[] {
  return [
    {
      id: 'drafting',
      label: GROUP_DRAFTING,
      fields: [
        {
          key: 'drafting',
          label: FIELD_DRAFTING,
          hint: HINT_DRAFTING,
          kind: 'select',
          runPageOwned: true,
          draftFile: true,
          placeholderKey: OPTION_AUTO,
          options: [{ value: 'off', label: 'off', labelKey: OPTION_OFF }],
        },
        {
          key: 'draftModel',
          label: FIELD_DRAFT_MODEL,
          hint: HINT_DRAFT_MODEL,
          kind: 'text',
          runPageOwned: true,
          mono: true,
          picker: 'file',
          placeholder: 'D:/models/mtp-head.gguf',
        },
      ],
    },
    {
      id: 'serving',
      label: GROUP_PERFORMANCE,
      fields: [
        {
          key: 'parallel',
          label: FIELD_PARALLEL,
          hint: HINT_PARALLEL,
          kind: 'number',
          min: 1,
          max: 8,
          step: 1,
          defaultValue: 1,
        },
        {
          key: 'conversationCacheMib',
          label: FIELD_CONVERSATION_CACHE,
          hint: HINT_CONVERSATION_CACHE,
          kind: 'select',
          customizable: true,
          placeholder: '4096',
          defaultValue: 'auto',
          options: [
            { value: 'auto', label: 'Automatic', labelKey: OPTION_CACHE_AUTO },
            { value: '0', label: 'off', labelKey: OPTION_CACHE_OFF },
          ],
        },
        {
          key: 'vramReserveMib',
          label: FIELD_VRAM_RESERVE,
          hint: HINT_VRAM_RESERVE,
          kind: 'number',
          min: 0,
          max: 65536,
          step: 64,
          placeholder: '700',
        },
        {
          key: 'threads',
          label: FIELD_THREADS,
          hint: HINT_THREADS,
          kind: 'number',
          min: 1,
          max: 128,
          step: 1,
          placeholderKey: PLACEHOLDER_THREADS,
        },
        {
          key: 'promptBatch',
          label: FIELD_PROMPT_BATCH,
          hint: HINT_PROMPT_BATCH,
          kind: 'boolean',
        },
      ],
    },
  ];
}

function familyForWhere(where: EngineProfileWhere | undefined): PolyCatalogFamily | undefined {
  if (!where) return undefined;
  return resolveFamily({ modelPath: where.modelPath, meta: where.meta });
}

function fieldsFor(where: EngineProfileWhere): EngineProfileGroup[] {
  const family = familyForWhere(where);
  const layout = where.modelPath && !where.meta?.arch ? readPolyLayout(where.modelPath) : null;
  const arch = resolveModelArch({ arch: where.meta?.arch ?? layout?.arch, family });
  const machine = resolveMachineContext({
    target: where.target,
    vramMb: where.vramMb,
    ramBytes: where.ramBytes,
    binary: where.binary,
  });
  const binaryCaps = cachedBinaryCapabilities(where.binary);
  const groups = staticGroups();
  if (arch && ARCH_SPECS[arch]?.hasPleSupport && layout?.pleBytes !== 0) {
    const serving = groups.find((group) => group.id === 'serving');
    if (serving) {
      serving.fields.push({
        key: 'pleMode',
        label: FIELD_PLE_MODE,
        hint: HINT_PLE_MODE,
        kind: 'select',
        defaultValue: 'auto',
        options: [
          { value: 'auto', label: 'Automatic', labelKey: OPTION_PLE_AUTO },
          { value: 'direct', label: 'Direct SSD read', labelKey: OPTION_PLE_DIRECT },
          { value: 'mmap', label: 'RAM mmap', labelKey: OPTION_PLE_MMAP },
        ],
      });
    }
  }

  groups.push({
    id: 'vision',
    label: GROUP_VISION,
    fields: [
      {
        key: 'mmproj',
        label: FIELD_MMPROJ,
        hint: HINT_MMPROJ,
        kind: 'text',
        mono: true,
        picker: 'file',
        runPageOwned: true,
        placeholder: '<beside the weights>/mmproj-F16.gguf',
      },
      {
        key: 'visionDevice',
        label: FIELD_VISION_DEVICE,
        hint: HINT_VISION_DEVICE,
        kind: 'select',
        defaultValue: 'auto',
        options: [
          { value: 'auto', label: 'Automatic', labelKey: OPTION_VISION_AUTO },
          { value: 'gpu', label: 'GPU', labelKey: OPTION_VISION_GPU },
          { value: 'cpu', label: 'CPU', labelKey: OPTION_VISION_CPU },
        ],
      },
    ],
  });

  const kvOptions = kvOptionsForArch({ arch, family, machine, binaryCaps });
  const kvFields: EngineFieldSpec[] = [];
  if (kvOptions.length > 0) {
    const options: EngineFieldOption[] = [
      { value: 'fp16', label: 'fp16', labelKey: OPTION_FP16 },
      ...kvOptions.map((value) => ({ value, label: value })),
    ];
    kvFields.push({
      key: 'kv',
      label: FIELD_KV,
      hint: HINT_KV,
      kind: 'select',
      defaultValue: 'fp16',
      options,
    });
  }
  if (archSupportsKvStreaming({ arch, family, binaryCaps })) {
    kvFields.push({
      key: 'kvStreaming',
      label: FIELD_KV_STREAMING,
      hint: HINT_KV_STREAMING,
      kind: 'boolean',
    });
  }
  if (kvFields.length > 0) groups.push({ id: 'kv', label: GROUP_KV, fields: kvFields });
  return groups;
}

export const POLY_PROFILE: EngineProfileSpec = {
  intro: PROFILE_INTRO,
  groups: staticGroups(),
  fieldsFor,
  normalize: normalizeProfile,
  paths: (raw) => {
    const profile = asProfile(raw);
    const files = [profile.draftModel];
    if (profile.mmproj && profile.mmproj !== 'off') files.push(profile.mmproj);
    return files.filter((value): value is string => Boolean(value));
  },
  describe: (raw, ctx, _kvCacheQ8, where): EngineDeclaration => {
    const profile = asProfile(raw);
    const family = familyForWhere(where);
    const hit = where?.modelPath ? findCatalogModel(where.modelPath) : undefined;
    const budgetSource = polyBudgetSource(where?.modelPath);
    const visionFamily = budgetSource?.family ?? family;
    const arch = resolveModelArch({
      arch: where?.meta?.arch ?? budgetSource?.arch,
      family: visionFamily,
    });
    const machine = resolveMachineContext({
      target: where?.target,
      vramMb: where?.vramMb,
      ramBytes: where?.ramBytes,
      binary: where?.binary,
    });
    const binaryCaps = cachedBinaryCapabilities(where?.binary);

    let profilePath = '<expert-profile>';
    try {
      if (where?.modelPath) profilePath = packPaths(where.modelPath, polyDataRoot()).profilePath;
    } catch {
      // No host (pure preview): placeholder stays legible.
    }
    let projectorPath: string | undefined;
    try {
      const candidates = where?.projectorMatch?.candidates?.[ENGINE_ID] ?? [];
      const projector = where?.modelPath
        ? resolveProjector(
            where.modelPath,
            profile.mmproj,
            polyHost().modelsDir(),
            candidates.map((candidate) => candidate.filePath),
          )
        : null;
      projectorPath = projector?.exists ? projector.path : undefined;
    } catch {
      projectorPath = undefined;
    }
    const layers = budgetSource?.layers ?? where?.meta?.layers;
    const experts = budgetSource?.experts ?? where?.meta?.experts;
    const visionOnGpu = Boolean(projectorPath) && effectiveVisionOnGpu({
      besideGb: budgetSource?.model.vramBesideGb,
      arch,
      family: visionFamily,
      layers,
      experts,
      vramMb: where?.vramMb,
      choice: profile.visionDevice,
      machine,
    });
    const budget = polyLaunchBudget({
      model: budgetSource?.model,
      family: budgetSource?.family,
      ctx,
      ...(where?.vramMb != null ? { vramMb: where.vramMb } : {}),
      visionOnGpu,
    });
    const ramResident = budget
      ? polyRamResident(budget.ramBytes, {
          ...(where?.ramBytes != null ? { ramBytes: where.ramBytes } : {}),
          ...(where?.ramAvailableBytes != null ? { ramAvailableBytes: where.ramAvailableBytes } : {}),
        })
      : undefined;
    const storageMedia = where?.storage?.media;
    const pleMode = effectivePleMode({
      arch,
      pleBytes: budgetSource?.pleBytes,
      choice: profile.pleMode,
      ramBytes: where?.ramBytes,
      ramAvailableBytes: where?.ramAvailableBytes,
      ramExpertsBytes: budget?.ramBytes,
      storageMedia,
    });
    const argv = engineArgs({
      profile,
      ctx,
      modelPath: where?.modelPath ?? '<model>',
      profilePath,
      arch,
      family: visionFamily,
      headroom: where?.headroom === true,
      extraArgs: [],
      threads: profile.threads ?? null,
      ramGb: hit?.model.ramGb,
      ramBytes: where?.ramBytes,
      ramAvailableBytes: where?.ramAvailableBytes,
      pleBytes: budgetSource?.pleBytes,
      ramExpertsBytes: budget?.ramBytes,
      storageMedia,
      vramMb: where?.vramMb,
      target: where?.target,
      machine,
      binaryCaps,
    });
    const effectiveKv = effectiveKvType({
      arch,
      family: visionFamily,
      kv: profile.kv,
      machine,
      binaryCaps,
    });
    const cacheArg = effectiveConversationCacheArg(profile, hit?.model.ramGb, where?.ramBytes);
    const reserveArg = effectiveVramReserveMib({
      profile,
      headroom: where?.headroom === true,
      vramMb: where?.vramMb,
      target: where?.target,
      machine,
    });
    const kvStreamingOn = profile.kvStreaming === true
      && archSupportsKvStreaming({ arch, family: visionFamily, binaryCaps })
      && ctx >= 65536
      && !machine.wsl;
    const features = [
      { label: 'drafting', on: profile.drafting !== 'off' },
      { label: 'draft model', on: Boolean(profile.draftModel) },
      {
        label: projectorPath
          ? `vision ${visionOnGpu ? 'GPU' : 'CPU'}`
          : 'vision off',
        on: Boolean(projectorPath),
      },
      { label: `KV ${effectiveKv}`, on: true },
      { label: `KV RAM ${kvStreamingOn ? 'on' : 'off'}`, on: kvStreamingOn },
      ...(pleMode !== null
        ? [{ label: pleMode === 'direct' ? 'PLE SSD' : pleMode === 'mmap' ? 'PLE RAM' : 'PLE auto', on: true }]
        : []),
      {
        label: cacheArg == null
          ? 'session cache off'
          : `session cache ${cacheArg === 'auto' ? 'auto' : `${cacheArg} MiB`}`,
        on: cacheArg != null,
      },
      { label: `VRAM reserve ${reserveArg ?? 'off'}`, on: reserveArg != null },
      { label: `prompt batch ${profile.promptBatch ? '2048' : 'off'}`, on: profile.promptBatch === true },
      { label: `parallel ${profile.parallel ?? 1}`, on: true },
      ...(profile.threads
        ? [{ label: `CPU threads ${profile.threads}`, on: true }]
        : []),
      ...(ramResident && ramResident.bytes > 0
        ? [{ label: `RAM ${(ramResident.bytes / 1_073_741_824).toFixed(1)} GiB`, on: ramResident.fits }]
        : []),
    ];
    const resolved: Record<string, string> = {};
    if (projectorPath) {
      resolved.mmproj = projectorPath;
      resolved.visionDevice = visionOnGpu ? 'gpu' : 'cpu';
    }
    if (pleMode === 'direct' || pleMode === 'mmap') resolved.pleMode = pleMode;
    if (reserveArg) resolved.vramReserveMib = reserveArg;
    if (cacheArg) resolved.conversationCacheMib = cacheArg;
    const warnings: EngineDeclarationWarning[] = [];
    if (arch && ARCH_SPECS[arch]?.hasPleSupport && budgetSource?.pleBytes !== 0) {
      if (profile.pleMode === 'direct' && (storageMedia === 'hdd' || storageMedia === 'network')) {
        warnings.push({
          code: 'ple-direct-slow-storage',
          severity: 'warning',
          message: storageMedia === 'network' ? WARN_PLE_DIRECT_ON_NETWORK : WARN_PLE_DIRECT_ON_HDD,
        });
      } else if (
        (!profile.pleMode || profile.pleMode === 'auto')
        && (storageMedia === 'hdd' || storageMedia === 'network')
      ) {
        const ramOnlyChoice = effectivePleMode({
          arch,
          pleBytes: budgetSource?.pleBytes,
          choice: 'auto',
          ramBytes: where?.ramBytes,
          ramAvailableBytes: where?.ramAvailableBytes,
          ramExpertsBytes: budget?.ramBytes,
          storageMedia: 'ssd',
        });
        if (ramOnlyChoice === 'direct') {
          warnings.push({
            code: 'ple-auto-kept-mmap-slow-storage',
            severity: 'info',
            message: INFO_PLE_AUTO_MMAP_ON_HDD,
          });
        }
      }
    }
    return {
      argv,
      features,
      ...(Object.keys(resolved).length > 0 ? { resolved } : {}),
      ...(ramResident ? { ramResident } : {}),
      ...(warnings.length > 0 ? { warnings } : {}),
    };
  },
};
