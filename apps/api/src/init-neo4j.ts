import { neo4jService } from './services/neo4j.service.js';
import { logger } from './utils/logger.js';

/**
 * Initialize Neo4j with sample data and instructions for CallistoAI
 */
export async function initializeNeo4jData(): Promise<void> {
  logger.info('🔷 Initializing Neo4j with sample data...');

  try {
    await neo4jService.connect();

    // Create sample services
    logger.info('Creating sample services...');
    
    await neo4jService.createOrUpdateService({
      id: 'api',
      name: 'api',
      type: 'backend',
      status: 'healthy',
      version: '1.0.0',
      repository: 'https://github.com/callisto/api',
      metadata: {
        description: 'Main API service with LangGraph agents',
        language: 'TypeScript',
        framework: 'Express',
      },
    });

    await neo4jService.createOrUpdateService({
      id: 'workers',
      name: 'workers',
      type: 'backend',
      status: 'healthy',
      version: '1.0.0',
      repository: 'https://github.com/callisto/workers',
      metadata: {
        description: 'Build and test worker services',
        language: 'TypeScript',
        framework: 'Node.js',
      },
    });

    await neo4jService.createOrUpdateService({
      id: 'ui',
      name: 'ui',
      type: 'frontend',
      status: 'healthy',
      version: '1.0.0',
      repository: 'https://github.com/callisto/ui',
      metadata: {
        description: 'React-based UI with shadcn',
        language: 'TypeScript',
        framework: 'React + Vite',
      },
    });

    await neo4jService.createOrUpdateService({
      id: 'sample-service',
      name: 'sample-service',
      type: 'backend',
      status: 'healthy',
      version: '1.0.0',
      repository: 'https://github.com/callisto/sample-service',
      metadata: {
        description: 'Sample microservice for testing',
        language: 'TypeScript',
        framework: 'Express',
      },
    });

    await neo4jService.createOrUpdateService({
      id: 'kafka',
      name: 'kafka',
      type: 'infrastructure',
      status: 'healthy',
      metadata: {
        description: 'Message broker for event streaming',
        technology: 'Apache Kafka',
      },
    });

    await neo4jService.createOrUpdateService({
      id: 'redis',
      name: 'redis',
      type: 'infrastructure',
      status: 'healthy',
      metadata: {
        description: 'Cache and session store',
        technology: 'Redis',
      },
    });

    await neo4jService.createOrUpdateService({
      id: 'neo4j',
      name: 'neo4j',
      type: 'infrastructure',
      status: 'healthy',
      metadata: {
        description: 'Graph database for dependencies',
        technology: 'Neo4j',
      },
    });

    await neo4jService.createOrUpdateService({
      id: 'jenkins',
      name: 'jenkins',
      type: 'infrastructure',
      status: 'healthy',
      metadata: {
        description: 'CI/CD automation server',
        technology: 'Jenkins',
      },
    });

    // Create dependencies
    logger.info('Creating service dependencies...');
    
    // API dependencies
    await neo4jService.createDependency({
      from: 'api',
      to: 'kafka',
      type: 'uses',
      metadata: { purpose: 'Event publishing' },
    });

    await neo4jService.createDependency({
      from: 'api',
      to: 'redis',
      type: 'uses',
      metadata: { purpose: 'Caching and session storage' },
    });

    await neo4jService.createDependency({
      from: 'api',
      to: 'neo4j',
      type: 'uses',
      metadata: { purpose: 'Dependency graph storage' },
    });

    // Workers dependencies
    await neo4jService.createDependency({
      from: 'workers',
      to: 'kafka',
      type: 'uses',
      metadata: { purpose: 'Event consumption' },
    });

    await neo4jService.createDependency({
      from: 'workers',
      to: 'redis',
      type: 'uses',
      metadata: { purpose: 'Build caching' },
    });

    await neo4jService.createDependency({
      from: 'workers',
      to: 'jenkins',
      type: 'uses',
      metadata: { purpose: 'Build and test execution' },
    });

    await neo4jService.createDependency({
      from: 'workers',
      to: 'neo4j',
      type: 'uses',
      metadata: { purpose: 'Instruction retrieval' },
    });

    // UI dependencies
    await neo4jService.createDependency({
      from: 'ui',
      to: 'api',
      type: 'calls',
      metadata: { purpose: 'REST API calls' },
    });

    // Sample service dependencies
    await neo4jService.createDependency({
      from: 'sample-service',
      to: 'redis',
      type: 'uses',
      metadata: { purpose: 'Caching' },
    });

    // Create instructions for services
    logger.info('Creating build/test instructions...');

    // API build instructions
    await neo4jService.createOrUpdateInstruction({
      id: 'api-build-1',
      type: 'build',
      serviceName: 'api',
      instructions: `
# API Build Instructions

## Prerequisites
- Node.js 18+
- npm or bun

## Build Steps
1. Install dependencies: \`npm ci\`
2. Run TypeScript compilation: \`npm run build\`
3. Run linting: \`npm run lint\`
4. Generate build artifacts in \`dist/\` folder

## Success Criteria
- All TypeScript files compile without errors
- No lint errors
- Build artifacts generated successfully
      `.trim(),
      priority: 100,
      conditions: {
        commitHashRequired: true,
        environmentSupported: ['development', 'staging', 'production'],
      },
      metadata: {
        estimatedDuration: 120, // seconds
        requiresCache: true,
      },
    });

    // API test instructions
    await neo4jService.createOrUpdateInstruction({
      id: 'api-test-1',
      type: 'test',
      serviceName: 'api',
      instructions: `
# API Test Instructions

## Test Types
1. **Unit Tests**: \`npm run test:unit\`
2. **Integration Tests**: \`npm run test:integration\`
3. **E2E Tests**: \`npm run test:e2e\`

## Environment Setup
- Start Redis: \`docker-compose up redis\`
- Start Kafka: \`docker-compose up kafka zookeeper\`
- Start Neo4j: \`docker-compose up neo4j\`

## Test Execution
\`\`\`bash
npm run test
\`\`\`

## Coverage Requirements
- Minimum 80% code coverage
- All critical paths covered
      `.trim(),
      priority: 90,
      conditions: {
        requiresInfrastructure: ['redis', 'kafka', 'neo4j'],
      },
      metadata: {
        estimatedDuration: 180,
        coverageThreshold: 80,
      },
    });

    // Workers build instructions
    await neo4jService.createOrUpdateInstruction({
      id: 'workers-build-1',
      type: 'build',
      serviceName: 'workers',
      instructions: `
# Workers Build Instructions

## Prerequisites
- Node.js 18+
- Docker (for containerized builds)

## Build Steps
1. Install dependencies: \`npm ci\`
2. Compile TypeScript: \`npm run build\`
3. Build Docker image: \`docker build -t callisto-workers .\`

## Success Criteria
- TypeScript compilation successful
- Docker image builds without errors
- All worker modules present in dist/
      `.trim(),
      priority: 100,
    });

    // UI build instructions
    await neo4jService.createOrUpdateInstruction({
      id: 'ui-build-1',
      type: 'build',
      serviceName: 'ui',
      instructions: `
# UI Build Instructions

## Prerequisites
- Node.js 18+
- Bun (optional, can use npm)

## Build Steps
1. Install dependencies: \`bun install\` or \`npm ci\`
2. Build production bundle: \`bun run build\` or \`npm run build\`
3. Verify build output in \`dist/\` folder

## Optimization
- Code splitting enabled
- Tree shaking applied
- Minification enabled
- Source maps generated

## Success Criteria
- Build completes without errors
- Bundle size under 500KB (gzipped)
- All assets properly hashed
      `.trim(),
      priority: 100,
      metadata: {
        bundleSizeLimit: 512000, // 500KB
      },
    });

    // Sample service instructions
    await neo4jService.createOrUpdateInstruction({
      id: 'sample-service-build-1',
      type: 'build',
      serviceName: 'sample-service',
      instructions: `
# Sample Service Build Instructions

## Build Steps
1. \`npm ci\`
2. \`npm run build\`
3. \`npm run test\`

## Docker Build
\`docker build -t sample-service .\`
      `.trim(),
      priority: 50,
    });

    // Deployment instructions
    await neo4jService.createOrUpdateInstruction({
      id: 'api-deploy-1',
      type: 'deploy',
      serviceName: 'api',
      instructions: `
# API Deployment Instructions

## Deployment Strategy
- **Development**: Direct deployment
- **Staging**: Blue-green deployment
- **Production**: Canary deployment with 10% traffic shift

## Steps
1. Build Docker image with version tag
2. Push image to registry
3. Update Kubernetes deployment
4. Run health checks
5. Monitor metrics for 5 minutes
6. Rollback if error rate > 1%

## Rollback Procedure
\`kubectl rollout undo deployment/api\`
      `.trim(),
      priority: 100,
      conditions: {
        requiresApproval: true,
        healthCheckRequired: true,
      },
    });

    logger.info('✅ Neo4j initialized successfully with sample data');
    
  } catch (error) {
    logger.error('Failed to initialize Neo4j data', { error });
    throw error;
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  initializeNeo4jData()
    .then(() => {
      logger.info('Initialization complete');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Initialization failed', { error });
      process.exit(1);
    });
}
