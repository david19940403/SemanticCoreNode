import { SemanticEngine } from '../src/index.js';
import { IntentParser } from '../src/parsers/intent-parser.js';
import { EntityResolver } from '../src/resolvers/entity-resolver.js';
import { CapabilityRegistry } from '../src/registry/capability-registry.js';
import { PermissionEngine } from '../src/permissions/permission-engine.js';
import { CapabilityExecutor } from '../src/executor/capability-executor.js';

// Mock implementations for testing
class MockIntentParser extends IntentParser {
  async parse(input, ctx) {
    return {
      domain: 'customer',
      action: 'summary',
      target: 'fredi',
      filters: {},
      rawText: input
    };
  }
}

class MockEntityResolver extends EntityResolver {
  async resolve(intent, ctx) {
    return {
      ...intent,
      target: 'frediapps'
    };
  }
}

class MockCapabilityRegistry extends CapabilityRegistry {
  constructor() {
    super();
    this.register({
      name: 'customer.summary',
      domain: 'customer',
      actions: ['summary'],
      permissions: ['customer.read']
    });
  }
}

class MockPermissionEngine extends PermissionEngine {
  authorize(userId, capabilityName, action) {
    return true; // Allow all for testing
  }
}

class MockCapabilityExecutor extends CapabilityExecutor {
  async execute(capability, request, ctx) {
    return {
      data: {
        balance: 120000,
        overdue: 3
      },
      status: 'success',
      meta: {}
    };
  }
}

// Test suite
async function runTests() {
  console.log('Running Semantic Core tests...\n');
  
  let passed = 0;
  let failed = 0;
  
  // Test 1: Engine initialization
  try {
    const engine = new SemanticEngine({});
    console.log('✓ Engine initializes correctly');
    passed++;
  } catch (error) {
    console.log('✗ Engine initialization failed:', error.message);
    failed++;
  }
  
  // Test 2: Process method
  try {
    const engine = new SemanticEngine({});
    // Replace with mock implementations for testing
    engine.intentParser = new MockIntentParser();
    engine.entityResolver = new MockEntityResolver();
    engine.capabilityRegistry = new MockCapabilityRegistry();
    engine.permissionEngine = new MockPermissionEngine();
    engine.capabilityExecutor = new MockCapabilityExecutor();
    
    const ctx = { userId: 'test-user' };
    const response = await engine.process('cuanto debe fredi', ctx);
    
    if (response.status === 'success' && response.data.balance === 120000) {
      console.log('✓ Engine processes input correctly');
      passed++;
    } else {
      console.log('✗ Engine process method returned unexpected result');
      failed++;
    }
  } catch (error) {
    console.log('✗ Engine process method failed:', error.message);
    failed++;
  }
  
  // Test 3: Component initialization
  try {
    const intentParser = new IntentParser();
    const entityResolver = new EntityResolver();
    const capabilityRegistry = new CapabilityRegistry();
    const permissionEngine = new PermissionEngine();
    const capabilityExecutor = new CapabilityExecutor();
    
    console.log('✓ All components initialize correctly');
    passed++;
  } catch (error) {
    console.log('✗ Component initialization failed:', error.message);
    failed++;
  }
  
  // Test 4: Registry functionality
  try {
    const registry = new CapabilityRegistry();
    registry.register({
      name: 'test.capability',
      domain: 'test',
      actions: ['execute']
    });
    
    const found = registry.find('test', 'execute');
    if (found && found.name === 'test.capability') {
      console.log('✓ Capability registry works correctly');
      passed++;
    } else {
      console.log('✗ Capability registry failed to find registered capability');
      failed++;
    }
  } catch (error) {
    console.log('✗ Capability registry test failed:', error.message);
    failed++;
  }
  
  // Summary
  console.log(`\nTest Results: ${passed} passed, ${failed} failed`);
  
  if (failed > 0) {
    process.exit(1);
  }
}

// Run tests
runTests().catch(error => {
  console.error('Test suite failed with error:', error);
  process.exit(1);
});