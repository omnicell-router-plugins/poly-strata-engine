import path from 'node:path';
import { ENGINE_ID } from './types.js';
/**
 * The host seam (ADR-0049 §4): the core capabilities this engine needs, handed
 * in by the LOADER (the plugin host in production, a test fixture in tests) —
 * never imported from backend paths. A packaged bundle cannot reach
 * `backend/src/*`, so every core fact the engine reads (paths, settings, GGUF
 * headers, the install archive pump, the egress proxy env) crosses
 * `EngineHostSdk`, and the engine module stays self-contained.
 *
 * The host is process-wide because the engine's modules are singletons over
 * their disk facts; a second DIFFERENT instance is a packaging bug, never a
 * silent override. Tests swap it through `resetPolyHost`.
 */
import type { EngineHostSdk as PolyPluginHost } from '../../../backend/src/local/engine-runtime.js';

export type { PolyPluginHost };

let host: PolyPluginHost | null = null;

/** Install the host for this process. Throws on a re-set with a DIFFERENT
 *  instance — a second loader means a packaging bug, never a silent override. */
export function setPolyHost(next: PolyPluginHost): void {
  if (host && host !== next) throw new Error('poly-strata engine host already installed for this process');
  host = next;
}

export function polyHost(): PolyPluginHost {
  if (!host) throw new Error('poly-strata engine loaded without a host - createPlugin(host) was never called');
  return host;
}

/** Test seam: drop the host (test teardown). */
export function resetPolyHost(): void {
  host = null;
}

/** The gateway-owned home shares the engine's installation namespace. */
export function polyHomeDir(): string {
  return path.join(polyHost().engineInstallRoot(), ENGINE_ID);
}
