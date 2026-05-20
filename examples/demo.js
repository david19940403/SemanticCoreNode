import { SemanticEngine } from '../src/index.js';

// Crear un parser de intención simple para demostración
class SimpleIntentParser {
  async parse(input, ctx) {
    // Un parser muy básico que identifica dominio y acción
    const lowerInput = input.toLowerCase();
    
    if (lowerInput.includes('cuanto debe') || lowerInput.includes('resumen cliente')) {
      return {
        domain: 'customer',
        action: 'summary',
        target: 'fredi', // Extraído del texto
        filters: {},
        rawText: input
      };
    }
    
    return {
      domain: '',
      action: '',
      target: '',
      filters: {},
      rawText: input
    };
  }
}

// Demo usage of the Semantic Core Framework
async function demo() {
  console.log('Iniciando demo del Semantic Core Framework...\n');
  
  // Initialize the engine
  const engine = new SemanticEngine({
    // Configuration options would go here
  });
  
  // Reemplazar el parser por uno que funcione para la demo
  engine.intentParser = new SimpleIntentParser();

  // Register a sample capability
  engine.capabilityRegistry.register({
    name: 'customer.summary',
    domain: 'customer',
    actions: ['summary'],
    permissions: ['customer.read']
  });

  // Register a sample handler using the new registerHandler method
  engine.capabilityExecutor.registerHandler('customer.summary', async (req, ctx) => {
    // Simulate fetching customer data
    return {
      balance: 120000,
      overdue: 3,
      customer: req.params.target || 'Cliente desconocido'
    };
  });
  
  // Configurar permisos para el usuario
  engine.permissionEngine.defineRole('user', ['customer.read']);

  // Create a session context
  const ctx = {
    userId: 'user123',
    sessionId: 'session456',
    roles: ['user']
  };

  try {
    // Process a natural language query
    console.log('Procesando consulta: "cuanto debe fredi"');
    const response = await engine.process('cuanto debe fredi', ctx);
    console.log('Respuesta:', JSON.stringify(response, null, 2));
    
    // Probar con otra consulta
    console.log('\nProcesando consulta: "cuantas facturas debe fredi"');
    const response2 = await engine.process('resumen de fredi', ctx);
    console.log('Respuesta:', JSON.stringify(response2, null, 2));
    
    // Probar con una consulta no reconocida
    console.log('\nProcesando consulta no reconocida: "hola mundo"');
    const response3 = await engine.process('hola mundo', ctx);
    console.log('Respuesta:', JSON.stringify(response3, null, 2));
    
  } catch (error) {
    console.error('Error processing query:', error.message);
    // No mostrar stack trace en producción
  }
  
  console.log('\nDemo finalizada.');
}

// Run the demo
demo();