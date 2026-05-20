/**
 * @fileoverview RuleParser – lightweight intent parser using configurable rule sets.
 *
 * Rules are matched in priority order. Each rule can have:
 *  - patterns: array of RegExp or string (case-insensitive contains match)
 *  - domain, action, target extractor
 *
 * This parser runs in < 1ms and works fully offline. It is the default
 * fallback when no LLM is configured.
 */
import {Intent, SessionContext} from '../utils/types.js';
/**
 * @typedef {Object} Rule
 * @property {string}          name
 * @property {Array<RegExp|string>} patterns
 * @property {string}          domain
 * @property {string}          action
 * @property {Function}        [extractTarget]  (match, input) => string
 * @property {Function}        [extractFilters] (match, input) => Object
 * @property {number}          [priority=0]
 */

export class RuleParser {
  /**
   * @param {Object}   opts
   * @param {Rule[]}   [opts.rules=[]]
   * @param {string}   [opts.defaultDomain='general']
   * @param {string}   [opts.defaultAction='query']
   */
  constructor(opts = {}) {
    this.defaultDomain = opts.defaultDomain ?? 'general';
    this.defaultAction = opts.defaultAction ?? 'query';
    /** @type {Rule[]} */
    this._rules = [];
    (opts.rules ?? []).forEach(r => this.addRule(r));
  }

  /**
   * Add a rule at runtime (hot reload friendly)
   * @param {Rule} rule
   */
  addRule(rule) {
    this._rules.push({ priority: 0, ...rule });
    this._rules.sort((a, b) => b.priority - a.priority);
    return this;
  }

  /**
   * Remove rules by name
   * @param {string} name
   */
  removeRule(name) {
    this._rules = this._rules.filter(r => r.name !== name);
    return this;
  }

  /**
   * Parse input into an Intent
   * @param {string}         input
   * @param {SessionContext}         ctx    SessionContext
   * @returns {Promise<Intent>}     Intent
   */
  async parse(input, ctx = {}) {
    const normalized = input.trim().toLowerCase();

    for (const rule of this._rules) {
      const match = this._matchRule(rule, normalized, input);
      if (match !== null) {
        const intent = {
          domain:     rule.domain,
          action:     rule.action,
          target:     rule.extractTarget ? rule.extractTarget(match, input, ctx) : undefined,
          filters:    rule.extractFilters ? rule.extractFilters(match, input, ctx) : {},
          rawText:    input,
          confidence: 0.8,
          parser:     'rule',
        };
        return this._clean(intent);
      }
    }

    // Default fallback intent
    return {
      domain:     ctx.currentDomain ?? this.defaultDomain,
      action:     this.defaultAction,
      target:     undefined,
      filters:    {},
      rawText:    input,
      confidence: 0.2,
      parser:     'rule:fallback',
    };
  }

  // ─── private ───────────────────────────────────────────────────────────────

  _matchRule(rule, normalized, original) {
    for (const pattern of rule.patterns) {
      if (pattern instanceof RegExp) {
        const m = (pattern.flags.includes('i') ? pattern : new RegExp(pattern.source, pattern.flags + 'i')).exec(original);
        if (m) return m;
      } else if (typeof pattern === 'string') {
        if (normalized.includes(pattern.toLowerCase())) return [pattern];
      }
    }
    return null;
  }

  _clean(intent) {
    // Remove undefined fields
    return Object.fromEntries(Object.entries(intent).filter(([, v]) => v !== undefined));
  }
}

// ─── Built-in default rules (Spanish / English bilingual) ─────────────────────

export const DEFAULT_RULES = [
  // ── Customer ──────────────────────────────────────────────────────────────
  {
    name: 'customer.summary',
    priority: 10,
    patterns: [
      /(?:como\s+(?:vamos?|está|anda)|resumen|balance|cuanto\s+debe?|estado|situaci[oó]n)\s+(?:con\s+|de\s+|el\s+)?(.+)/i,
      /(?:summary|status|balance|overview)\s+(?:of\s+|for\s+)?(.+)/i,
    ],
    domain: 'customer',
    action: 'summary',
    extractTarget: (match) => match[1]?.trim(),
  },
  {
    name: 'customer.list',
    priority: 8,
    patterns: ['lista de clientes', 'listar clientes', 'todos los clientes', 'list customers', 'show customers'],
    domain: 'customer',
    action: 'list',
  },
  {
    name: 'customer.find',
    priority: 9,
    patterns: [
      /(?:busca[r]?|encontra[r]?|buscar\s+cliente|find\s+customer)\s+(.+)/i,
    ],
    domain: 'customer',
    action: 'find',
    extractTarget: (match) => match[1]?.trim(),
  },

  // ── Invoice ───────────────────────────────────────────────────────────────
  {
    name: 'invoice.list',
    priority: 10,
    patterns: [
      /facturas?\s+(?:de\s+|pendientes?\s+(?:de\s+)?)?(.+)/i,
      /invoices?\s+(?:for\s+|from\s+)?(.+)/i,
    ],
    domain: 'invoice',
    action: 'list',
    extractTarget: (match) => match[1]?.trim(),
  },
  {
    name: 'invoice.overdue',
    priority: 11,
    patterns: [
      'facturas vencidas', 'vencidas', 'overdue', 'past due',
      /facturas?\s+vencidas?\s+(?:de\s+)?(.+)/i,
    ],
    domain: 'invoice',
    action: 'overdue',
    extractTarget: (match, input) => {
      const m = /(?:de|of|for)\s+(.+)/i.exec(input);
      return m ? m[1].trim() : undefined;
    },
  },
  {
    name: 'invoice.create',
    priority: 10,
    patterns: ['crear factura', 'nueva factura', 'create invoice', 'new invoice'],
    domain: 'invoice',
    action: 'create',
  },

  // ── Inventory / Products ──────────────────────────────────────────────────
  {
    name: 'inventory.stock',
    priority: 10,
    patterns: [
      /(?:stock|inventario|existencia|cuanto\s+(?:hay|tenemos?))\s+(?:de\s+)?(.+)/i,
      /how\s+much\s+(.+)\s+(?:in\s+stock|available)/i,
    ],
    domain: 'inventory',
    action: 'stock',
    extractTarget: (match) => match[1]?.trim(),
  },
  {
    name: 'inventory.list',
    priority: 8,
    patterns: ['lista de productos', 'todos los productos', 'product list', 'inventory list'],
    domain: 'inventory',
    action: 'list',
  },

  // ── Sales / Orders ────────────────────────────────────────────────────────
  {
    name: 'sales.summary',
    priority: 10,
    patterns: [
      /ventas?\s+(?:de\s+(?:hoy|esta\s+semana|este\s+mes|este\s+a[nñ]o))?/i,
      /sales?\s+(?:today|this\s+week|this\s+month|this\s+year)?/i,
    ],
    domain: 'sales',
    action: 'summary',
    extractFilters: (match, input) => {
      const periodMap = {
        hoy: 'today', 'esta semana': 'week', 'este mes': 'month', 'este año': 'year',
        today: 'today', 'this week': 'week', 'this month': 'month', 'this year': 'year',
      };
      const norm = input.toLowerCase();
      for (const [key, val] of Object.entries(periodMap)) {
        if (norm.includes(key)) return { period: val };
      }
      return {};
    },
  },

  // ── Reports ───────────────────────────────────────────────────────────────
  {
    name: 'report.generate',
    priority: 9,
    patterns: [
      /(?:generar?|crear?|dame)\s+(?:un\s+)?reporte\s+(?:de\s+)?(.+)/i,
      /generate\s+(?:a\s+)?report\s+(?:for\s+|of\s+)?(.+)/i,
    ],
    domain: 'report',
    action: 'generate',
    extractTarget: (match) => match[1]?.trim(),
  },
];
