/**
 * Error Patterns and Common Build Failures for CallistoAI
 * 
 * This file contains Cypher queries to create error pattern nodes
 * that help the AI diagnose and resolve build/test failures.
 * 
 * Usage:
 * Run in Neo4j Browser or via HTTP API after running cypher-init.cypher
 */

// ============================================================================
// ERROR PATTERN CONSTRAINTS & INDEXES
// ============================================================================

CREATE CONSTRAINT IF NOT EXISTS FOR (ep:ErrorPattern) REQUIRE ep.id IS UNIQUE;
CREATE CONSTRAINT IF NOT EXISTS FOR (ec:ErrorCategory) REQUIRE ec.id IS UNIQUE;
CREATE CONSTRAINT IF NOT EXISTS FOR (r:Resolution) REQUIRE r.id IS UNIQUE;

CREATE INDEX IF NOT EXISTS FOR (ep:ErrorPattern) ON (ep.pattern);
CREATE INDEX IF NOT EXISTS FOR (ep:ErrorPattern) ON (ep.errorCode);
CREATE INDEX IF NOT EXISTS FOR (ec:ErrorCategory) ON (ec.name);

// Create fulltext index for error pattern search
CALL db.index.fulltext.createNodeIndex('errorSearchIndex', 
  ['ErrorPattern', 'Resolution'],
  ['pattern', 'message', 'description', 'solution', 'cause']
);

// ============================================================================
// ERROR CATEGORIES
// ============================================================================

CREATE (depCat:ErrorCategory {
  id: 'errorcategory:dependency',
  name: 'Dependency Errors',
  description: 'Errors related to missing or incompatible dependencies',
  severity: 'high',
  createdAt: datetime()
})

CREATE (buildCat:ErrorCategory {
  id: 'errorcategory:build',
  name: 'Build Errors',
  description: 'Errors during compilation or build process',
  severity: 'high',
  createdAt: datetime()
})

CREATE (testCat:ErrorCategory {
  id: 'errorcategory:test',
  name: 'Test Failures',
  description: 'Test assertion failures and test execution errors',
  severity: 'medium',
  createdAt: datetime()
})

CREATE (dockerCat:ErrorCategory {
  id: 'errorcategory:docker',
  name: 'Docker Errors',
  description: 'Docker build and runtime errors',
  severity: 'high',
  createdAt: datetime()
})

CREATE (networkCat:ErrorCategory {
  id: 'errorcategory:network',
  name: 'Network Errors',
  description: 'Network connectivity and timeout issues',
  severity: 'medium',
  createdAt: datetime()
})

CREATE (permissionCat:ErrorCategory {
  id: 'errorcategory:permission',
  name: 'Permission Errors',
  description: 'File system and access permission issues',
  severity: 'medium',
  createdAt: datetime()
})

CREATE (memoryCat:ErrorCategory {
  id: 'errorcategory:memory',
  name: 'Memory Errors',
  description: 'Out of memory and heap size issues',
  severity: 'high',
  createdAt: datetime()
})

CREATE (configCat:ErrorCategory {
  id: 'errorcategory:configuration',
  name: 'Configuration Errors',
  description: 'Misconfigured settings and environment variables',
  severity: 'medium',
  createdAt: datetime()
});

// ============================================================================
// NODEJS/NPM ERROR PATTERNS
// ============================================================================

CREATE (npmNotFound:ErrorPattern {
  id: 'error:npm:module-not-found',
  pattern: 'Cannot find module',
  errorCode: 'MODULE_NOT_FOUND',
  message: 'Required module not found in node_modules',
  language: 'javascript',
  buildTool: 'npm',
  severity: 'high',
  frequency: 'common',
  regex: 'Cannot find module \'([^\']+)\'',
  createdAt: datetime()
})

CREATE (npmPeerDep:ErrorPattern {
  id: 'error:npm:peer-dependency',
  pattern: 'ERESOLVE unable to resolve dependency tree',
  errorCode: 'ERESOLVE',
  message: 'npm peer dependency conflict',
  language: 'javascript',
  buildTool: 'npm',
  severity: 'medium',
  frequency: 'common',
  regex: 'peer dep missing: (.+)',
  createdAt: datetime()
})

CREATE (npmEnoent:ErrorPattern {
  id: 'error:npm:enoent',
  pattern: 'ENOENT: no such file or directory',
  errorCode: 'ENOENT',
  message: 'File or directory not found',
  language: 'javascript',
  buildTool: 'npm',
  severity: 'high',
  frequency: 'common',
  regex: 'ENOENT: no such file or directory, (?:open|stat) \'([^\']+)\'',
  createdAt: datetime()
})

CREATE (npmEacces:ErrorPattern {
  id: 'error:npm:eacces',
  pattern: 'EACCES: permission denied',
  errorCode: 'EACCES',
  message: 'Permission denied accessing file',
  language: 'javascript',
  buildTool: 'npm',
  severity: 'medium',
  frequency: 'common',
  regex: 'EACCES: permission denied, (?:open|mkdir|unlink) \'([^\']+)\'',
  createdAt: datetime()
})

CREATE (npmNetworkTimeout:ErrorPattern {
  id: 'error:npm:network-timeout',
  pattern: 'ETIMEDOUT',
  errorCode: 'ETIMEDOUT',
  message: 'Network timeout while fetching package',
  language: 'javascript',
  buildTool: 'npm',
  severity: 'medium',
  frequency: 'occasional',
  regex: 'request to (.+) failed, reason: (.+)',
  createdAt: datetime()
})

CREATE (npmEngine:ErrorPattern {
  id: 'error:npm:engine-mismatch',
  pattern: 'engine "node" is incompatible',
  errorCode: 'EBADENGINE',
  message: 'Node version incompatible with package requirements',
  language: 'javascript',
  buildTool: 'npm',
  severity: 'high',
  frequency: 'occasional',
  regex: 'engine "node" is incompatible with this module. Expected (.+)',
  createdAt: datetime()
});

// Link npm errors to dependency category
MATCH (cat:ErrorCategory {id: 'errorcategory:dependency'})
MATCH (e1:ErrorPattern {id: 'error:npm:module-not-found'})
MATCH (e2:ErrorPattern {id: 'error:npm:peer-dependency'})
MATCH (e3:ErrorPattern {id: 'error:npm:engine-mismatch'})
CREATE (e1)-[:IN_CATEGORY]->(cat)
CREATE (e2)-[:IN_CATEGORY]->(cat)
CREATE (e3)-[:IN_CATEGORY]->(cat);

MATCH (cat:ErrorCategory {id: 'errorcategory:permission'})
MATCH (e:ErrorPattern {id: 'error:npm:eacces'})
CREATE (e)-[:IN_CATEGORY]->(cat);

MATCH (cat:ErrorCategory {id: 'errorcategory:network'})
MATCH (e:ErrorPattern {id: 'error:npm:network-timeout'})
CREATE (e)-[:IN_CATEGORY]->(cat);

// ============================================================================
// TYPESCRIPT ERROR PATTERNS
// ============================================================================

CREATE (tsError:ErrorPattern {
  id: 'error:typescript:type-error',
  pattern: 'Type .+ is not assignable to type',
  errorCode: 'TS2322',
  message: 'TypeScript type assignment error',
  language: 'typescript',
  buildTool: 'tsc',
  severity: 'high',
  frequency: 'common',
  regex: 'error TS(\\d+): (.+)',
  createdAt: datetime()
})

CREATE (tsPropertyError:ErrorPattern {
  id: 'error:typescript:property-not-exist',
  pattern: 'Property .+ does not exist on type',
  errorCode: 'TS2339',
  message: 'Property does not exist on type',
  language: 'typescript',
  buildTool: 'tsc',
  severity: 'high',
  frequency: 'common',
  regex: 'Property \'([^\']+)\' does not exist on type \'([^\']+)\'',
  createdAt: datetime()
})

CREATE (tsModuleError:ErrorPattern {
  id: 'error:typescript:cannot-find-module',
  pattern: 'Cannot find module',
  errorCode: 'TS2307',
  message: 'TypeScript cannot resolve module import',
  language: 'typescript',
  buildTool: 'tsc',
  severity: 'high',
  frequency: 'common',
  regex: 'Cannot find module \'([^\']+)\'',
  createdAt: datetime()
})

CREATE (tsConfigError:ErrorPattern {
  id: 'error:typescript:invalid-config',
  pattern: 'error TS6053: File',
  errorCode: 'TS6053',
  message: 'TypeScript configuration file not found',
  language: 'typescript',
  buildTool: 'tsc',
  severity: 'high',
  frequency: 'occasional',
  regex: 'File \'([^\']+)\' not found',
  createdAt: datetime()
});

// Link TypeScript errors to build category
MATCH (cat:ErrorCategory {id: 'errorcategory:build'})
MATCH (e1:ErrorPattern {id: 'error:typescript:type-error'})
MATCH (e2:ErrorPattern {id: 'error:typescript:property-not-exist'})
MATCH (e3:ErrorPattern {id: 'error:typescript:cannot-find-module'})
MATCH (e4:ErrorPattern {id: 'error:typescript:invalid-config'})
CREATE (e1)-[:IN_CATEGORY]->(cat)
CREATE (e2)-[:IN_CATEGORY]->(cat)
CREATE (e3)-[:IN_CATEGORY]->(cat)
CREATE (e4)-[:IN_CATEGORY]->(cat);

// ============================================================================
// PYTHON ERROR PATTERNS
// ============================================================================

CREATE (pyModuleError:ErrorPattern {
  id: 'error:python:module-not-found',
  pattern: 'ModuleNotFoundError: No module named',
  errorCode: 'ModuleNotFoundError',
  message: 'Python module not installed',
  language: 'python',
  buildTool: 'pip',
  severity: 'high',
  frequency: 'common',
  regex: 'No module named \'([^\']+)\'',
  createdAt: datetime()
})

CREATE (pyImportError:ErrorPattern {
  id: 'error:python:import-error',
  pattern: 'ImportError: cannot import name',
  errorCode: 'ImportError',
  message: 'Cannot import specific name from module',
  language: 'python',
  buildTool: 'pip',
  severity: 'high',
  frequency: 'common',
  regex: 'cannot import name \'([^\']+)\' from \'([^\']+)\'',
  createdAt: datetime()
})

CREATE (pySyntaxError:ErrorPattern {
  id: 'error:python:syntax-error',
  pattern: 'SyntaxError:',
  errorCode: 'SyntaxError',
  message: 'Python syntax error',
  language: 'python',
  buildTool: 'python',
  severity: 'high',
  frequency: 'common',
  regex: 'File "([^"]+)", line (\\d+)',
  createdAt: datetime()
})

CREATE (pyVersionError:ErrorPattern {
  id: 'error:python:version-mismatch',
  pattern: 'requires python_requires',
  errorCode: 'VersionMismatch',
  message: 'Python version incompatible with package',
  language: 'python',
  buildTool: 'pip',
  severity: 'high',
  frequency: 'occasional',
  regex: 'requires python_requires\\s*([<>=!]+\\s*[\\d.]+)',
  createdAt: datetime()
});

// Link Python errors to categories
MATCH (cat:ErrorCategory {id: 'errorcategory:dependency'})
MATCH (e1:ErrorPattern {id: 'error:python:module-not-found'})
MATCH (e2:ErrorPattern {id: 'error:python:import-error'})
CREATE (e1)-[:IN_CATEGORY]->(cat)
CREATE (e2)-[:IN_CATEGORY]->(cat);

MATCH (cat:ErrorCategory {id: 'errorcategory:build'})
MATCH (e:ErrorPattern {id: 'error:python:syntax-error'})
CREATE (e)-[:IN_CATEGORY]->(cat);

// ============================================================================
// JAVA/MAVEN ERROR PATTERNS
// ============================================================================

CREATE (mvnCompileError:ErrorPattern {
  id: 'error:maven:compilation-failure',
  pattern: 'COMPILATION ERROR',
  errorCode: 'CompilationFailure',
  message: 'Java compilation failed',
  language: 'java',
  buildTool: 'maven',
  severity: 'high',
  frequency: 'common',
  regex: '\\[ERROR\\] (.+):\\[(\\d+),(\\d+)\\] (.+)',
  createdAt: datetime()
})

CREATE (mvnDependencyError:ErrorPattern {
  id: 'error:maven:dependency-resolution',
  pattern: 'Could not resolve dependencies',
  errorCode: 'DependencyResolutionException',
  message: 'Maven cannot resolve project dependencies',
  language: 'java',
  buildTool: 'maven',
  severity: 'high',
  frequency: 'common',
  regex: 'Could not resolve dependencies for project (.+)',
  createdAt: datetime()
})

CREATE (mvnPluginError:ErrorPattern {
  id: 'error:maven:plugin-not-found',
  pattern: 'Plugin not found',
  errorCode: 'PluginNotFoundException',
  message: 'Maven plugin not found in repository',
  language: 'java',
  buildTool: 'maven',
  severity: 'high',
  frequency: 'occasional',
  regex: 'Plugin ([^:]+):([^:]+):([^ ]+) not found',
  createdAt: datetime()
})

CREATE (mvnTestError:ErrorPattern {
  id: 'error:maven:test-failure',
  pattern: 'There are test failures',
  errorCode: 'TestFailure',
  message: 'JUnit tests failed',
  language: 'java',
  buildTool: 'maven',
  severity: 'medium',
  frequency: 'common',
  regex: 'Tests run: (\\d+), Failures: (\\d+), Errors: (\\d+)',
  createdAt: datetime()
});

// Link Maven errors to categories
MATCH (cat:ErrorCategory {id: 'errorcategory:build'})
MATCH (e:ErrorPattern {id: 'error:maven:compilation-failure'})
CREATE (e)-[:IN_CATEGORY]->(cat);

MATCH (cat:ErrorCategory {id: 'errorcategory:dependency'})
MATCH (e1:ErrorPattern {id: 'error:maven:dependency-resolution'})
MATCH (e2:ErrorPattern {id: 'error:maven:plugin-not-found'})
CREATE (e1)-[:IN_CATEGORY]->(cat)
CREATE (e2)-[:IN_CATEGORY]->(cat);

MATCH (cat:ErrorCategory {id: 'errorcategory:test'})
MATCH (e:ErrorPattern {id: 'error:maven:test-failure'})
CREATE (e)-[:IN_CATEGORY]->(cat);

// ============================================================================
// DOCKER ERROR PATTERNS
// ============================================================================

CREATE (dockerBuildError:ErrorPattern {
  id: 'error:docker:build-failed',
  pattern: 'failed to solve with frontend',
  errorCode: 'BuildFailed',
  message: 'Docker build failed',
  language: 'dockerfile',
  buildTool: 'docker',
  severity: 'high',
  frequency: 'common',
  regex: 'failed to solve: (.+)',
  createdAt: datetime()
})

CREATE (dockerNoSpace:ErrorPattern {
  id: 'error:docker:no-space',
  pattern: 'no space left on device',
  errorCode: 'ENOSPC',
  message: 'Docker ran out of disk space',
  language: 'dockerfile',
  buildTool: 'docker',
  severity: 'high',
  frequency: 'common',
  regex: 'no space left on device',
  createdAt: datetime()
})

CREATE (dockerImageNotFound:ErrorPattern {
  id: 'error:docker:image-not-found',
  pattern: 'pull access denied',
  errorCode: 'ImageNotFound',
  message: 'Docker image not found or access denied',
  language: 'dockerfile',
  buildTool: 'docker',
  severity: 'high',
  frequency: 'common',
  regex: 'pull access denied for ([^,]+)',
  createdAt: datetime()
})

CREATE (dockerCopyError:ErrorPattern {
  id: 'error:docker:copy-failed',
  pattern: 'COPY failed: file not found',
  errorCode: 'CopyFailed',
  message: 'Docker COPY instruction failed - file not found',
  language: 'dockerfile',
  buildTool: 'docker',
  severity: 'high',
  frequency: 'common',
  regex: 'COPY failed: (.+)',
  createdAt: datetime()
})

CREATE (dockerDaemonError:ErrorPattern {
  id: 'error:docker:daemon-not-running',
  pattern: 'Cannot connect to the Docker daemon',
  errorCode: 'DaemonNotRunning',
  message: 'Docker daemon is not running',
  language: 'dockerfile',
  buildTool: 'docker',
  severity: 'critical',
  frequency: 'occasional',
  regex: 'Cannot connect to the Docker daemon at (.+)',
  createdAt: datetime()
});

// Link Docker errors to category
MATCH (cat:ErrorCategory {id: 'errorcategory:docker'})
MATCH (e1:ErrorPattern {id: 'error:docker:build-failed'})
MATCH (e2:ErrorPattern {id: 'error:docker:no-space'})
MATCH (e3:ErrorPattern {id: 'error:docker:image-not-found'})
MATCH (e4:ErrorPattern {id: 'error:docker:copy-failed'})
MATCH (e5:ErrorPattern {id: 'error:docker:daemon-not-running'})
CREATE (e1)-[:IN_CATEGORY]->(cat)
CREATE (e2)-[:IN_CATEGORY]->(cat)
CREATE (e3)-[:IN_CATEGORY]->(cat)
CREATE (e4)-[:IN_CATEGORY]->(cat)
CREATE (e5)-[:IN_CATEGORY]->(cat);

// ============================================================================
// GO ERROR PATTERNS
// ============================================================================

CREATE (goModError:ErrorPattern {
  id: 'error:go:module-not-found',
  pattern: 'cannot find module providing package',
  errorCode: 'ModuleNotFound',
  message: 'Go module not found',
  language: 'go',
  buildTool: 'go',
  severity: 'high',
  frequency: 'common',
  regex: 'cannot find module providing package ([^:]+)',
  createdAt: datetime()
})

CREATE (goCompileError:ErrorPattern {
  id: 'error:go:compile-error',
  pattern: 'undefined:',
  errorCode: 'UndefinedError',
  message: 'Go undefined reference error',
  language: 'go',
  buildTool: 'go',
  severity: 'high',
  frequency: 'common',
  regex: '([^:]+):(\\d+):(\\d+): undefined: (.+)',
  createdAt: datetime()
})

CREATE (goVersionError:ErrorPattern {
  id: 'error:go:version-mismatch',
  pattern: 'go: go.mod file indicates go',
  errorCode: 'VersionMismatch',
  message: 'Go version mismatch with go.mod',
  language: 'go',
  buildTool: 'go',
  severity: 'medium',
  frequency: 'occasional',
  regex: 'go.mod file indicates go ([\\d.]+)',
  createdAt: datetime()
});

// Link Go errors to categories
MATCH (cat:ErrorCategory {id: 'errorcategory:dependency'})
MATCH (e:ErrorPattern {id: 'error:go:module-not-found'})
CREATE (e)-[:IN_CATEGORY]->(cat);

MATCH (cat:ErrorCategory {id: 'errorcategory:build'})
MATCH (e:ErrorPattern {id: 'error:go:compile-error'})
CREATE (e)-[:IN_CATEGORY]->(cat);

// ============================================================================
// MEMORY AND RESOURCE ERROR PATTERNS
// ============================================================================

CREATE (jsHeapOOM:ErrorPattern {
  id: 'error:nodejs:heap-oom',
  pattern: 'JavaScript heap out of memory',
  errorCode: 'HeapOutOfMemory',
  message: 'Node.js ran out of heap memory',
  language: 'javascript',
  buildTool: 'node',
  severity: 'critical',
  frequency: 'occasional',
  regex: 'FATAL ERROR: (.+) JavaScript heap out of memory',
  createdAt: datetime()
})

CREATE (javaOOM:ErrorPattern {
  id: 'error:java:out-of-memory',
  pattern: 'java.lang.OutOfMemoryError',
  errorCode: 'OutOfMemoryError',
  message: 'JVM ran out of memory',
  language: 'java',
  buildTool: 'java',
  severity: 'critical',
  frequency: 'occasional',
  regex: 'OutOfMemoryError: (.+)',
  createdAt: datetime()
})

CREATE (processKilled:ErrorPattern {
  id: 'error:system:oom-killed',
  pattern: 'Killed',
  errorCode: 'OOMKilled',
  message: 'Process killed by OOM killer',
  language: 'any',
  buildTool: 'system',
  severity: 'critical',
  frequency: 'occasional',
  regex: '(Killed|signal: killed|exit code 137)',
  createdAt: datetime()
});

// Link memory errors to category
MATCH (cat:ErrorCategory {id: 'errorcategory:memory'})
MATCH (e1:ErrorPattern {id: 'error:nodejs:heap-oom'})
MATCH (e2:ErrorPattern {id: 'error:java:out-of-memory'})
MATCH (e3:ErrorPattern {id: 'error:system:oom-killed'})
CREATE (e1)-[:IN_CATEGORY]->(cat)
CREATE (e2)-[:IN_CATEGORY]->(cat)
CREATE (e3)-[:IN_CATEGORY]->(cat);

// ============================================================================
// JENKINS-SPECIFIC ERROR PATTERNS
// ============================================================================

CREATE (jenkinsSlaveError:ErrorPattern {
  id: 'error:jenkins:agent-offline',
  pattern: 'Agent went offline during the build',
  errorCode: 'AgentOffline',
  message: 'Jenkins agent disconnected',
  language: 'jenkins',
  buildTool: 'jenkins',
  severity: 'high',
  frequency: 'occasional',
  regex: 'Agent (.+) went offline',
  createdAt: datetime()
})

CREATE (jenkinsWorkspaceError:ErrorPattern {
  id: 'error:jenkins:workspace-locked',
  pattern: 'Workspace is locked',
  errorCode: 'WorkspaceLocked',
  message: 'Jenkins workspace is locked by another build',
  language: 'jenkins',
  buildTool: 'jenkins',
  severity: 'medium',
  frequency: 'occasional',
  regex: 'Workspace (.+) is locked',
  createdAt: datetime()
})

CREATE (jenkinsCredentialError:ErrorPattern {
  id: 'error:jenkins:credential-not-found',
  pattern: 'Could not find credentials entry',
  errorCode: 'CredentialNotFound',
  message: 'Jenkins credential not found or inaccessible',
  language: 'jenkins',
  buildTool: 'jenkins',
  severity: 'high',
  frequency: 'common',
  regex: 'Could not find credentials entry with ID \'([^\']+)\'',
  createdAt: datetime()
});

// Link Jenkins errors to configuration category
MATCH (cat:ErrorCategory {id: 'errorcategory:configuration'})
MATCH (e1:ErrorPattern {id: 'error:jenkins:agent-offline'})
MATCH (e2:ErrorPattern {id: 'error:jenkins:workspace-locked'})
MATCH (e3:ErrorPattern {id: 'error:jenkins:credential-not-found'})
CREATE (e1)-[:IN_CATEGORY]->(cat)
CREATE (e2)-[:IN_CATEGORY]->(cat)
CREATE (e3)-[:IN_CATEGORY]->(cat);
