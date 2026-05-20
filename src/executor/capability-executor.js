/**
 * @fileoverview CapabilityExecutor – executes a capability via:
 *   1. Inline handler   (defined directly on the capability)
 *   2. Named connector  (ERP adapter, DB, external API)
 *   3. Fallback handler (global catch-all)
 *
 * All execution paths are timed and errors are normalized into CapabilityResponse.
 */

import { STATUS } from '../utils/types.js';

export class CapabilityExecutor {
  /**
   * @param {Object}   opts
   * @param {Object}   [opts.connectors={}]      { connectorName: ConnectorInstance }
   * @param {Function} [opts.fallbackHandler]    async (cap, req, ctx) => CapabilityResponse
   * @param {number}   [opts.timeoutMs=10000]
   */
  constructor(opts = {}) {
    /** @type {Map<string, Object>} */
    this._connectors      = new Map(Object.entries(opts.connectors ?? {}));
    this._handlers        = new Map(); // Para almacenar handlers inline
    this._fallback        = opts.fallbackHandler ?? null;
    this._timeoutMs       = opts.timeoutMs ?? 10000;
  }

  /**
   * Register an inline handler for a capability
   * @param {string} capabilityName  
   * @param {Function} handler        async (req, ctx) => result
   */
  registerHandler(capabilityName, handler) {
    if (typeof handler !== 'function') {
      throw new Error('Handler must be a function');
    }
    this._handlers.set(capabilityName, handler);
    return this;
  }
  
  /**
   * Remove a handler
   * @param {string} capabilityName
   */
  unregisterHandler(capabilityName) {
    this._handlers.delete(capabilityName);
    return this;
  }

  /**
   * Register (or hot-swap) a connector
   * @param {string} name        connector name (referenced by capability.connector)
   * @param {Object} connector   must implement execute(query, params, ctx)
   */
  registerConnector(name, connector) {
    this._connectors.set(name, connector);
    return this;
  }

  /**
   * Remove a connector
   * @param {string} name
   */
  unregisterConnector(name) {
    this._connectors.delete(name);
    return this;
  }

  /** List registered connector names */
  listConnectors() {
    return Array.from(this._connectors.keys());
  }

  /**
   * Execute a capability
   * @param {Object} capability   Capability from registry
   * @param {Object} req          CapabilityRequest { name, params, ctx }
   * @param {Object} ctx          SessionContext
   * @returns {Promise<Object>}   CapabilityResponse
   */
  async execute(capability, req, ctx) {
    const start = Date.now();

    try {
      let data;

      // 1. Try inline handler first (highest precedence)
      if (this._handlers.has(req.name)) {
        const handler = this._handlers.get(req.name);
        data = await this._withTimeout(handler(req, ctx));
      } else if (typeof capability.handler === 'function') {
        // 2. Inline handler defined on capability object
        data = await this._withTimeout(capability.handler(req, ctx));
      } else if (capability.connector && this._connectors.has(capability.connector)) {
        // 3. Named connector
        const connector = this._connectors.get(capability.connector);
        data = await this._withTimeout(connector.execute(capability.name, req.params, ctx));
      } else if (this._fallback) {
        // 4. Global fallback
        data = await this._withTimeout(this._fallback(capability, req, ctx));
      } else {
        throw new Error(`No handler for capability: ${capability.name}`);
      }

      return {
        data:   data ?? {},
        status: STATUS.OK,
        meta:   { ms: Date.now() - start, capability: capability.name },
      };

    } catch (err) {
      return {
        data:   {},
        status: STATUS.ERROR,
        error:  err.message,
        meta:   { ms: Date.now() - start, capability: capability.name },
      };
    }
  }

  // ─── private ───────────────────────────────────────────────────────────────

  _withTimeout(promise) {
    return Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Capability execution timeout')), this._timeoutMs)
      ),
    ]);
  }
}
