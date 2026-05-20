/**
 * @fileoverview Core type definitions and constants for the Semantic Core Framework
 */

// ─── Intent ──────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} Intent
 * @property {string} domain      - e.g. "customer", "invoice", "inventory"
 * @property {string} action      - e.g. "summary", "list", "create"
 * @property {string} [target]    - resolved entity name / ID
 * @property {Object} [filters]   - extra key-value filters
 * @property {string} rawText     - original user input
 * @property {number} [confidence] - 0-1 confidence score from parser
 */

// ─── Entity ───────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} Entity
 * @property {string} type   - e.g. "customer", "date", "amount"
 * @property {string} value  - extracted/normalized value
 * @property {string} [id]   - resolved ID in backend
 */

// ─── Session Context ──────────────────────────────────────────────────────────

/**
 * @typedef {Object} SessionContext
 * @property {string} userID
 * @property {string} sessionID
 * @property {string} [currentDomain]
 * @property {string} [lang]           - ISO 639-1 language code, e.g. "es"
 * @property {Object} [memory]         - arbitrary key-value slot memory
 * @property {string[]} [roles]        - user roles for permission checks
 */

// ─── Capability ───────────────────────────────────────────────────────────────

/**
 * @typedef {Object} Capability
 * @property {string}   name         - unique dotted name e.g. "customer.summary"
 * @property {string}   domain
 * @property {string[]} actions
 * @property {string[]} permissions  - required permission keys
 * @property {string}   [description]
 * @property {Object}   [schema]     - JSON Schema for params validation
 * @property {Function} [handler]    - inline handler (optional – overrides connector)
 */

// ─── Capability Request / Response ────────────────────────────────────────────

/**
 * @typedef {Object} CapabilityRequest
 * @property {string} name
 * @property {Object} params
 * @property {SessionContext} ctx
 */

/**
 * @typedef {Object} CapabilityResponse
 * @property {Object}  data
 * @property {string}  status   - "ok" | "error" | "partial"
 * @property {Object}  [meta]
 * @property {string}  [error]
 */

// ─── Pipeline Event ───────────────────────────────────────────────────────────

/**
 * @typedef {Object} PipelineEvent
 * @property {string}  stage    - name of the pipeline stage
 * @property {*}       input
 * @property {*}       output
 * @property {number}  ms       - duration in milliseconds
 */

// ─── Status constants ─────────────────────────────────────────────────────────

export const STATUS = Object.freeze({
  OK:      'ok',
  ERROR:   'error',
  PARTIAL: 'partial',
  DENIED:  'denied',
});

export const STAGES = Object.freeze({
  PARSE:      'intent_parse',
  RESOLVE:    'entity_resolve',
  ROUTE:      'capability_route',
  AUTHORIZE:  'permission_check',
  EXECUTE:    'capability_execute',
  FORMAT:     'response_format',
});

export const HOOKS = Object.freeze({
  BEFORE_PARSE:    'before:parse',
  AFTER_PARSE:     'after:parse',
  BEFORE_RESOLVE:  'before:resolve',
  AFTER_RESOLVE:   'after:resolve',
  BEFORE_ROUTE:    'before:route',
  AFTER_ROUTE:     'after:route',
  BEFORE_EXECUTE:  'before:execute',
  AFTER_EXECUTE:   'after:execute',
  BEFORE_FORMAT:   'before:format',
  AFTER_FORMAT:    'after:format',
  ON_ERROR:        'on:error',
  ON_DENY:         'on:deny',
});