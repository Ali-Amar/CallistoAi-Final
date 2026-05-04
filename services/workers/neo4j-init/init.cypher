// CallistoAI Neo4j Initialization Script
// This script populates the Neo4j database with sample services, dependencies, and build instructions

// Create constraint for unique service IDs
CREATE CONSTRAINT service_id_unique IF NOT EXISTS FOR (s:Service) REQUIRE s.id IS UNIQUE;

// Clear existing data (optional - comment out if you want to preserve data)
MATCH (n) DETACH DELETE n;

// ========================================
// CREATE SERVICES
// ========================================

// Frontend Services
CREATE (ui:Service {
  id: 'ui',
  name: 'ui',
  type: 'frontend',
  status: 'healthy',
  version: '1.0.0',
  repository: 'https://github.com/CallistoAI/ui',
  framework: 'React + Vite',
  buildTool: 'npm',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Backend Services
CREATE (api:Service {
  id: 'api',
  name: 'api',
  type: 'backend',
  status: 'healthy',
  version: '1.0.0',
  repository: 'https://github.com/CallistoAI/api',
  framework: 'Node.js + Express',
  buildTool: 'npm',
  createdAt: datetime(),
  updatedAt: datetime()
});

CREATE (workers:Service {
  id: 'workers',
  name: 'workers',
  type: 'backend',
  status: 'healthy',
  version: '1.0.0',
  repository: 'https://github.com/CallistoAI/workers',
  framework: 'Node.js',
  buildTool: 'npm',
  createdAt: datetime(),
  updatedAt: datetime()
});

CREATE (mcpServer:Service {
  id: 'mcp-server',
  name: 'mcp-server',
  type: 'backend',
  status: 'healthy',
  version: '1.0.0',
  repository: 'https://github.com/CallistoAI/mcp-server',
  framework: 'Node.js + MCP SDK',
  buildTool: 'npm',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Sample Service
CREATE (sampleService:Service {
  id: 'sample-service',
  name: 'sample-service',
  type: 'backend',
  status: 'healthy',
  version: '1.0.0',
  repository: 'https://github.com/CallistoAI/sample-service',
  framework: 'Node.js',
  buildTool: 'npm',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Infrastructure Services
CREATE (database:Service {
  id: 'database',
  name: 'database',
  type: 'infrastructure',
  status: 'healthy',
  version: '5.15',
  technology: 'Neo4j',
  createdAt: datetime(),
  updatedAt: datetime()
});

CREATE (redis:Service {
  id: 'redis',
  name: 'redis',
  type: 'infrastructure',
  status: 'healthy',
  version: '7.0',
  technology: 'Redis',
  createdAt: datetime(),
  updatedAt: datetime()
});

CREATE (kafka:Service {
  id: 'kafka',
  name: 'kafka',
  type: 'infrastructure',
  status: 'healthy',
  version: '7.4.0',
  technology: 'Apache Kafka',
  createdAt: datetime(),
  updatedAt: datetime()
});

CREATE (jenkins:Service {
  id: 'jenkins',
  name: 'jenkins',
  type: 'infrastructure',
  status: 'healthy',
  version: 'lts-jdk17',
  technology: 'Jenkins',
  createdAt: datetime(),
  updatedAt: datetime()
});

// ========================================
// CREATE DEPENDENCIES
// ========================================

MATCH (ui:Service {id: 'ui'}), (api:Service {id: 'api'})
CREATE (ui)-[:DEPENDS_ON {type: 'runtime', required: true}]->(api);

MATCH (api:Service {id: 'api'}), (db:Service {id: 'database'})
CREATE (api)-[:DEPENDS_ON {type: 'runtime', required: true}]->(db);

MATCH (api:Service {id: 'api'}), (redis:Service {id: 'redis'})
CREATE (api)-[:DEPENDS_ON {type: 'runtime', required: true}]->(redis);

MATCH (api:Service {id: 'api'}), (kafka:Service {id: 'kafka'})
CREATE (api)-[:DEPENDS_ON {type: 'runtime', required: true}]->(kafka);

MATCH (workers:Service {id: 'workers'}), (kafka:Service {id: 'kafka'})
CREATE (workers)-[:DEPENDS_ON {type: 'runtime', required: true}]->(kafka);

MATCH (workers:Service {id: 'workers'}), (redis:Service {id: 'redis'})
CREATE (workers)-[:DEPENDS_ON {type: 'runtime', required: true}]->(redis);

MATCH (workers:Service {id: 'workers'}), (jenkins:Service {id: 'jenkins'})
CREATE (workers)-[:DEPENDS_ON {type: 'runtime', required: true}]->(jenkins);

MATCH (mcp:Service {id: 'mcp-server'}), (db:Service {id: 'database'})
CREATE (mcp)-[:DEPENDS_ON {type: 'runtime', required: true}]->(db);

MATCH (mcp:Service {id: 'mcp-server'}), (kafka:Service {id: 'kafka'})
CREATE (mcp)-[:DEPENDS_ON {type: 'runtime', required: true}]->(kafka);

MATCH (mcp:Service {id: 'mcp-server'}), (redis:Service {id: 'redis'})
CREATE (mcp)-[:DEPENDS_ON {type: 'runtime', required: true}]->(redis);

MATCH (mcp:Service {id: 'mcp-server'}), (jenkins:Service {id: 'jenkins'})
CREATE (mcp)-[:DEPENDS_ON {type: 'runtime', required: true}]->(jenkins);

MATCH (sample:Service {id: 'sample-service'}), (db:Service {id: 'database'})
CREATE (sample)-[:DEPENDS_ON {type: 'runtime', required: false}]->(db);

// ========================================
// CREATE BUILD INSTRUCTIONS
// ========================================

// UI Build Instructions
MATCH (ui:Service {id: 'ui'})
CREATE (ui)-[:HAS_INSTRUCTION]->(uiBuild:Instruction {
  id: 'ui-build',
  type: 'build',
  name: 'UI Build Process',
  steps: ['npm ci', 'npm run lint', 'npm run build'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'production'},
  estimatedDuration: 120,
  priority: 1,
  createdAt: datetime()
});

MATCH (ui:Service {id: 'ui'})
CREATE (ui)-[:HAS_INSTRUCTION]->(uiTest:Instruction {
  id: 'ui-test',
  type: 'test',
  name: 'UI Test Process',
  steps: ['npm ci', 'npm run test'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'test'},
  estimatedDuration: 60,
  priority: 2,
  createdAt: datetime()
});

MATCH (ui:Service {id: 'ui'})
CREATE (ui)-[:HAS_INSTRUCTION]->(uiDeploy:Instruction {
  id: 'ui-deploy',
  type: 'deploy',
  name: 'UI Deploy Process',
  steps: ['npm run build', 'docker build -t callisto-ui .', 'docker push callisto-ui'],
  requiredTools: ['npm', 'docker'],
  environment: {NODE_ENV: 'production'},
  estimatedDuration: 180,
  priority: 3,
  createdAt: datetime()
});

// API Build Instructions
MATCH (api:Service {id: 'api'})
CREATE (api)-[:HAS_INSTRUCTION]->(apiBuild:Instruction {
  id: 'api-build',
  type: 'build',
  name: 'API Build Process',
  steps: ['npm ci', 'npm run lint', 'npm test', 'npm run build'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'production'},
  estimatedDuration: 180,
  priority: 1,
  createdAt: datetime()
});

MATCH (api:Service {id: 'api'})
CREATE (api)-[:HAS_INSTRUCTION]->(apiTest:Instruction {
  id: 'api-test',
  type: 'test',
  name: 'API Test Process',
  steps: ['npm ci', 'npm run test:unit', 'npm run test:integration'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'test'},
  estimatedDuration: 120,
  priority: 2,
  createdAt: datetime()
});

MATCH (api:Service {id: 'api'})
CREATE (api)-[:HAS_INSTRUCTION]->(apiDeploy:Instruction {
  id: 'api-deploy',
  type: 'deploy',
  name: 'API Deploy Process',
  steps: ['npm run build', 'docker build -t callisto-api .', 'docker push callisto-api'],
  requiredTools: ['npm', 'docker'],
  environment: {NODE_ENV: 'production'},
  estimatedDuration: 200,
  priority: 3,
  createdAt: datetime()
});

// Workers Build Instructions
MATCH (workers:Service {id: 'workers'})
CREATE (workers)-[:HAS_INSTRUCTION]->(workersBuild:Instruction {
  id: 'workers-build',
  type: 'build',
  name: 'Workers Build Process',
  steps: ['npm ci', 'npm run build'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'production'},
  estimatedDuration: 120,
  priority: 1,
  createdAt: datetime()
});

MATCH (workers:Service {id: 'workers'})
CREATE (workers)-[:HAS_INSTRUCTION]->(workersTest:Instruction {
  id: 'workers-test',
  type: 'test',
  name: 'Workers Test Process',
  steps: ['npm ci', 'npm run test'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'test'},
  estimatedDuration: 90,
  priority: 2,
  createdAt: datetime()
});

// MCP Server Build Instructions
MATCH (mcp:Service {id: 'mcp-server'})
CREATE (mcp)-[:HAS_INSTRUCTION]->(mcpBuild:Instruction {
  id: 'mcp-build',
  type: 'build',
  name: 'MCP Server Build Process',
  steps: ['npm ci', 'npm run build'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'production'},
  estimatedDuration: 100,
  priority: 1,
  createdAt: datetime()
});

// Sample Service Build Instructions
MATCH (sample:Service {id: 'sample-service'})
CREATE (sample)-[:HAS_INSTRUCTION]->(sampleBuild:Instruction {
  id: 'sample-build',
  type: 'build',
  name: 'Sample Service Build Process',
  steps: ['npm ci', 'npm run build'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'production'},
  estimatedDuration: 90,
  priority: 1,
  createdAt: datetime()
});

MATCH (sample:Service {id: 'sample-service'})
CREATE (sample)-[:HAS_INSTRUCTION]->(sampleTest:Instruction {
  id: 'sample-test',
  type: 'test',
  name: 'Sample Service Test Process',
  steps: ['npm ci', 'npm run test'],
  requiredTools: ['npm', 'node'],
  environment: {NODE_ENV: 'test'},
  estimatedDuration: 60,
  priority: 2,
  createdAt: datetime()
});

// ========================================
// CREATE SAMPLE BUILD HISTORY
// ========================================

MATCH (api:Service {id: 'api'})
CREATE (api)-[:HAS_BUILD]->(build1:Build {
  id: 'build-001',
  buildNumber: 42,
  status: 'SUCCESS',
  branch: 'main',
  commit: 'abc123',
  duration: 180,
  timestamp: datetime() - duration('P1D'),
  environment: 'production'
});

MATCH (api:Service {id: 'api'})
CREATE (api)-[:HAS_BUILD]->(build2:Build {
  id: 'build-002',
  buildNumber: 43,
  status: 'FAILURE',
  branch: 'main',
  commit: 'def456',
  duration: 120,
  timestamp: datetime() - duration('PT12H'),
  environment: 'production',
  errorMessage: 'TypeScript compilation failed'
});

MATCH (ui:Service {id: 'ui'})
CREATE (ui)-[:HAS_BUILD]->(build3:Build {
  id: 'build-003',
  buildNumber: 28,
  status: 'SUCCESS',
  branch: 'main',
  commit: 'ghi789',
  duration: 110,
  timestamp: datetime() - duration('PT6H'),
  environment: 'production'
});

// ========================================
// CREATE ENVIRONMENTS
// ========================================

CREATE (dev:Environment {
  id: 'development',
  name: 'Development',
  type: 'dev',
  url: 'http://localhost:3000',
  active: true
});

CREATE (staging:Environment {
  id: 'staging',
  name: 'Staging',
  type: 'staging',
  url: 'https://staging.callisto.ai',
  active: true
});

CREATE (prod:Environment {
  id: 'production',
  name: 'Production',
  type: 'prod',
  url: 'https://callisto.ai',
  active: true
});

// Link services to environments
MATCH (api:Service {id: 'api'}), (dev:Environment {id: 'development'})
CREATE (api)-[:DEPLOYED_TO {status: 'active', deployedAt: datetime()}]->(dev);

MATCH (api:Service {id: 'api'}), (staging:Environment {id: 'staging'})
CREATE (api)-[:DEPLOYED_TO {status: 'active', deployedAt: datetime()}]->(staging);

MATCH (api:Service {id: 'api'}), (prod:Environment {id: 'production'})
CREATE (api)-[:DEPLOYED_TO {status: 'active', deployedAt: datetime()}]->(prod);

// ========================================
// VERIFICATION QUERIES
// ========================================

// Return summary of created data
MATCH (s:Service)
WITH count(s) as serviceCount
MATCH (i:Instruction)
WITH serviceCount, count(i) as instructionCount
MATCH (b:Build)
WITH serviceCount, instructionCount, count(b) as buildCount
MATCH ()-[r:DEPENDS_ON]->()
WITH serviceCount, instructionCount, buildCount, count(r) as dependencyCount
MATCH (e:Environment)
RETURN 
  serviceCount as Services,
  instructionCount as Instructions,
  buildCount as SampleBuilds,
  dependencyCount as Dependencies,
  count(e) as Environments;
