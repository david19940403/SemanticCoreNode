import { IntentParser } from '../parsers/intent-parser.js';
import { HybridParser } from '../parsers/hybrid-parser.js';
import { EntityResolver } from '../resolvers/entity-resolver.js';
import { CapabilityRegistry } from '../registry/capability-registry.js';
import { PermissionEngine } from '../permissions/permission-engine.js';
import { CapabilityExecutor } from '../executor/capability-executor.js';

export class SemanticEngine {
  constructor(config) {
    this.config = config || {};
    this.intentParser = new IntentParser();
    this.hybridParser = new HybridParser();
    this.entityResolver = new EntityResolver();
    this.capabilityRegistry = new CapabilityRegistry();
    this.permissionEngine = new PermissionEngine();
    this.capabilityExecutor = new CapabilityExecutor();
  }
  
  /**
   * @param {string} input
   * @param {SessionContext} ctx
   * @returns {Promise<Intent>} Intent
   */
  async process(input, ctx) {
    try {
      // 1. Parse intent from input text
      const intent = await this.intentParser.parse(input, ctx);
      
      // Verificar que se pudo parsear una intención válida
      if (!intent.domain && !intent.action) {
        return {
          data: {},
          status: 'error',
          error: 'No se pudo identificar una intención válida en el texto',
          meta: {}
        };
      }
      
      // 2. Resolve entities in the intent
      const resolvedIntent = await this.entityResolver.resolve(intent, ctx);
      
      const rules = await this.hybridParser.parse(input, ctx);
      
      // Verificar que se pudo parsear una intención válida
      if (!rules.domain && !rules.action) {
        return {
          data: {},
          status: 'error',
          error: 'No se pudo identificar una regla válida en el texto',
          meta: {}
        };
      }

      // 3. Find matching capability
      const capability = await this.capabilityRegistry.find(
        resolvedIntent.domain,
        resolvedIntent.action
      );
      
      // Verificar que se encontró una capability
      if (!capability) {
        return {
          data: {},
          status: 'error',
          error: `No capability found for domain '${resolvedIntent.domain}' and action '${resolvedIntent.action}'`,
          meta: {}
        };
      }
      
      // 4. Check permissions
      const authorized = await this.permissionEngine.authorize(
        ctx,
        capability
      );
      
      if (!authorized) {
        return {
          data: {},
          status: 'denied',
          error: 'Unauthorized',
          meta: {}
        };
      }
      
      // 5. Execute capability
      const request = {
        name: capability.name,
        params: {
          ...resolvedIntent.filters,
          target: resolvedIntent.target
        }
      };
      
      const response = await this.capabilityExecutor.execute(capability, request, ctx);
      
      return response;
    } catch (error) {
      console.error('SemanticEngine processing error:', error);
      return {
        data: {},
        status: 'error',
        error: error.message,
        meta: {}
      };
    }
  }
}