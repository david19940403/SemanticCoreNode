/**
 * @fileoverview EntityResolver – enriches and normalizes Intent entities.
 *
 * Resolution pipeline:
 *  1. Alias lookup  (exact map)
 *  2. Fuzzy match   (Levenshtein)
 *  3. Context memory (last mentioned entity)
 *  4. External resolver hook (async, e.g. DB lookup)
 */
import {Intent, SessionContext} from '../utils/types.js';

export class EntityResolver {
  /**
   * @param {Object}   opts
   * @param {Object}   [opts.aliases={}]    { "fredi": "fredi apps", "sam": "SAM Corp" }
   * @param {number}   [opts.fuzzyThreshold=0.75]  0-1 similarity score
   * @param {string[]} [opts.knownEntities=[]]      for fuzzy matching
   * @param {Function} [opts.externalResolver]  async (target, ctx) => resolvedName | null
   */
  constructor(opts = {}) {
    this._aliases          = opts.aliases ?? {};
    this._fuzzyThreshold   = opts.fuzzyThreshold ?? 0.75;
    this._knownEntities    = opts.knownEntities ?? [];
    this._externalResolver = opts.externalResolver ?? null;
  }

  /**
   * Add aliases at runtime
   * @param {Object} aliases  { raw: resolved, ... }
   */
  addAliases(aliases) {
    Object.assign(this._aliases, aliases);
    return this;
  }

  /**
   * Add known entity names for fuzzy matching
   * @param {string[]} entities
   */
  addKnownEntities(entities) {
    this._knownEntities.push(...entities);
    return this;
  }

  /**
   * Register an async external resolver (e.g. DB lookup)
   * @param {Function} fn  async (target: string, ctx: Object) => string | null
   */
  setExternalResolver(fn) {
    this._externalResolver = fn;
    return this;
  }

  /**
   * Resolve intent entities
   * @param {Intent} intent   Intent object
   * @param {SessionContext} ctx      SessionContext
   * @returns {Promise<Intent>}  enriched Intent
   */
  async resolve(intent, ctx = {}) {
    const resolved = { ...intent };

    if (resolved.target) {
      resolved.target = await this._resolveTarget(resolved.target, ctx);
    } else if (ctx.memory?.lastTarget) {
      // Carry forward last mentioned entity if no explicit target
      resolved.target   = ctx.memory.lastTarget;
      resolved.implicit = true;
    }

    // Update session memory
    if (resolved.target && ctx.memory) {
      ctx.memory.lastTarget = resolved.target;
    }

    return resolved;
  }

  // ─── private ───────────────────────────────────────────────────────────────

  async _resolveTarget(raw, ctx) {
    const normalized = raw.trim().toLowerCase();

    // 1. Exact alias
    const aliasKey = Object.keys(this._aliases).find(k => k.toLowerCase() === normalized);
    if (aliasKey) return this._aliases[aliasKey];

    // 2. External resolver (highest priority after exact)
    if (this._externalResolver) {
      try {
        const external = await this._externalResolver(raw, ctx);
        if (external) return external;
      } catch { /* non-fatal */ }
    }

    // 3. Fuzzy match against known entities
    if (this._knownEntities.length > 0) {
      const best = this._bestFuzzyMatch(normalized, this._knownEntities);
      if (best && best.score >= this._fuzzyThreshold) {
        return best.value;
      }
    }

    // 4. Return title-cased original if no match
    return this._titleCase(raw);
  }

  _bestFuzzyMatch(input, candidates) {
    let best = null;
    for (const candidate of candidates) {
      const score = this._similarity(input, candidate.toLowerCase());
      if (!best || score > best.score) {
        best = { value: candidate, score };
      }
    }
    return best;
  }

  /** Normalized Levenshtein similarity (0-1) */
  _similarity(a, b) {
    if (a === b) return 1;
    const dist = this._levenshtein(a, b);
    return 1 - dist / Math.max(a.length, b.length);
  }

  _levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, (_, i) =>
      Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
    );
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[m][n];
  }

  _titleCase(str) {
    return str.replace(/\w\S*/g, t => t.charAt(0).toUpperCase() + t.substr(1).toLowerCase());
  }
}
