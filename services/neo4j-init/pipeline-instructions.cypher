/**
 * Pipeline Instructions for CallistoAI
 * 
 * This file contains Cypher queries to create and manage pipeline instruction nodes
 * that guide the AI in building, testing, and deploying projects.
 * 
 * Usage:
 * Run in Neo4j Browser or via HTTP API after running cypher-init.cypher
 */

// ============================================================================
// PIPELINE INSTRUCTION CONSTRAINTS & INDEXES
// ============================================================================

CREATE CONSTRAINT IF NOT EXISTS FOR (pi:PipelineInstruction) REQUIRE pi.id IS UNIQUE;
CREATE CONSTRAINT IF NOT EXISTS FOR (s:Stage) REQUIRE s.id IS UNIQUE;
CREATE CONSTRAINT IF NOT EXISTS FOR (t:Task) REQUIRE t.id IS UNIQUE;

CREATE INDEX IF NOT EXISTS FOR (pi:PipelineInstruction) ON (pi.projectType);
CREATE INDEX IF NOT EXISTS FOR (pi:PipelineInstruction) ON (pi.language);
CREATE INDEX IF NOT EXISTS FOR (s:Stage) ON (s.name);
CREATE INDEX IF NOT EXISTS FOR (t:Task) ON (t.name);

// ============================================================================
// PIPELINE INSTRUCTION TEMPLATES
// ============================================================================

// NodeJS Project Pipeline
CREATE (nodePipeline:PipelineInstruction {
  id: 'pipeline:nodejs',
  projectType: 'nodejs',
  language: 'javascript',
  framework: 'express',
  description: 'Standard Node.js build pipeline with npm',
  buildCommand: 'npm ci && npm run build',
  testCommand: 'npm test',
  dockerBuild: true,
  cacheEnabled: true,
  parallelizable: true,
  timeout: 600000,
  requiredCredentials: ['npm'],
  metadata: '{"packageManager":"npm","nodeVersion":">=18"}',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Create stages for NodeJS pipeline
CREATE (nodeInstall:Stage {
  id: 'stage:nodejs:install',
  name: 'install',
  description: 'Install dependencies',
  command: 'npm ci',
  order: 1,
  timeout: 180000,
  cacheable: true,
  cacheKey: 'package-lock.json',
  createdAt: datetime()
})

CREATE (nodeLint:Stage {
  id: 'stage:nodejs:lint',
  name: 'lint',
  description: 'Run linting checks',
  command: 'npm run lint',
  order: 2,
  timeout: 60000,
  optional: true,
  continueOnError: true,
  createdAt: datetime()
})

CREATE (nodeTest:Stage {
  id: 'stage:nodejs:test',
  name: 'test',
  description: 'Run unit tests',
  command: 'npm test',
  order: 3,
  timeout: 300000,
  collectCoverage: true,
  coverageThreshold: 80,
  createdAt: datetime()
})

CREATE (nodeBuild:Stage {
  id: 'stage:nodejs:build',
  name: 'build',
  description: 'Build project',
  command: 'npm run build',
  order: 4,
  timeout: 180000,
  artifacts: '["dist/**/*"]',
  createdAt: datetime()
})

CREATE (nodeDocker:Stage {
  id: 'stage:nodejs:docker',
  name: 'docker',
  description: 'Build Docker image',
  command: 'docker build -t ${IMAGE_NAME}:${VERSION} .',
  order: 5,
  timeout: 300000,
  requiredCredentials: ['docker'],
  createdAt: datetime()
});

// Link stages to NodeJS pipeline
MATCH (p:PipelineInstruction {id: 'pipeline:nodejs'})
MATCH (s1:Stage {id: 'stage:nodejs:install'})
MATCH (s2:Stage {id: 'stage:nodejs:lint'})
MATCH (s3:Stage {id: 'stage:nodejs:test'})
MATCH (s4:Stage {id: 'stage:nodejs:build'})
MATCH (s5:Stage {id: 'stage:nodejs:docker'})
CREATE (p)-[:HAS_STAGE {order: 1}]->(s1)
CREATE (p)-[:HAS_STAGE {order: 2}]->(s2)
CREATE (p)-[:HAS_STAGE {order: 3}]->(s3)
CREATE (p)-[:HAS_STAGE {order: 4}]->(s4)
CREATE (p)-[:HAS_STAGE {order: 5}]->(s5)
CREATE (s1)-[:NEXT_STAGE]->(s2)
CREATE (s2)-[:NEXT_STAGE]->(s3)
CREATE (s3)-[:NEXT_STAGE]->(s4)
CREATE (s4)-[:NEXT_STAGE]->(s5);

// TypeScript Project Pipeline
CREATE (tsPipeline:PipelineInstruction {
  id: 'pipeline:typescript',
  projectType: 'typescript',
  language: 'typescript',
  framework: 'express',
  description: 'TypeScript build pipeline with type checking',
  buildCommand: 'npm ci && npm run build',
  testCommand: 'npm test',
  dockerBuild: true,
  cacheEnabled: true,
  parallelizable: true,
  timeout: 900000,
  requiredCredentials: ['npm'],
  metadata: '{"packageManager":"npm","nodeVersion":">=18","typescript":">=5.0"}',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Create stages for TypeScript pipeline
CREATE (tsInstall:Stage {
  id: 'stage:typescript:install',
  name: 'install',
  description: 'Install dependencies',
  command: 'npm ci',
  order: 1,
  timeout: 180000,
  cacheable: true,
  cacheKey: 'package-lock.json',
  createdAt: datetime()
})

CREATE (tsTypecheck:Stage {
  id: 'stage:typescript:typecheck',
  name: 'typecheck',
  description: 'Run TypeScript type checking',
  command: 'npm run typecheck',
  order: 2,
  timeout: 120000,
  failFast: true,
  createdAt: datetime()
})

CREATE (tsLint:Stage {
  id: 'stage:typescript:lint',
  name: 'lint',
  description: 'Run ESLint',
  command: 'npm run lint',
  order: 3,
  timeout: 60000,
  optional: false,
  createdAt: datetime()
})

CREATE (tsTest:Stage {
  id: 'stage:typescript:test',
  name: 'test',
  description: 'Run tests with coverage',
  command: 'npm run test:coverage',
  order: 4,
  timeout: 300000,
  collectCoverage: true,
  coverageThreshold: 80,
  createdAt: datetime()
})

CREATE (tsBuild:Stage {
  id: 'stage:typescript:build',
  name: 'build',
  description: 'Compile TypeScript',
  command: 'npm run build',
  order: 5,
  timeout: 180000,
  artifacts: '["dist/**/*"]',
  createdAt: datetime()
})

CREATE (tsDocker:Stage {
  id: 'stage:typescript:docker',
  name: 'docker',
  description: 'Build and tag Docker image',
  command: 'docker build -t ${IMAGE_NAME}:${VERSION} .',
  order: 6,
  timeout: 300000,
  requiredCredentials: ['docker'],
  createdAt: datetime()
});

// Link stages to TypeScript pipeline
MATCH (p:PipelineInstruction {id: 'pipeline:typescript'})
MATCH (s1:Stage {id: 'stage:typescript:install'})
MATCH (s2:Stage {id: 'stage:typescript:typecheck'})
MATCH (s3:Stage {id: 'stage:typescript:lint'})
MATCH (s4:Stage {id: 'stage:typescript:test'})
MATCH (s5:Stage {id: 'stage:typescript:build'})
MATCH (s6:Stage {id: 'stage:typescript:docker'})
CREATE (p)-[:HAS_STAGE {order: 1}]->(s1)
CREATE (p)-[:HAS_STAGE {order: 2}]->(s2)
CREATE (p)-[:HAS_STAGE {order: 3}]->(s3)
CREATE (p)-[:HAS_STAGE {order: 4}]->(s4)
CREATE (p)-[:HAS_STAGE {order: 5}]->(s5)
CREATE (p)-[:HAS_STAGE {order: 6}]->(s6)
CREATE (s1)-[:NEXT_STAGE]->(s2)
CREATE (s2)-[:NEXT_STAGE]->(s3)
CREATE (s3)-[:NEXT_STAGE]->(s4)
CREATE (s4)-[:NEXT_STAGE]->(s5)
CREATE (s5)-[:NEXT_STAGE]->(s6);

// Python Project Pipeline
CREATE (pyPipeline:PipelineInstruction {
  id: 'pipeline:python',
  projectType: 'python',
  language: 'python',
  framework: 'flask',
  description: 'Python build pipeline with pip/poetry',
  buildCommand: 'pip install -r requirements.txt',
  testCommand: 'pytest',
  dockerBuild: true,
  cacheEnabled: true,
  parallelizable: true,
  timeout: 600000,
  requiredCredentials: ['pypi'],
  metadata: '{"packageManager":"pip","pythonVersion":">=3.9"}',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Create stages for Python pipeline
CREATE (pyInstall:Stage {
  id: 'stage:python:install',
  name: 'install',
  description: 'Install Python dependencies',
  command: 'pip install -r requirements.txt',
  order: 1,
  timeout: 180000,
  cacheable: true,
  cacheKey: 'requirements.txt',
  createdAt: datetime()
})

CREATE (pyLint:Stage {
  id: 'stage:python:lint',
  name: 'lint',
  description: 'Run flake8/pylint',
  command: 'flake8 . && pylint src/',
  order: 2,
  timeout: 60000,
  optional: true,
  createdAt: datetime()
})

CREATE (pyTest:Stage {
  id: 'stage:python:test',
  name: 'test',
  description: 'Run pytest with coverage',
  command: 'pytest --cov=src --cov-report=xml',
  order: 3,
  timeout: 300000,
  collectCoverage: true,
  coverageThreshold: 75,
  createdAt: datetime()
})

CREATE (pyDocker:Stage {
  id: 'stage:python:docker',
  name: 'docker',
  description: 'Build Docker image',
  command: 'docker build -t ${IMAGE_NAME}:${VERSION} .',
  order: 4,
  timeout: 300000,
  requiredCredentials: ['docker'],
  createdAt: datetime()
});

// Link stages to Python pipeline
MATCH (p:PipelineInstruction {id: 'pipeline:python'})
MATCH (s1:Stage {id: 'stage:python:install'})
MATCH (s2:Stage {id: 'stage:python:lint'})
MATCH (s3:Stage {id: 'stage:python:test'})
MATCH (s4:Stage {id: 'stage:python:docker'})
CREATE (p)-[:HAS_STAGE {order: 1}]->(s1)
CREATE (p)-[:HAS_STAGE {order: 2}]->(s2)
CREATE (p)-[:HAS_STAGE {order: 3}]->(s3)
CREATE (p)-[:HAS_STAGE {order: 4}]->(s4)
CREATE (s1)-[:NEXT_STAGE]->(s2)
CREATE (s2)-[:NEXT_STAGE]->(s3)
CREATE (s3)-[:NEXT_STAGE]->(s4);

// Java/Maven Project Pipeline
CREATE (javaPipeline:PipelineInstruction {
  id: 'pipeline:java',
  projectType: 'java',
  language: 'java',
  framework: 'spring',
  description: 'Java Maven/Gradle build pipeline',
  buildCommand: 'mvn clean package -DskipTests',
  testCommand: 'mvn test',
  dockerBuild: true,
  cacheEnabled: true,
  parallelizable: false,
  timeout: 1200000,
  requiredCredentials: ['maven'],
  metadata: '{"buildTool":"maven","javaVersion":">=17"}',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Create stages for Java pipeline
CREATE (javaCompile:Stage {
  id: 'stage:java:compile',
  name: 'compile',
  description: 'Compile Java sources',
  command: 'mvn compile',
  order: 1,
  timeout: 180000,
  cacheable: true,
  cacheKey: 'pom.xml',
  createdAt: datetime()
})

CREATE (javaTest:Stage {
  id: 'stage:java:test',
  name: 'test',
  description: 'Run JUnit tests',
  command: 'mvn test',
  order: 2,
  timeout: 300000,
  collectCoverage: true,
  coverageThreshold: 70,
  createdAt: datetime()
})

CREATE (javaPackage:Stage {
  id: 'stage:java:package',
  name: 'package',
  description: 'Package JAR/WAR',
  command: 'mvn package -DskipTests',
  order: 3,
  timeout: 180000,
  artifacts: '["target/*.jar", "target/*.war"]',
  createdAt: datetime()
})

CREATE (javaDocker:Stage {
  id: 'stage:java:docker',
  name: 'docker',
  description: 'Build Docker image',
  command: 'docker build -t ${IMAGE_NAME}:${VERSION} .',
  order: 4,
  timeout: 300000,
  requiredCredentials: ['docker'],
  createdAt: datetime()
});

// Link stages to Java pipeline
MATCH (p:PipelineInstruction {id: 'pipeline:java'})
MATCH (s1:Stage {id: 'stage:java:compile'})
MATCH (s2:Stage {id: 'stage:java:test'})
MATCH (s3:Stage {id: 'stage:java:package'})
MATCH (s4:Stage {id: 'stage:java:docker'})
CREATE (p)-[:HAS_STAGE {order: 1}]->(s1)
CREATE (p)-[:HAS_STAGE {order: 2}]->(s2)
CREATE (p)-[:HAS_STAGE {order: 3}]->(s3)
CREATE (p)-[:HAS_STAGE {order: 4}]->(s4)
CREATE (s1)-[:NEXT_STAGE]->(s2)
CREATE (s2)-[:NEXT_STAGE]->(s3)
CREATE (s3)-[:NEXT_STAGE]->(s4);

// Go Project Pipeline
CREATE (goPipeline:PipelineInstruction {
  id: 'pipeline:go',
  projectType: 'go',
  language: 'go',
  framework: 'gin',
  description: 'Go build pipeline with modules',
  buildCommand: 'go build -o app ./...',
  testCommand: 'go test -v ./...',
  dockerBuild: true,
  cacheEnabled: true,
  parallelizable: true,
  timeout: 600000,
  requiredCredentials: [],
  metadata: '{"goVersion":">=1.21"}',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Create stages for Go pipeline
CREATE (goMod:Stage {
  id: 'stage:go:mod',
  name: 'mod',
  description: 'Download Go modules',
  command: 'go mod download',
  order: 1,
  timeout: 180000,
  cacheable: true,
  cacheKey: 'go.sum',
  createdAt: datetime()
})

CREATE (goLint:Stage {
  id: 'stage:go:lint',
  name: 'lint',
  description: 'Run golangci-lint',
  command: 'golangci-lint run',
  order: 2,
  timeout: 60000,
  optional: true,
  createdAt: datetime()
})

CREATE (goTest:Stage {
  id: 'stage:go:test',
  name: 'test',
  description: 'Run Go tests',
  command: 'go test -v -coverprofile=coverage.out ./...',
  order: 3,
  timeout: 300000,
  collectCoverage: true,
  coverageThreshold: 70,
  createdAt: datetime()
})

CREATE (goBuild:Stage {
  id: 'stage:go:build',
  name: 'build',
  description: 'Build Go binary',
  command: 'CGO_ENABLED=0 go build -o app ./cmd/...',
  order: 4,
  timeout: 180000,
  artifacts: '["app"]',
  createdAt: datetime()
})

CREATE (goDocker:Stage {
  id: 'stage:go:docker',
  name: 'docker',
  description: 'Build Docker image',
  command: 'docker build -t ${IMAGE_NAME}:${VERSION} .',
  order: 5,
  timeout: 300000,
  requiredCredentials: ['docker'],
  createdAt: datetime()
});

// Link stages to Go pipeline
MATCH (p:PipelineInstruction {id: 'pipeline:go'})
MATCH (s1:Stage {id: 'stage:go:mod'})
MATCH (s2:Stage {id: 'stage:go:lint'})
MATCH (s3:Stage {id: 'stage:go:test'})
MATCH (s4:Stage {id: 'stage:go:build'})
MATCH (s5:Stage {id: 'stage:go:docker'})
CREATE (p)-[:HAS_STAGE {order: 1}]->(s1)
CREATE (p)-[:HAS_STAGE {order: 2}]->(s2)
CREATE (p)-[:HAS_STAGE {order: 3}]->(s3)
CREATE (p)-[:HAS_STAGE {order: 4}]->(s4)
CREATE (p)-[:HAS_STAGE {order: 5}]->(s5)
CREATE (s1)-[:NEXT_STAGE]->(s2)
CREATE (s2)-[:NEXT_STAGE]->(s3)
CREATE (s3)-[:NEXT_STAGE]->(s4)
CREATE (s4)-[:NEXT_STAGE]->(s5);

// React/Vite Project Pipeline
CREATE (reactPipeline:PipelineInstruction {
  id: 'pipeline:react',
  projectType: 'react',
  language: 'typescript',
  framework: 'vite',
  description: 'React/Vite build pipeline for frontend',
  buildCommand: 'npm ci && npm run build',
  testCommand: 'npm test',
  dockerBuild: true,
  cacheEnabled: true,
  parallelizable: true,
  timeout: 600000,
  requiredCredentials: ['npm'],
  metadata: '{"packageManager":"npm","bundler":"vite"}',
  createdAt: datetime(),
  updatedAt: datetime()
});

// Create stages for React pipeline
CREATE (reactInstall:Stage {
  id: 'stage:react:install',
  name: 'install',
  description: 'Install dependencies',
  command: 'npm ci',
  order: 1,
  timeout: 180000,
  cacheable: true,
  cacheKey: 'package-lock.json',
  createdAt: datetime()
})

CREATE (reactLint:Stage {
  id: 'stage:react:lint',
  name: 'lint',
  description: 'Run ESLint',
  command: 'npm run lint',
  order: 2,
  timeout: 60000,
  optional: false,
  createdAt: datetime()
})

CREATE (reactTest:Stage {
  id: 'stage:react:test',
  name: 'test',
  description: 'Run Vitest tests',
  command: 'npm run test:coverage',
  order: 3,
  timeout: 300000,
  collectCoverage: true,
  coverageThreshold: 70,
  createdAt: datetime()
})

CREATE (reactBuild:Stage {
  id: 'stage:react:build',
  name: 'build',
  description: 'Build production bundle',
  command: 'npm run build',
  order: 4,
  timeout: 180000,
  artifacts: '["dist/**/*"]',
  createdAt: datetime()
})

CREATE (reactDocker:Stage {
  id: 'stage:react:docker',
  name: 'docker',
  description: 'Build Docker image with nginx',
  command: 'docker build -t ${IMAGE_NAME}:${VERSION} .',
  order: 5,
  timeout: 300000,
  requiredCredentials: ['docker'],
  createdAt: datetime()
});

// Link stages to React pipeline
MATCH (p:PipelineInstruction {id: 'pipeline:react'})
MATCH (s1:Stage {id: 'stage:react:install'})
MATCH (s2:Stage {id: 'stage:react:lint'})
MATCH (s3:Stage {id: 'stage:react:test'})
MATCH (s4:Stage {id: 'stage:react:build'})
MATCH (s5:Stage {id: 'stage:react:docker'})
CREATE (p)-[:HAS_STAGE {order: 1}]->(s1)
CREATE (p)-[:HAS_STAGE {order: 2}]->(s2)
CREATE (p)-[:HAS_STAGE {order: 3}]->(s3)
CREATE (p)-[:HAS_STAGE {order: 4}]->(s4)
CREATE (p)-[:HAS_STAGE {order: 5}]->(s5)
CREATE (s1)-[:NEXT_STAGE]->(s2)
CREATE (s2)-[:NEXT_STAGE]->(s3)
CREATE (s3)-[:NEXT_STAGE]->(s4)
CREATE (s4)-[:NEXT_STAGE]->(s5);
