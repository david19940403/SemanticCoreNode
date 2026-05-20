export class IntentParser {
  constructor() {
    // Initialize with default parsers
    this.parsers = [];
  }

  async parse(input, ctx) {
    // Try rule-based parser first (faster fallback)
    for (const parser of this.parsers) {
      try {
        const intent = await parser.parse(input, ctx);
        if (intent) {
          return intent;
        }
      } catch (error) {
        console.warn('Parser failed:', error.message);
      }
    }

    // Default structured intent if no parsers match
    return {
      domain: '',
      action: '',
      target: '',
      filters: {},
      rawText: input
    };
  }
}