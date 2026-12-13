/**
 * Installation-level settings: the vendor's Python terminal folder, the
 * gateway's data folder, and the interpreter. These are machine facts (one per
 * engine), not per-model knobs; the run page's drawer carries the per-model
 * profile.
 */
import path from 'node:path';
import type { EngineSetupSpec } from './types.js';
import { polyHost } from './host.js';
import {
  FIELD_DATA_ROOT,
  FIELD_PYTHON,
  FIELD_WORKSPACE,
  HINT_DATA_ROOT,
  HINT_PYTHON,
  HINT_WORKSPACE,
  SETUP_INTRO,
} from './locale.js';
import { configuredWorkspace, normalizeSetupValues, pythonFor } from './settings.js';

function defaultDataRoot(): string {
  try {
    return path.join(polyHost().ocrHome(), 'poly-strata', 'data');
  } catch {
    return '';
  }
}

export const POLY_SETUP: EngineSetupSpec = {
  intro: SETUP_INTRO,
  fields: [
    {
      key: 'workspace',
      label: FIELD_WORKSPACE,
      hint: HINT_WORKSPACE,
      kind: 'text',
      mono: true,
      picker: 'directory',
      required: true,
      placeholder: 'D:/PolyStrata/terminal',
    },
    {
      key: 'dataRoot',
      label: FIELD_DATA_ROOT,
      hint: HINT_DATA_ROOT,
      kind: 'text',
      mono: true,
      picker: 'directory',
      placeholder: '<OCR home>/poly-strata/data',
    },
    {
      key: 'python',
      label: FIELD_PYTHON,
      hint: HINT_PYTHON,
      kind: 'text',
      mono: true,
      picker: 'file',
      derived: true,
      placeholder: '<workspace>/.venv/Scripts/python.exe',
    },
  ],
  normalize: (raw) => normalizeSetupValues(raw),
  resolve: () => {
    const workspace = configuredWorkspace();
    return {
      workspace: workspace?.dir ?? '',
      dataRoot: defaultDataRoot(),
      python: workspace ? (pythonFor(workspace.dir)?.cmd ?? '') : '',
    };
  },
};
