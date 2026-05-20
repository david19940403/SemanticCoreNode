/**
 * @fileoverview LLMParser – sends user input to any LLM and extracts a structured Intent.
 *
 * The parser is fully model-agnostic. You provide an `adapter` function that
 * calls your preferred LLM (OpenAI, Gemma, Qwen, Ollama, Anthropic, etc.)
 * and returns the raw text response.
 *
 * The LLM is prompted to return a JSON intent, which this parser validates and
 * falls back to the RuleParser on failure.
 */

import { RuleParser, DEFAULT_RULES } from './rule-parser.js';

const SYSTEM_PROMPT = `You are an intent parser for a business ERP assistant.
Extract the user's intent from their message and return ONLY a JSON object with NO extra text.

JSON format:
{
  "domain": "<string>",   // e.g. customer, invoice, inventory, sales, report
  "action": "<string>",   // e.g. summary, list, find, create, overdue, stock
  "target": "<string>",   // the main entity name/ID (if any), null otherwise
  "filters": {}           // extra filters like {period:"month"}, can be empty
}

Be concise. If unsure, use domain="general" action="query".`;

export class LLMParser {
  /**
   * @param {Object}   opts
   * @param {Function} opts.adapter     async (prompt: string, systemPrompt: string) => string
   * @param {number}   [opts.timeoutMs=5000]
   * @param {boolean}  [opts.fallbackToRules=true]
   * @param {Object}   [opts.ruleParserOpts]  options forwarded to fallback RuleParser
   */
  constructor(opts = {}) {
    if (!opts.adapter) throw new Error('LLMParser requires an adapter function');
    this._adapter        = opts.adapter;
    this._timeoutMs      = opts.timeoutMs ?? 5000;
    this._fallback       = opts.fallbackToRules !== false;
    this._ruleParser     = new RuleParser({ rules: DEFAULT_RULES, ...(opts.ruleParserOpts ?? {}) });
  }

  /**
   * @param {string} input
   * @param {Object} ctx  SessionContext
   * @returns {Promise<Object>} Intent
   */
  async parse(input, ctx = {}) {
    try {
      const userPrompt = this._buildUserPrompt(input, ctx);
      const raw        = await this._callWithTimeout(userPrompt);
      const intent     = this._extractJSON(raw);

      if (!intent || !intent.domain || !intent.action) {
        throw new Error('Incomplete intent from LLM');
      }

      return {
        ...intent,
        rawText:    input,
        confidence: intent.confidence ?? 0.9,
        parser:     'llm',
        filters:    intent.filters ?? {},
      };

    } catch (err) {
      if (this._fallback) {
        const fallback = await this._ruleParser.parse(input, ctx);
        fallback.parser      = 'llm:fallback_rule';
        fallback.llmError    = err.message;
        return fallback;
      }
      throw err;
    }
  }

  // ─── private ───────────────────────────────────────────────────────────────

  _buildUserPrompt(input, ctx) {
    let prompt = `User message: "${input}"`;
    if (ctx.currentDomain) {
      prompt += `\nCurrent context domain: ${ctx.currentDomain}`;
    }
    if (ctx.memory && Object.keys(ctx.memory).length > 0) {
      prompt += `\nSession memory: ${JSON.stringify(ctx.memory)}`;
    }
    return prompt;
  }

  async _callWithTimeout(userPrompt) {
    return Promise.race([
      this._adapter(userPrompt, SYSTEM_PROMPT),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('LLM timeout')), this._timeoutMs)
      ),
    ]);
  }

  _extractJSON(raw) {
    if (!raw) return null;
    // Strip markdown code fences if present
    const cleaned = raw.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
    // Find first {...} block
    const match = /\{[\s\S]*\}/.exec(cleaned);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

// ─── Adapter helpers (pre-built for common providers) ─────────────────────────

/**
 * OpenAI-compatible adapter (works with OpenAI, Together, Groq, local Ollama, etc.)
 * @param {Object} config
 * @param {string} config.baseURL   e.g. "https://api.openai.com/v1"
 * @param {string} config.apiKey
 * @param {string} [config.model='gpt-4o-mini']
 * @returns {Function}  adapter function for LLMParser
 */
export function openAIAdapter(config) {
  return async (userPrompt, systemPrompt) => {
    const res = await fetch(`${config.baseURL}/chat/completions`, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model:       config.model ?? 'gpt-4o-mini',
        temperature: 0,
        max_tokens:  256,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userPrompt   },
        ],
      }),
    });
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? '';
  };
}

/**
 * Ollama local adapter
 * @param {Object} config
 * @param {string} [config.baseURL='http://localhost:11434']
 * @param {string} [config.model='qwen2.5:3b']
 */
export function ollamaAdapter(config = {}) {
  const base  = config.baseURL ?? 'http://localhost:11434';
  const model = config.model   ?? 'qwen2.5:3b';
  return async (userPrompt, systemPrompt) => {
    const res = await fetch(`${base}/api/chat`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userPrompt   },
        ],
      }),
    });
    const data = await res.json();
    return data.message?.content ?? '';
  };
}
