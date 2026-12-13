/**
 * The PolyStrata engine plugin - `local-engine` part (ADR-0049, package form).
 *
 * `createPlugin(host)` is called ONCE by the plugin host; the host instance is
 * installed process-wide (the engine's modules are singletons over their disk
 * facts) and the engine's def is returned to the loader.
 */
import type { EngineDef } from '../../backend/src/local/engines.js';
import type { PolyPluginHost } from './src/host.js';
import { setPolyHost } from './src/host.js';
import { POLY_ENGINE_DEF } from './src/engine-def.js';

export type { PolyPluginHost };

export function createPlugin(host: PolyPluginHost): { engine: EngineDef } {
  setPolyHost(host);
  return { engine: POLY_ENGINE_DEF };
}
