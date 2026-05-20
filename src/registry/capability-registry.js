/**
 * @fileoverview CapabilityRegistry – central store for all registered capabilities.
 *
 * Capabilities can be:
 *  - registered at startup (static)
 *  - loaded from JSON files (config-driven)
 *  - registered at runtime (plugins / hot reload)
 */

export class CapabilityRegistry {
  constructor() {
    /** @type {Map<string, Object>} name → Capability */
    this._capabilities = new Map();
  }

  /**
   * Register a capability
   * @param {Object} capability
   * @param {string}   capability.name         unique dotted name e.g. "customer.summary"
   * @param {string}   capability.domain
   * @param {string[]} capability.actions      e.g. ["summary"]
   * @param {string[]} [capability.permissions=[]]
   * @param {string}   [capability.description]
   * @param {Object}   [capability.schema]     JSON Schema for param validation
   * @param {Function} [capability.handler]    inline handler (bypasses connector)
   */
  register(capability) {
    if (!capability.name)    throw new Error('Capability must have a name');
    if (!capability.domain)  throw new Error('Capability must have a domain');
    if (!capability.actions?.length) throw new Error('Capability must have at least one action');

    this._capabilities.set(capability.name, {
      permissions: [],
      ...capability,
    });
    return this;
  }

  /**
   * Register multiple capabilities at once
   * @param {Object[]} capabilities
   */
  registerAll(capabilities) {
    capabilities.forEach(c => this.register(c));
    return this;
  }

  /**
   * Remove a capability by name
   * @param {string} name
   */
  unregister(name) {
    this._capabilities.delete(name);
    return this;
  }

  /**
   * Find capability by domain + action
   * @param {string} domain
   * @param {string} action
   * @returns {Object|null} Capability
   */
  find(domain, action) {
    for (const cap of this._capabilities.values()) {
      if (cap.domain === domain && cap.actions.includes(action)) {
        return cap;
      }
    }
    return null;
  }

  /**
   * Find capability by exact name
   * @param {string} name
   * @returns {Object|null}
   */
  findByName(name) {
    return this._capabilities.get(name) ?? null;
  }

  /**
   * List all capabilities (optionally filter by domain)
   * @param {string} [domain]
   * @returns {Object[]}
   */
  list(domain) {
    const all = Array.from(this._capabilities.values());
    return domain ? all.filter(c => c.domain === domain) : all;
  }

  /** Count registered capabilities */
  get size() {
    return this._capabilities.size;
  }

  /**
   * Load capabilities from a plain JSON-serializable array
   * Useful for config files / remote capability manifests
   * @param {Object[]} definitions
   */
  loadFromDefinitions(definitions) {
    for (const def of definitions) {
      this.register(def);
    }
    return this;
  }

  /** Export current registry as a serializable array */
  export() {
    return Array.from(this._capabilities.values()).map(c => {
      // Strip functions before serializing
      const { handler, ...rest } = c;
      return rest;
    });
  }
}
