/**
 * @fileoverview Minimal structured logger.
 * Can be swapped out via config for production logging (winston, pino, etc.)
 */

const LEVELS = { silent: 0, error: 1, warn: 2, info: 3, debug: 4 };

export class Logger {
  /**
   * @param {Object} opts
   * @param {string} [opts.level='info']
   * @param {string} [opts.prefix='semantic-core']
   * @param {Function} [opts.transport]  custom log fn(level, msg, meta)
   */
  constructor(opts = {}) {
    this.level     = LEVELS[opts.level] ?? LEVELS.info;
    this.prefix    = opts.prefix ?? 'semantic-core';
    this.transport = opts.transport ?? this._defaultTransport.bind(this);
  }

  debug(msg, meta = {}) { this._log('debug', msg, meta); }
  info(msg,  meta = {}) { this._log('info',  msg, meta); }
  warn(msg,  meta = {}) { this._log('warn',  msg, meta); }
  error(msg, meta = {}) { this._log('error', msg, meta); }

  child(prefix) {
    return new Logger({
      level:     Object.keys(LEVELS).find(k => LEVELS[k] === this.level),
      prefix:    `${this.prefix}:${prefix}`,
      transport: this.transport,
    });
  }

  _log(level, msg, meta) {
    if (LEVELS[level] <= this.level) {
      this.transport(level, msg, meta);
    }
  }

  _defaultTransport(level, msg, meta) {
    const ts   = new Date().toISOString();
    const base = `[${ts}] [${level.toUpperCase()}] [${this.prefix}] ${msg}`;
    const hasMeta = Object.keys(meta).length > 0;
    if (hasMeta) {
      console[level === 'debug' ? 'log' : level]?.(base, JSON.stringify(meta));
    } else {
      console[level === 'debug' ? 'log' : level]?.(base);
    }
  }
}

export const defaultLogger = new Logger({ level: 'info' });
