/**
 * The operator profile: the launch knobs PolyStrata accepts, resolved from the
 * vendor catalog for the model being launched. Static groups are the same for
 * every model; the vision and KV groups exist only where the vendor's engine
 * has a code path for them.
 */
import type {
  EngineDeclaration,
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
  FIELD_PROMPT_BATCH,
  FIELD_THREADS,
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
  HINT_PROMPT_BATCH,
  HINT_THREADS,
  HINT_VRAM_RESERVE,
  PLACEHOLDER_THREADS,
  PROFILE_INTRO,
} from './locale.js';
import { familyForArch, familySupportsKvStreaming, findCatalogModel, kvOptionsForFamily } from './catalog-info.js';
import { polyHost } from './host.js';
import { engineArgs } from './launch.js';
import { packPaths } from './paths.js';
import { polyDataRoot } from './settings.js';
import { resolveProjector } from './vision.js';
import type { PolyCatalogFamily, PolyProfile } from './types.js';

const DEFAULT_PROFILE: PolyProfile = { drafting: 'auto', parallel: 1 };
const OFF_VALUES: Record<string, true> = { off: true, none: true, no: true, '0': true };
const KV_VALUES: Record<string, true> = {
  fp16: true,
  q8_0: true,
  fp8: true,
  int8: true,
  int8k: true,
  nvfp4: true,
  fp4: true,
  q4_0: true,
  k8v4: true,
};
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
  kv: true,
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
      // The run page's vision switch stores `mmproj: 'off'`; it must survive
      // as the sentinel that disables the reader — collapsing it to "unset"
      // would re-arm the sibling scan it was meant to stop.
      if (key === 'mmproj') profile.mmproj = 'off';
      continue;
    }
    if (key === 'kv' && !KV_VALUES[trimmed]) {
      return { ok: false, code: 'kv', error: `unsupported KV cache type '${trimmed}'` };
    }
    profile[key] = trimmed;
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
          // The run page renders this as the drafter section (like llama.cpp's
          // and Strata's picker), not as a drawer row. The rows come from the
          // `draftChoices` scan (MTP head / sidecars, DFlash2 packs on disk);
          // the empty choice is the vendor's own Auto and Off is always there.
          runPageOwned: true,
          // `--draft-model` takes any sidecar/pack file, scanned or not.
          draftFile: true,
          placeholderKey: OPTION_AUTO,
          options: [{ value: 'off', label: 'off', labelKey: OPTION_OFF }],
        },
        {
          key: 'draftModel',
          label: FIELD_DRAFT_MODEL,
          hint: HINT_DRAFT_MODEL,
          kind: 'text',
          // The run page's drafter section owns the pick (select row +
          // paired-file row); a drawer copy would edit the same value twice.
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
            { value: 'auto', label: 'auto', labelKey: OPTION_CACHE_AUTO },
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
  return findCatalogModel(where.modelPath)?.family
    ?? familyForArch(typeof where.meta?.arch === 'string' ? where.meta.arch : undefined);
}

function fieldsFor(where: EngineProfileWhere): EngineProfileGroup[] {
  const family = familyForWhere(where);
  const profile = asProfile(where.profile);
  const groups = staticGroups();
  // Declared for EVERY model, exactly like llama.cpp's MMPROJ_FIELD: the
  // projector is a per-launch override, a family the catalog has not met may
  // still be handed one, and a gate here made the run page's vision section
  // disappear on text-only rows while llama always shows it. The launch still
  // writes vision args only when a projector resolves.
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
        // The run page owns this one: its vision switch writes `off` here
        // and its combobox pins a path, so a second drawer row would edit
        // the same value twice.
        runPageOwned: true,
        placeholder: '<beside the weights>/mmproj-F16.gguf',
      },
    ],
  });
  const kvOptions = kvOptionsForFamily(family);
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
  if (familySupportsKvStreaming(family)) {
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
    // `off` is a switch, not a file: the manifest preflight must not stat it.
    if (profile.mmproj && profile.mmproj !== 'off') files.push(profile.mmproj);
    return files.filter((value): value is string => Boolean(value));
  },
  describe: (raw, ctx, _kvCacheQ8, where): EngineDeclaration => {
    const profile = asProfile(raw);
    const family = familyForWhere(where);
    const hit = where?.modelPath ? findCatalogModel(where.modelPath) : undefined;
    let profilePath = '<expert-profile>';
    try {
      if (where?.modelPath) profilePath = packPaths(where.modelPath, polyDataRoot()).profilePath;
    } catch {
      // No host (a pure profile preview): the placeholder is clearer than a throw.
    }
    const argv = engineArgs({
      profile,
      ctx,
      modelPath: where?.modelPath ?? '<model>',
      profilePath,
      family,
      headroom: where?.headroom === true,
      extraArgs: [],
      threads: profile.threads ?? null,
      ramGb: hit?.model.ramGb,
      ramBytes: where?.ramBytes,
    });
    let projectorPath: string | undefined;
    try {
      const projector = where?.modelPath
        ? resolveProjector(where.modelPath, profile.mmproj, polyHost().modelsDir())
        : null;
      projectorPath = projector?.exists ? projector.path : undefined;
    } catch {
      projectorPath = undefined;
    }
    const features = [
      { label: 'drafting', on: profile.drafting !== 'off' },
      { label: 'draft model', on: Boolean(profile.draftModel) },
      { label: 'vision', on: Boolean(projectorPath) },
      { label: `KV ${profile.kv ?? 'fp16'}`, on: true },
      { label: 'parallel', on: (profile.parallel ?? 1) > 1 },
    ];
    return {
      argv,
      features,
      ...(projectorPath ? { resolved: { mmproj: projectorPath } } : {}),
    };
  },
};
