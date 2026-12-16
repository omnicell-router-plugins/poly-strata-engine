/**
 * ADR-0042 environment preflight for PolyStrata (`environment()`).
 *
 * Strictly read-only local checks (never dials the network, never mutates disk,
 * never starts a daemon). Distinguishes `present` / `missing` / `outdated` /
 * `unknown`, and checks CUDA runtime libraries only when a CUDA target is
 * actually installed.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { PluginEnvironmentReport } from '../../../backend/src/plugins/types.js';
import { probePythonCandidate, pythonCandidates } from './assets.js';
import { readBuildMeta } from './capabilities.js';
import { polyHomeDir, polyHost } from './host.js';
import {
  configuredWorkspace,
  cudaLibFilesFor,
  cudaRuntimeAvailable,
  pythonFor,
  workspaceReady,
} from './settings.js';
import { ENGINE_ID, MIN_PYTHON } from './types.js';

function findCudaEngineDir(): string {
  let root: string;
  try {
    root = polyHomeDir();
  } catch {
    return '';
  }
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return '';
  }
  let fallback = '';
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(root, entry.name);
    const meta = readBuildMeta(dir);
    if (meta?.backend === 'cuda') return dir;
    if (!fallback && /cuda/i.test(entry.name)) fallback = dir;
  }
  return fallback;
}

async function probePythonReport(workspaceDir: string | undefined): Promise<PluginEnvironmentReport[]> {
  const minStr = MIN_PYTHON.join('.');
  if (workspaceDir) {
    const choice = pythonFor(workspaceDir);
    if (choice && choice.fromVenv && choice.exists) {
      const outcome = await probePythonCandidate(choice.cmd);
      if (outcome.state === 'ok' || outcome.state === 'no-venv') {
        return [{ code: 'python_runtime', status: 'present' }];
      }
      if (outcome.state === 'outdated') {
        return [{ code: 'python_runtime', status: 'outdated', params: { found: outcome.version, min: minStr } }];
      }
      return [{ code: 'python_runtime', status: outcome.state === 'missing' ? 'missing' : 'unknown' }];
    }
  }

  let missingVenv: { cmd: string; version: string } | undefined;
  let outdated: { version: string } | undefined;
  let hadUnknown = false;

  for (const candidate of pythonCandidates()) {
    const outcome = await probePythonCandidate(candidate.cmd, candidate.args);
    if (outcome.state === 'ok') {
      return [{ code: 'python_runtime', status: 'present' }];
    }
    if (outcome.state === 'no-venv' && !missingVenv) {
      missingVenv = { cmd: candidate.cmd, version: outcome.version };
    } else if (outcome.state === 'outdated' && !outdated) {
      outdated = { version: outcome.version };
    } else if (outcome.state === 'unknown') {
      hadUnknown = true;
    }
  }

  if (missingVenv) {
    return [
      { code: 'python_runtime', status: 'present' },
      { code: 'python_venv', status: 'missing', params: { python: missingVenv.cmd } },
    ];
  }
  if (outdated) {
    return [{ code: 'python_runtime', status: 'outdated', params: { found: outdated.version, min: minStr } }];
  }
  if (hadUnknown) {
    return [{ code: 'python_runtime', status: 'unknown' }];
  }
  return [{ code: 'python_runtime', status: 'missing' }];
}

export async function probePolyEnvironment(): Promise<PluginEnvironmentReport[]> {
  try {
    const reports: PluginEnvironmentReport[] = [];
    const workspace = configuredWorkspace();
    const ready = Boolean(workspace && workspaceReady(workspace.dir));
    reports.push({
      code: 'frontend_workspace',
      status: ready ? 'present' : 'missing',
    });

    const pythonReports = await probePythonReport(ready && workspace ? workspace.dir : undefined);
    reports.push(...pythonReports);

    let hasCudaTarget = false;
    try {
      hasCudaTarget = polyHost().installedEngines(ENGINE_ID).some((row) => row.target.startsWith('cuda'));
    } catch {
      hasCudaTarget = false;
    }
    if (hasCudaTarget) {
      const cudaEngineDir = findCudaEngineDir();
      const cudaMajor = readBuildMeta(cudaEngineDir)?.cudaMajor ?? 13;
      const available = cudaRuntimeAvailable(ready && workspace ? workspace.dir : '', cudaEngineDir);
      reports.push({
        code: 'cuda_runtime',
        status: available ? 'present' : 'missing',
        ...(available ? {} : { params: { lib: cudaLibFilesFor(cudaMajor)[0] } }),
      });
    }

    return reports;
  } catch {
    return [{ code: 'frontend_workspace', status: 'unknown' }];
  }
}
