/**
 * @fileoverview HybridParser – tries RuleParser first; escalates to LLM if confidence is low.
 *
 * This achieves the < 20ms local target for well-known intents while still
 * handling ambiguous or novel inputs via LLM.
 */

import { RuleParser, DEFAULT_RULES } from './rule-parser.js';
import {Intent, SessionContext} from '../utils/types.js';

export class HybridParser {
  /**
   * @param {Object}  opts
   * @param {Object}  [opts.ruleParser]          RuleParser instance (auto-created if omitted)
   * @param {Object}  [opts.llmParser]           LLMParser instance (optional)
   * @param {number}  [opts.confidenceThreshold=0.7]  escalate to LLM below this
   * @param {boolean} [opts.alwaysUseLLM=false]
   */
  constructor(opts = {}) {
    this._rules     = opts.ruleParser ?? new RuleParser({ rules: DEFAULT_RULES });
    this._llm       = opts.llmParser  ?? null;
    this._threshold = opts.confidenceThreshold ?? 0.7;
    this._alwaysLLM = opts.alwaysUseLLM ?? false;
  }

  /**
   * @param {string} input
   * @param {SessionContext} ctx
   * @returns {Promise<Intent>} Intent
   */
  async parse(input, ctx = {}) {
    // 1. Rule pass (fast, free)
    const ruleIntent = await this._rules.parse(input, ctx);

    if (this._alwaysLLM && this._llm) {
      return this._llm.parse(input, ctx);
    }

    // 2. If confidence sufficient – return immediately
    if ((ruleIntent.confidence ?? 0) >= this._threshold) {
      return ruleIntent;
    }

    // 3. Escalate to LLM if available
    if (this._llm) {
      try {
        const llmIntent = await this._llm.parse(input, ctx);
        // Merge: prefer LLM result if its confidence is higher
        if ((llmIntent.confidence ?? 0) >= (ruleIntent.confidence ?? 0)) {
          return llmIntent;
        }
      } catch {
        // LLM failed – return rule result anyway
      }
    }

    return ruleIntent;
  }

  /** Hot-swap the LLM parser at runtime */
  setLLMParser(llmParser) {
    this._llm = llmParser;
    return this;
  }
}
