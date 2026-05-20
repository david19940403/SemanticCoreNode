/**
 * @fileoverview Lightweight async EventBus for pipeline hooks.
 *
 * Hooks can be:
 *  - interceptors  → modify and return transformed value
 *  - observers     → side-effects only (fire & forget)
 *
 * Usage:
 *   bus.on('after:parse', async (intent, ctx) => { ... })
 *   bus.intercept('before:execute', async (req, ctx) => modifiedReq)
 */

export class EventBus {
  constructor() {
    /** @type {Map<string, Array<{fn: Function, intercept: boolean, priority: number}>>} */
    this._handlers = new Map();
  }

  /**
   * Register an observer (side-effect only, return value ignored)
   * @param {string}   event
   * @param {Function} fn        async (payload, ctx) => void
   * @param {number}   [priority=0]  higher = runs first
   */
  on(event, fn, priority = 0) {
    this._register(event, fn, false, priority);
    return this; // fluent
  }

  /**
   * Register an interceptor (can mutate payload)
   * @param {string}   event
   * @param {Function} fn        async (payload, ctx) => newPayload
   * @param {number}   [priority=0]
   */
  intercept(event, fn, priority = 0) {
    this._register(event, fn, true, priority);
    return this;
  }

  /**
   * Remove a specific handler
   * @param {string}   event
   * @param {Function} fn
   */
  off(event, fn) {
    const list = this._handlers.get(event);
    if (list) {
      this._handlers.set(event, list.filter(h => h.fn !== fn));
    }
    return this;
  }

  /**
   * Emit an event, running interceptors in priority order.
   * Returns the (possibly mutated) payload.
   * @param {string} event
   * @param {*}      payload
   * @param {Object} [ctx]
   * @returns {Promise<*>}
   */
  async emit(event, payload, ctx = {}) {
    const handlers = this._handlers.get(event);
    if (!handlers || handlers.length === 0) return payload;

    let current = payload;
    for (const { fn, intercept } of handlers) {
      try {
        const result = await fn(current, ctx);
        if (intercept && result !== undefined) {
          current = result;
        }
      } catch (err) {
        // Handler errors are non-fatal unless it's on:error itself
        if (event !== 'on:error') {
          await this.emit('on:error', { event, error: err, payload: current }, ctx);
        }
      }
    }
    return current;
  }

  /**
   * Check if any handlers registered for event
   * @param {string} event
   * @returns {boolean}
   */
  has(event) {
    const list = this._handlers.get(event);
    return !!(list && list.length > 0);
  }

  /** List all registered event names */
  events() {
    return Array.from(this._handlers.keys());
  }

  // ─── private ───────────────────────────────────────────────────────────────

  _register(event, fn, intercept, priority) {
    if (!this._handlers.has(event)) {
      this._handlers.set(event, []);
    }
    const list = this._handlers.get(event);
    list.push({ fn, intercept, priority });
    list.sort((a, b) => b.priority - a.priority);
  }
}
