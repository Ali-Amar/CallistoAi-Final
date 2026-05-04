/**
 * Resolution Patterns for CallistoAI
 * 
 * This file contains Cypher queries to create resolution nodes
 * that provide solutions to common error patterns.
 * 
 * Usage:
 * Run in Neo4j Browser or via HTTP API after running error-patterns.cypher
 */

// ============================================================================
// RESOLUTION TEMPLATES
// ============================================================================

// NPM Resolutions
CREATE (resNpmInstall:Resolution {
  id: 'resolution:npm:reinstall-deps',
  name: 'Reinstall Dependencies',
  description: 'Clear node_modules and reinstall all dependencies',
  steps: '["rm -rf node_modules", "rm -f package-lock.json", "npm cache clean --force", "npm install"]',
  automated: true,
  successRate: 0.85,
  averageTime: 120000,
  createdAt: datetime()
})

CREATE (resNpmPeerFix:Resolution {
  id: 'resolution:npm:fix-peer-deps',
  name: 'Fix Peer Dependencies',
  description: 'Install with legacy peer deps or use force',
  steps: '["npm install --legacy-peer-deps", "OR npm install --force"]',
  automated: true,
  successRate: 0.75,
  averageTime: 60000,
  note: 'May cause runtime issues, test thoroughly',
  createdAt: datetime()
})

CREATE (resNpmCache:Resolution {
  id: 'resolution:npm:clear-cache',
  name: 'Clear NPM Cache',
  description: 'Clear corrupted npm cache',
  steps: '["npm cache clean --force", "npm cache verify"]',
  automated: true,
  successRate: 0.70,
  averageTime: 30000,
  createdAt: datetime()
})

CREATE (resNpmNodeVersion:Resolution {
  id: 'resolution:npm:update-node',
  name: 'Update Node Version',
  description: 'Update Node.js to compatible version',
  steps: '["Check engines field in package.json", "Install correct Node version with nvm", "nvm use <version>", "npm install"]',
  automated: false,
  successRate: 0.90,
  averageTime: 300000,
  createdAt: datetime()
})

CREATE (resNpmRetryNetwork:Resolution {
  id: 'resolution:npm:retry-network',
  name: 'Retry Network Request',
  description: 'Retry npm install with increased timeout',
  steps: '["npm config set fetch-retry-maxtimeout 120000", "npm install --prefer-offline || npm install"]',
  automated: true,
  successRate: 0.80,
  averageTime: 180000,
  createdAt: datetime()
});

// Link npm resolutions to error patterns
MATCH (e:ErrorPattern {id: 'error:npm:module-not-found'})
MATCH (r:Resolution {id: 'resolution:npm:reinstall-deps'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:npm:peer-dependency'})
MATCH (r:Resolution {id: 'resolution:npm:fix-peer-deps'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:npm:network-timeout'})
MATCH (r:Resolution {id: 'resolution:npm:retry-network'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:npm:engine-mismatch'})
MATCH (r:Resolution {id: 'resolution:npm:update-node'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

// TypeScript Resolutions
CREATE (resTsRebuild:Resolution {
  id: 'resolution:typescript:rebuild',
  name: 'Rebuild TypeScript',
  description: 'Clean and rebuild TypeScript project',
  steps: '["rm -rf dist", "rm -rf tsconfig.tsbuildinfo", "npx tsc --build --clean", "npx tsc"]',
  automated: true,
  successRate: 0.85,
  averageTime: 60000,
  createdAt: datetime()
})

CREATE (resTsConfig:Resolution {
  id: 'resolution:typescript:fix-config',
  name: 'Fix TypeScript Config',
  description: 'Verify and fix tsconfig.json settings',
  steps: '["Check include/exclude paths", "Verify baseUrl and paths", "Check moduleResolution setting", "Run: npx tsc --showConfig"]',
  automated: false,
  successRate: 0.75,
  averageTime: 300000,
  createdAt: datetime()
})

CREATE (resTsInstallTypes:Resolution {
  id: 'resolution:typescript:install-types',
  name: 'Install Type Definitions',
  description: 'Install missing @types packages',
  steps: '["npm install --save-dev @types/<package-name>"]',
  automated: true,
  successRate: 0.90,
  averageTime: 30000,
  createdAt: datetime()
});

// Link TypeScript resolutions
MATCH (e:ErrorPattern {id: 'error:typescript:type-error'})
MATCH (r:Resolution {id: 'resolution:typescript:rebuild'})
CREATE (e)-[:RESOLVED_BY {priority: 2}]->(r);

MATCH (e:ErrorPattern {id: 'error:typescript:cannot-find-module'})
MATCH (r:Resolution {id: 'resolution:typescript:install-types'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:typescript:invalid-config'})
MATCH (r:Resolution {id: 'resolution:typescript:fix-config'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

// Python Resolutions
CREATE (resPyInstall:Resolution {
  id: 'resolution:python:install-module',
  name: 'Install Missing Module',
  description: 'Install the missing Python module',
  steps: '["pip install <module-name>", "OR pip install -r requirements.txt"]',
  automated: true,
  successRate: 0.90,
  averageTime: 30000,
  createdAt: datetime()
})

CREATE (resPyVenv:Resolution {
  id: 'resolution:python:recreate-venv',
  name: 'Recreate Virtual Environment',
  description: 'Create a fresh virtual environment',
  steps: '["rm -rf venv", "python -m venv venv", "source venv/bin/activate", "pip install -r requirements.txt"]',
  automated: true,
  successRate: 0.85,
  averageTime: 180000,
  createdAt: datetime()
})

CREATE (resPyVersion:Resolution {
  id: 'resolution:python:update-python',
  name: 'Update Python Version',
  description: 'Install compatible Python version',
  steps: '["Check required python version in setup.py/pyproject.toml", "Install using pyenv: pyenv install <version>", "pyenv local <version>", "pip install -r requirements.txt"]',
  automated: false,
  successRate: 0.90,
  averageTime: 600000,
  createdAt: datetime()
});

// Link Python resolutions
MATCH (e:ErrorPattern {id: 'error:python:module-not-found'})
MATCH (r:Resolution {id: 'resolution:python:install-module'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:python:module-not-found'})
MATCH (r:Resolution {id: 'resolution:python:recreate-venv'})
CREATE (e)-[:RESOLVED_BY {priority: 2}]->(r);

MATCH (e:ErrorPattern {id: 'error:python:version-mismatch'})
MATCH (r:Resolution {id: 'resolution:python:update-python'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

// Java/Maven Resolutions
CREATE (resMavenClean:Resolution {
  id: 'resolution:maven:clean-rebuild',
  name: 'Maven Clean Rebuild',
  description: 'Clean and rebuild Maven project',
  steps: '["mvn clean", "rm -rf ~/.m2/repository/<problematic-artifact>", "mvn install -U"]',
  automated: true,
  successRate: 0.80,
  averageTime: 300000,
  createdAt: datetime()
})

CREATE (resMavenDeps:Resolution {
  id: 'resolution:maven:resolve-deps',
  name: 'Force Dependency Resolution',
  description: 'Force update of Maven dependencies',
  steps: '["mvn dependency:resolve -U", "mvn dependency:tree", "Check for conflicts in output"]',
  automated: true,
  successRate: 0.75,
  averageTime: 120000,
  createdAt: datetime()
})

CREATE (resMavenLocal:Resolution {
  id: 'resolution:maven:clear-local-repo',
  name: 'Clear Local Repository',
  description: 'Clear corrupted local Maven repository',
  steps: '["rm -rf ~/.m2/repository", "mvn install"]',
  automated: true,
  successRate: 0.70,
  averageTime: 600000,
  note: 'Will re-download all dependencies',
  createdAt: datetime()
});

// Link Maven resolutions
MATCH (e:ErrorPattern {id: 'error:maven:compilation-failure'})
MATCH (r:Resolution {id: 'resolution:maven:clean-rebuild'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:maven:dependency-resolution'})
MATCH (r:Resolution {id: 'resolution:maven:resolve-deps'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:maven:dependency-resolution'})
MATCH (r:Resolution {id: 'resolution:maven:clear-local-repo'})
CREATE (e)-[:RESOLVED_BY {priority: 2}]->(r);

// Docker Resolutions
CREATE (resDockerPrune:Resolution {
  id: 'resolution:docker:prune',
  name: 'Docker System Prune',
  description: 'Clean up Docker system resources',
  steps: '["docker system prune -af", "docker volume prune -f", "docker builder prune -af"]',
  automated: true,
  successRate: 0.90,
  averageTime: 60000,
  createdAt: datetime()
})

CREATE (resDockerRebuild:Resolution {
  id: 'resolution:docker:rebuild-no-cache',
  name: 'Rebuild Without Cache',
  description: 'Build Docker image without using cache',
  steps: '["docker build --no-cache -t <image>:<tag> ."]',
  automated: true,
  successRate: 0.85,
  averageTime: 300000,
  createdAt: datetime()
})

CREATE (resDockerLogin:Resolution {
  id: 'resolution:docker:login',
  name: 'Docker Login',
  description: 'Authenticate with Docker registry',
  steps: '["docker login <registry>", "Verify credentials are correct", "Check for 2FA if enabled"]',
  automated: false,
  successRate: 0.95,
  averageTime: 60000,
  createdAt: datetime()
})

CREATE (resDockerDaemon:Resolution {
  id: 'resolution:docker:start-daemon',
  name: 'Start Docker Daemon',
  description: 'Start the Docker daemon service',
  steps: '["sudo systemctl start docker", "OR: open Docker Desktop application", "Verify with: docker info"]',
  automated: false,
  successRate: 0.95,
  averageTime: 30000,
  createdAt: datetime()
})

CREATE (resDockerIgnore:Resolution {
  id: 'resolution:docker:fix-dockerignore',
  name: 'Fix .dockerignore',
  description: 'Ensure required files are not ignored',
  steps: '["Check .dockerignore for excluded files", "Remove conflicting patterns", "Verify COPY source paths exist"]',
  automated: false,
  successRate: 0.85,
  averageTime: 60000,
  createdAt: datetime()
});

// Link Docker resolutions
MATCH (e:ErrorPattern {id: 'error:docker:no-space'})
MATCH (r:Resolution {id: 'resolution:docker:prune'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:docker:build-failed'})
MATCH (r:Resolution {id: 'resolution:docker:rebuild-no-cache'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:docker:image-not-found'})
MATCH (r:Resolution {id: 'resolution:docker:login'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:docker:daemon-not-running'})
MATCH (r:Resolution {id: 'resolution:docker:start-daemon'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:docker:copy-failed'})
MATCH (r:Resolution {id: 'resolution:docker:fix-dockerignore'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

// Go Resolutions
CREATE (resGoModTidy:Resolution {
  id: 'resolution:go:mod-tidy',
  name: 'Go Mod Tidy',
  description: 'Clean up go.mod and go.sum',
  steps: '["go mod tidy", "go mod download"]',
  automated: true,
  successRate: 0.85,
  averageTime: 60000,
  createdAt: datetime()
})

CREATE (resGoClearCache:Resolution {
  id: 'resolution:go:clear-cache',
  name: 'Clear Go Module Cache',
  description: 'Clear the Go module cache',
  steps: '["go clean -modcache", "go mod download"]',
  automated: true,
  successRate: 0.80,
  averageTime: 180000,
  createdAt: datetime()
})

CREATE (resGoVersion:Resolution {
  id: 'resolution:go:update-version',
  name: 'Update Go Version',
  description: 'Update Go to compatible version',
  steps: '["Check go.mod for required version", "Update Go installation", "go version"]',
  automated: false,
  successRate: 0.90,
  averageTime: 300000,
  createdAt: datetime()
});

// Link Go resolutions
MATCH (e:ErrorPattern {id: 'error:go:module-not-found'})
MATCH (r:Resolution {id: 'resolution:go:mod-tidy'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:go:module-not-found'})
MATCH (r:Resolution {id: 'resolution:go:clear-cache'})
CREATE (e)-[:RESOLVED_BY {priority: 2}]->(r);

MATCH (e:ErrorPattern {id: 'error:go:version-mismatch'})
MATCH (r:Resolution {id: 'resolution:go:update-version'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

// Memory Resolutions
CREATE (resNodeMemory:Resolution {
  id: 'resolution:nodejs:increase-memory',
  name: 'Increase Node.js Memory',
  description: 'Increase Node.js heap size',
  steps: '["Set NODE_OPTIONS=--max-old-space-size=4096", "OR run with: node --max-old-space-size=4096 script.js"]',
  automated: true,
  successRate: 0.90,
  averageTime: 30000,
  createdAt: datetime()
})

CREATE (resJavaMemory:Resolution {
  id: 'resolution:java:increase-memory',
  name: 'Increase JVM Memory',
  description: 'Increase Java heap size',
  steps: '["Set MAVEN_OPTS=-Xmx4g", "OR set JAVA_OPTS=-Xmx4g -Xms2g"]',
  automated: true,
  successRate: 0.90,
  averageTime: 30000,
  createdAt: datetime()
})

CREATE (resOOMKill:Resolution {
  id: 'resolution:system:prevent-oom',
  name: 'Prevent OOM Kill',
  description: 'Prevent process from being killed by OOM',
  steps: '["Increase container memory limit", "Check for memory leaks", "Use memory profiler", "Optimize resource usage"]',
  automated: false,
  successRate: 0.70,
  averageTime: 600000,
  createdAt: datetime()
});

// Link memory resolutions
MATCH (e:ErrorPattern {id: 'error:nodejs:heap-oom'})
MATCH (r:Resolution {id: 'resolution:nodejs:increase-memory'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:java:out-of-memory'})
MATCH (r:Resolution {id: 'resolution:java:increase-memory'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:system:oom-killed'})
MATCH (r:Resolution {id: 'resolution:system:prevent-oom'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

// Jenkins Resolutions
CREATE (resJenkinsRetry:Resolution {
  id: 'resolution:jenkins:retry-build',
  name: 'Retry Build',
  description: 'Simply retry the build',
  steps: '["Navigate to failed build", "Click Rebuild or Replay", "Monitor for same error"]',
  automated: true,
  successRate: 0.50,
  averageTime: 60000,
  createdAt: datetime()
})

CREATE (resJenkinsCleanWs:Resolution {
  id: 'resolution:jenkins:clean-workspace',
  name: 'Clean Workspace',
  description: 'Clean the Jenkins workspace',
  steps: '["Add cleanWs() to pipeline", "OR: Delete workspace from job configuration", "Rebuild"]',
  automated: true,
  successRate: 0.80,
  averageTime: 120000,
  createdAt: datetime()
})

CREATE (resJenkinsCredential:Resolution {
  id: 'resolution:jenkins:fix-credential',
  name: 'Fix Jenkins Credential',
  description: 'Fix missing or expired credential',
  steps: '["Go to Jenkins > Manage Jenkins > Credentials", "Create or update the credential", "Verify credential ID matches pipeline"]',
  automated: false,
  successRate: 0.95,
  averageTime: 300000,
  createdAt: datetime()
});

// Link Jenkins resolutions
MATCH (e:ErrorPattern {id: 'error:jenkins:agent-offline'})
MATCH (r:Resolution {id: 'resolution:jenkins:retry-build'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:jenkins:workspace-locked'})
MATCH (r:Resolution {id: 'resolution:jenkins:clean-workspace'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

MATCH (e:ErrorPattern {id: 'error:jenkins:credential-not-found'})
MATCH (r:Resolution {id: 'resolution:jenkins:fix-credential'})
CREATE (e)-[:RESOLVED_BY {priority: 1}]->(r);

// ============================================================================
// RESOLUTION CHAINS (Fallback patterns)
// ============================================================================

// If first resolution fails, try next
MATCH (r1:Resolution {id: 'resolution:npm:reinstall-deps'})
MATCH (r2:Resolution {id: 'resolution:npm:clear-cache'})
CREATE (r1)-[:FALLBACK_TO {priority: 1}]->(r2);

MATCH (r1:Resolution {id: 'resolution:python:install-module'})
MATCH (r2:Resolution {id: 'resolution:python:recreate-venv'})
CREATE (r1)-[:FALLBACK_TO {priority: 1}]->(r2);

MATCH (r1:Resolution {id: 'resolution:maven:resolve-deps'})
MATCH (r2:Resolution {id: 'resolution:maven:clear-local-repo'})
CREATE (r1)-[:FALLBACK_TO {priority: 1}]->(r2);

MATCH (r1:Resolution {id: 'resolution:docker:rebuild-no-cache'})
MATCH (r2:Resolution {id: 'resolution:docker:prune'})
CREATE (r1)-[:FALLBACK_TO {priority: 1}]->(r2);

MATCH (r1:Resolution {id: 'resolution:go:mod-tidy'})
MATCH (r2:Resolution {id: 'resolution:go:clear-cache'})
CREATE (r1)-[:FALLBACK_TO {priority: 1}]->(r2);
