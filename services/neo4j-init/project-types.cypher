/**
 * Project Type Detection Instructions for CallistoAI
 * 
 * This file contains Cypher queries to create project type detection patterns
 * that help the AI identify and classify repositories automatically.
 * 
 * Usage:
 * Run in Neo4j Browser or via HTTP API after running cypher-init.cypher
 */

// ============================================================================
// PROJECT TYPE CONSTRAINTS & INDEXES
// ============================================================================

CREATE CONSTRAINT IF NOT EXISTS FOR (pt:ProjectType) REQUIRE pt.id IS UNIQUE;
CREATE CONSTRAINT IF NOT EXISTS FOR (fp:FilePattern) REQUIRE fp.id IS UNIQUE;
CREATE CONSTRAINT IF NOT EXISTS FOR (dc:DetectionCriteria) REQUIRE dc.id IS UNIQUE;

CREATE INDEX IF NOT EXISTS FOR (pt:ProjectType) ON (pt.language);
CREATE INDEX IF NOT EXISTS FOR (fp:FilePattern) ON (fp.pattern);

// ============================================================================
// PROJECT TYPE DEFINITIONS
// ============================================================================

// NodeJS Project Type
CREATE (nodejs:ProjectType {
  id: 'projecttype:nodejs',
  name: 'Node.js',
  language: 'javascript',
  description: 'Node.js/JavaScript project',
  priority: 10,
  indicators: '["package.json", "node_modules", ".npmrc"]',
  buildTools: '["npm", "yarn", "pnpm"]',
  testFrameworks: '["jest", "mocha", "vitest", "ava"]',
  defaultBuildCommand: 'npm ci && npm run build',
  defaultTestCommand: 'npm test',
  defaultDockerBase: 'node:20-alpine',
  createdAt: datetime()
});

// Create file patterns for NodeJS detection
CREATE (packageJson:FilePattern {
  id: 'pattern:nodejs:package.json',
  pattern: 'package.json',
  matchType: 'exact',
  weight: 100,
  required: true,
  createdAt: datetime()
})

CREATE (nodeModules:FilePattern {
  id: 'pattern:nodejs:node_modules',
  pattern: 'node_modules',
  matchType: 'directory',
  weight: 50,
  required: false,
  createdAt: datetime()
})

CREATE (npmrc:FilePattern {
  id: 'pattern:nodejs:.npmrc',
  pattern: '.npmrc',
  matchType: 'exact',
  weight: 30,
  required: false,
  createdAt: datetime()
});

// Link patterns to NodeJS
MATCH (pt:ProjectType {id: 'projecttype:nodejs'})
MATCH (p1:FilePattern {id: 'pattern:nodejs:package.json'})
MATCH (p2:FilePattern {id: 'pattern:nodejs:node_modules'})
MATCH (p3:FilePattern {id: 'pattern:nodejs:.npmrc'})
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p1)
CREATE (pt)-[:DETECTED_BY {weight: 50}]->(p2)
CREATE (pt)-[:DETECTED_BY {weight: 30}]->(p3);

// TypeScript Project Type
CREATE (typescript:ProjectType {
  id: 'projecttype:typescript',
  name: 'TypeScript',
  language: 'typescript',
  description: 'TypeScript project (Node.js based)',
  priority: 15,
  indicators: '["tsconfig.json", "*.ts", "*.tsx"]',
  buildTools: '["tsc", "tsx", "esbuild"]',
  testFrameworks: '["jest", "vitest", "mocha"]',
  defaultBuildCommand: 'npm ci && npm run build',
  defaultTestCommand: 'npm run test',
  defaultDockerBase: 'node:20-alpine',
  createdAt: datetime()
});

// Create file patterns for TypeScript detection
CREATE (tsconfig:FilePattern {
  id: 'pattern:typescript:tsconfig.json',
  pattern: 'tsconfig.json',
  matchType: 'exact',
  weight: 100,
  required: true,
  createdAt: datetime()
})

CREATE (tsFile:FilePattern {
  id: 'pattern:typescript:*.ts',
  pattern: '*.ts',
  matchType: 'glob',
  weight: 80,
  required: false,
  createdAt: datetime()
})

CREATE (tsxFile:FilePattern {
  id: 'pattern:typescript:*.tsx',
  pattern: '*.tsx',
  matchType: 'glob',
  weight: 80,
  required: false,
  createdAt: datetime()
});

// Link patterns to TypeScript
MATCH (pt:ProjectType {id: 'projecttype:typescript'})
MATCH (p1:FilePattern {id: 'pattern:typescript:tsconfig.json'})
MATCH (p2:FilePattern {id: 'pattern:typescript:*.ts'})
MATCH (p3:FilePattern {id: 'pattern:typescript:*.tsx'})
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p1)
CREATE (pt)-[:DETECTED_BY {weight: 80}]->(p2)
CREATE (pt)-[:DETECTED_BY {weight: 80}]->(p3);

// Python Project Type
CREATE (python:ProjectType {
  id: 'projecttype:python',
  name: 'Python',
  language: 'python',
  description: 'Python project',
  priority: 10,
  indicators: '["requirements.txt", "setup.py", "pyproject.toml", "Pipfile"]',
  buildTools: '["pip", "poetry", "pipenv", "uv"]',
  testFrameworks: '["pytest", "unittest", "nose"]',
  defaultBuildCommand: 'pip install -r requirements.txt',
  defaultTestCommand: 'pytest',
  defaultDockerBase: 'python:3.11-slim',
  createdAt: datetime()
});

// Create file patterns for Python detection
CREATE (requirements:FilePattern {
  id: 'pattern:python:requirements.txt',
  pattern: 'requirements.txt',
  matchType: 'exact',
  weight: 90,
  required: false,
  createdAt: datetime()
})

CREATE (pyproject:FilePattern {
  id: 'pattern:python:pyproject.toml',
  pattern: 'pyproject.toml',
  matchType: 'exact',
  weight: 100,
  required: false,
  createdAt: datetime()
})

CREATE (setupPy:FilePattern {
  id: 'pattern:python:setup.py',
  pattern: 'setup.py',
  matchType: 'exact',
  weight: 80,
  required: false,
  createdAt: datetime()
})

CREATE (pipfile:FilePattern {
  id: 'pattern:python:Pipfile',
  pattern: 'Pipfile',
  matchType: 'exact',
  weight: 85,
  required: false,
  createdAt: datetime()
});

// Link patterns to Python
MATCH (pt:ProjectType {id: 'projecttype:python'})
MATCH (p1:FilePattern {id: 'pattern:python:requirements.txt'})
MATCH (p2:FilePattern {id: 'pattern:python:pyproject.toml'})
MATCH (p3:FilePattern {id: 'pattern:python:setup.py'})
MATCH (p4:FilePattern {id: 'pattern:python:Pipfile'})
CREATE (pt)-[:DETECTED_BY {weight: 90}]->(p1)
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p2)
CREATE (pt)-[:DETECTED_BY {weight: 80}]->(p3)
CREATE (pt)-[:DETECTED_BY {weight: 85}]->(p4);

// Java Project Type
CREATE (java:ProjectType {
  id: 'projecttype:java',
  name: 'Java',
  language: 'java',
  description: 'Java project (Maven/Gradle)',
  priority: 10,
  indicators: '["pom.xml", "build.gradle", "*.java"]',
  buildTools: '["maven", "gradle", "ant"]',
  testFrameworks: '["junit", "testng", "mockito"]',
  defaultBuildCommand: 'mvn clean package -DskipTests',
  defaultTestCommand: 'mvn test',
  defaultDockerBase: 'eclipse-temurin:17-jdk-alpine',
  createdAt: datetime()
});

// Create file patterns for Java detection
CREATE (pomXml:FilePattern {
  id: 'pattern:java:pom.xml',
  pattern: 'pom.xml',
  matchType: 'exact',
  weight: 100,
  required: false,
  isMaven: true,
  createdAt: datetime()
})

CREATE (buildGradle:FilePattern {
  id: 'pattern:java:build.gradle',
  pattern: 'build.gradle',
  matchType: 'exact',
  weight: 100,
  required: false,
  isGradle: true,
  createdAt: datetime()
})

CREATE (buildGradleKts:FilePattern {
  id: 'pattern:java:build.gradle.kts',
  pattern: 'build.gradle.kts',
  matchType: 'exact',
  weight: 100,
  required: false,
  isGradle: true,
  createdAt: datetime()
});

// Link patterns to Java
MATCH (pt:ProjectType {id: 'projecttype:java'})
MATCH (p1:FilePattern {id: 'pattern:java:pom.xml'})
MATCH (p2:FilePattern {id: 'pattern:java:build.gradle'})
MATCH (p3:FilePattern {id: 'pattern:java:build.gradle.kts'})
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p1)
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p2)
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p3);

// Go Project Type
CREATE (go:ProjectType {
  id: 'projecttype:go',
  name: 'Go',
  language: 'go',
  description: 'Go/Golang project',
  priority: 10,
  indicators: '["go.mod", "go.sum", "*.go"]',
  buildTools: '["go"]',
  testFrameworks: '["testing", "testify", "ginkgo"]',
  defaultBuildCommand: 'go build -o app ./...',
  defaultTestCommand: 'go test -v ./...',
  defaultDockerBase: 'golang:1.21-alpine',
  createdAt: datetime()
});

// Create file patterns for Go detection
CREATE (goMod:FilePattern {
  id: 'pattern:go:go.mod',
  pattern: 'go.mod',
  matchType: 'exact',
  weight: 100,
  required: true,
  createdAt: datetime()
})

CREATE (goSum:FilePattern {
  id: 'pattern:go:go.sum',
  pattern: 'go.sum',
  matchType: 'exact',
  weight: 80,
  required: false,
  createdAt: datetime()
});

// Link patterns to Go
MATCH (pt:ProjectType {id: 'projecttype:go'})
MATCH (p1:FilePattern {id: 'pattern:go:go.mod'})
MATCH (p2:FilePattern {id: 'pattern:go:go.sum'})
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p1)
CREATE (pt)-[:DETECTED_BY {weight: 80}]->(p2);

// Rust Project Type
CREATE (rust:ProjectType {
  id: 'projecttype:rust',
  name: 'Rust',
  language: 'rust',
  description: 'Rust project with Cargo',
  priority: 10,
  indicators: '["Cargo.toml", "Cargo.lock", "*.rs"]',
  buildTools: '["cargo"]',
  testFrameworks: '["cargo test"]',
  defaultBuildCommand: 'cargo build --release',
  defaultTestCommand: 'cargo test',
  defaultDockerBase: 'rust:1.75-slim',
  createdAt: datetime()
});

// Create file patterns for Rust detection
CREATE (cargoToml:FilePattern {
  id: 'pattern:rust:Cargo.toml',
  pattern: 'Cargo.toml',
  matchType: 'exact',
  weight: 100,
  required: true,
  createdAt: datetime()
})

CREATE (cargoLock:FilePattern {
  id: 'pattern:rust:Cargo.lock',
  pattern: 'Cargo.lock',
  matchType: 'exact',
  weight: 70,
  required: false,
  createdAt: datetime()
});

// Link patterns to Rust
MATCH (pt:ProjectType {id: 'projecttype:rust'})
MATCH (p1:FilePattern {id: 'pattern:rust:Cargo.toml'})
MATCH (p2:FilePattern {id: 'pattern:rust:Cargo.lock'})
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p1)
CREATE (pt)-[:DETECTED_BY {weight: 70}]->(p2);

// React Project Type
CREATE (react:ProjectType {
  id: 'projecttype:react',
  name: 'React',
  language: 'typescript',
  description: 'React frontend project',
  priority: 20,
  indicators: '["vite.config.ts", "vite.config.js", "src/App.tsx", "src/App.jsx"]',
  buildTools: '["vite", "cra", "webpack"]',
  testFrameworks: '["vitest", "jest", "react-testing-library"]',
  defaultBuildCommand: 'npm ci && npm run build',
  defaultTestCommand: 'npm run test',
  defaultDockerBase: 'nginx:alpine',
  createdAt: datetime()
});

// Create file patterns for React detection
CREATE (viteConfig:FilePattern {
  id: 'pattern:react:vite.config',
  pattern: 'vite.config.ts',
  matchType: 'exact',
  weight: 90,
  required: false,
  createdAt: datetime()
})

CREATE (appTsx:FilePattern {
  id: 'pattern:react:App.tsx',
  pattern: 'src/App.tsx',
  matchType: 'exact',
  weight: 95,
  required: false,
  createdAt: datetime()
})

CREATE (appJsx:FilePattern {
  id: 'pattern:react:App.jsx',
  pattern: 'src/App.jsx',
  matchType: 'exact',
  weight: 95,
  required: false,
  createdAt: datetime()
});

// Link patterns to React
MATCH (pt:ProjectType {id: 'projecttype:react'})
MATCH (p1:FilePattern {id: 'pattern:react:vite.config'})
MATCH (p2:FilePattern {id: 'pattern:react:App.tsx'})
MATCH (p3:FilePattern {id: 'pattern:react:App.jsx'})
CREATE (pt)-[:DETECTED_BY {weight: 90}]->(p1)
CREATE (pt)-[:DETECTED_BY {weight: 95}]->(p2)
CREATE (pt)-[:DETECTED_BY {weight: 95}]->(p3);

// Docker Project Type
CREATE (docker:ProjectType {
  id: 'projecttype:docker',
  name: 'Docker',
  language: 'dockerfile',
  description: 'Docker-based project',
  priority: 5,
  indicators: '["Dockerfile", "docker-compose.yml", "docker-compose.yaml", ".dockerignore"]',
  buildTools: '["docker", "docker-compose", "buildx"]',
  testFrameworks: '["container-structure-test", "trivy"]',
  defaultBuildCommand: 'docker build -t ${IMAGE_NAME}:${VERSION} .',
  defaultTestCommand: 'docker run --rm ${IMAGE_NAME}:${VERSION} test',
  defaultDockerBase: 'alpine:latest',
  createdAt: datetime()
});

// Create file patterns for Docker detection
CREATE (dockerfile:FilePattern {
  id: 'pattern:docker:Dockerfile',
  pattern: 'Dockerfile',
  matchType: 'exact',
  weight: 100,
  required: true,
  createdAt: datetime()
})

CREATE (dockerCompose:FilePattern {
  id: 'pattern:docker:docker-compose.yml',
  pattern: 'docker-compose.yml',
  matchType: 'exact',
  weight: 80,
  required: false,
  createdAt: datetime()
})

CREATE (dockerignore:FilePattern {
  id: 'pattern:docker:.dockerignore',
  pattern: '.dockerignore',
  matchType: 'exact',
  weight: 50,
  required: false,
  createdAt: datetime()
});

// Link patterns to Docker
MATCH (pt:ProjectType {id: 'projecttype:docker'})
MATCH (p1:FilePattern {id: 'pattern:docker:Dockerfile'})
MATCH (p2:FilePattern {id: 'pattern:docker:docker-compose.yml'})
MATCH (p3:FilePattern {id: 'pattern:docker:.dockerignore'})
CREATE (pt)-[:DETECTED_BY {weight: 100}]->(p1)
CREATE (pt)-[:DETECTED_BY {weight: 80}]->(p2)
CREATE (pt)-[:DETECTED_BY {weight: 50}]->(p3);

// ============================================================================
// DETECTION CRITERIA RELATIONSHIPS
// ============================================================================

// Link project types to their pipelines
MATCH (pt:ProjectType {id: 'projecttype:nodejs'})
MATCH (pi:PipelineInstruction {id: 'pipeline:nodejs'})
CREATE (pt)-[:USES_PIPELINE]->(pi);

MATCH (pt:ProjectType {id: 'projecttype:typescript'})
MATCH (pi:PipelineInstruction {id: 'pipeline:typescript'})
CREATE (pt)-[:USES_PIPELINE]->(pi);

MATCH (pt:ProjectType {id: 'projecttype:python'})
MATCH (pi:PipelineInstruction {id: 'pipeline:python'})
CREATE (pt)-[:USES_PIPELINE]->(pi);

MATCH (pt:ProjectType {id: 'projecttype:java'})
MATCH (pi:PipelineInstruction {id: 'pipeline:java'})
CREATE (pt)-[:USES_PIPELINE]->(pi);

MATCH (pt:ProjectType {id: 'projecttype:go'})
MATCH (pi:PipelineInstruction {id: 'pipeline:go'})
CREATE (pt)-[:USES_PIPELINE]->(pi);

MATCH (pt:ProjectType {id: 'projecttype:react'})
MATCH (pi:PipelineInstruction {id: 'pipeline:react'})
CREATE (pt)-[:USES_PIPELINE]->(pi);
