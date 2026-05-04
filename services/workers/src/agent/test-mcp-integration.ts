/**
 * Test MCP Integration
 * Provides MCP tool integration for the TestAgent
 */

import { logger } from '../utils/logger.js';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

export interface TestInstructions {
  projectType: string;
  testCommand: string;
  coverageCommand: string;
  testFramework: string;
  timeout: number;
  stages: Array<{
    name: string;
    command: string;
    order: number;
    timeout: number;
    optional: boolean;
  }>;
}

export interface FailureAnalysisResult {
  pattern?: string;
  causes?: string[];
  resolutions?: Array<{
    name: string;
    description: string;
    steps: string[];
    automated: boolean;
    successRate: number;
  }>;
  similarFailures?: string[];
}

export interface TestResultStorage {
  testRunId: string;
  projectId: string;
  projectType: string;
  commitHash: string;
  branch: string;
  status: string;
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    passRate: number;
  };
  coverage?: {
    lines: number;
    statements: number;
    branches: number;
    functions: number;
  } | undefined;
  failureCount: number;
  analysis?: any;
  completedAt: Date;
}

/**
 * Call an MCP tool via the API service
 */
export async function callMCPTool(toolName: string, args: any): Promise<any> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/mcp/tools/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        toolName,
        args
      })
    });

    if (!response.ok) {
      const errorData: any = await response.json();
      throw new Error(`MCP tool call failed: ${errorData.error || response.statusText}`);
    }

    const data: any = await response.json();
    return data.result;
  } catch (error: any) {
    logger.error(`Failed to call MCP tool ${toolName}:`, error);
    throw error;
  }
}

/**
 * Get test instructions from knowledge graph
 */
export async function getTestInstructions(projectType: string): Promise<TestInstructions> {
  try {
    const result = await callMCPTool('get_build_instructions', {
      projectType,
      context: 'testing'
    });

    if (!result.success) {
      throw new Error(result.error || 'Failed to get test instructions');
    }

    return {
      projectType: result.projectType || projectType,
      testCommand: result.testCommand || getDefaultTestCommand(projectType),
      coverageCommand: result.coverageCommand || getDefaultCoverageCommand(projectType),
      testFramework: result.testFramework || getDefaultTestFramework(projectType),
      timeout: result.timeout || 300000,
      stages: result.stages || getDefaultTestStages(projectType)
    };
  } catch (error: any) {
    logger.warn('Failed to get test instructions from graph, using defaults', { 
      projectType, 
      error: error.message 
    });

    return {
      projectType,
      testCommand: getDefaultTestCommand(projectType),
      coverageCommand: getDefaultCoverageCommand(projectType),
      testFramework: getDefaultTestFramework(projectType),
      timeout: 300000,
      stages: getDefaultTestStages(projectType)
    };
  }
}

/**
 * Analyze test failure using knowledge graph
 */
export async function analyzeTestFailure(params: {
  errorType: string;
  errorMessage: string;
  projectType: string;
  testFile?: string;
}): Promise<FailureAnalysisResult | null> {
  try {
    const result = await callMCPTool('analyze_failure_patterns', {
      errorPattern: params.errorMessage,
      language: projectTypeToLanguage(params.projectType),
      context: 'test'
    });

    if (!result.success) {
      return null;
    }

    return {
      pattern: result.pattern,
      causes: result.possibleCauses || [],
      resolutions: (result.resolutions || []).map((r: any) => ({
        name: r.name,
        description: r.description,
        steps: r.steps || [],
        automated: r.automated || false,
        successRate: r.successRate || 0
      })),
      similarFailures: result.similarFailures || []
    };
  } catch (error: any) {
    logger.warn('Failed to analyze test failure', { 
      errorType: params.errorType, 
      error: error.message 
    });
    return null;
  }
}

/**
 * Store test result in knowledge graph
 */
export async function storeTestResult(result: TestResultStorage): Promise<void> {
  try {
    await callMCPTool('store_build_result', {
      taskId: result.testRunId,
      serviceName: result.projectId,
      result: {
        status: result.status === 'success' ? 'SUCCESS' : 'FAILURE',
        result: result.status.toUpperCase(),
        duration: result.summary.duration,
        buildNumber: 0,
        branch: result.branch,
        commitHash: result.commitHash,
        environment: 'test',
        testResults: {
          passed: result.summary.passed,
          failed: result.summary.failed,
          skipped: result.summary.skipped,
          passRate: result.summary.passRate
        },
        coverage: result.coverage
      }
    });

    logger.info('Test result stored in knowledge graph', { 
      testRunId: result.testRunId,
      projectId: result.projectId
    });
  } catch (error: any) {
    logger.warn('Failed to store test result in knowledge graph', { 
      error: error.message,
      testRunId: result.testRunId
    });
  }
}

/**
 * Find similar test failures from history
 */
export async function findSimilarTestFailures(params: {
  errorType: string;
  projectType: string;
  limit?: number;
}): Promise<Array<{
  testRunId: string;
  projectId: string;
  errorMessage: string;
  resolution?: string;
  wasResolved: boolean;
}>> {
  try {
    const result = await callMCPTool('find_similar_failures', {
      errorType: params.errorType,
      projectType: params.projectType,
      limit: params.limit || 5
    });

    if (!result.success) {
      return [];
    }

    return result.failures || [];
  } catch (error: any) {
    logger.warn('Failed to find similar failures', { error: error.message });
    return [];
  }
}

/**
 * Get test history for a project
 */
export async function getTestHistory(params: {
  projectId: string;
  limit?: number;
}): Promise<Array<{
  testRunId: string;
  status: string;
  passed: number;
  failed: number;
  passRate: number;
  completedAt: Date;
}>> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/tests/history?projectId=${encodeURIComponent(params.projectId)}&limit=${params.limit || 10}`,
      {
        headers: { 'Content-Type': 'application/json' }
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to get test history: ${response.status}`);
    }

    const result = await response.json() as { runs?: Array<any> };
    return result.runs || [];
  } catch (error: any) {
    logger.warn('Failed to get test history', { error: error.message });
    return [];
  }
}

/**
 * Detect test flakiness for a project
 */
export async function detectFlakyTests(params: {
  projectId: string;
  minOccurrences?: number;
}): Promise<Array<{
  testName: string;
  testFile: string;
  flakyRate: number;
  occurrences: number;
  lastFlake: Date;
  pattern?: string;
}>> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/tests/flaky?projectId=${encodeURIComponent(params.projectId)}&minOccurrences=${params.minOccurrences || 3}`,
      {
        headers: { 'Content-Type': 'application/json' }
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to detect flaky tests: ${response.status}`);
    }

    const result = await response.json() as { flakyTests?: Array<any> };
    return result.flakyTests || [];
  } catch (error: any) {
    logger.warn('Failed to detect flaky tests', { error: error.message });
    return [];
  }
}

// Helper functions

function projectTypeToLanguage(projectType: string): string {
  const mapping: Record<string, string> = {
    nodejs: 'javascript',
    typescript: 'typescript',
    python: 'python',
    java: 'java',
    go: 'go',
    react: 'typescript',
    rust: 'rust'
  };
  return mapping[projectType] || 'javascript';
}

function getDefaultTestCommand(projectType: string): string {
  const commands: Record<string, string> = {
    nodejs: 'npm test',
    typescript: 'npm test',
    python: 'pytest',
    java: 'mvn test',
    go: 'go test -v ./...',
    react: 'npm test',
    rust: 'cargo test'
  };
  return commands[projectType] || 'npm test';
}

function getDefaultCoverageCommand(projectType: string): string {
  const commands: Record<string, string> = {
    nodejs: 'npm test -- --coverage',
    typescript: 'npm run test:coverage',
    python: 'pytest --cov=src --cov-report=xml',
    java: 'mvn test jacoco:report',
    go: 'go test -v -coverprofile=coverage.out ./...',
    react: 'npm test -- --coverage',
    rust: 'cargo tarpaulin'
  };
  return commands[projectType] || 'npm test -- --coverage';
}

function getDefaultTestFramework(projectType: string): string {
  const frameworks: Record<string, string> = {
    nodejs: 'jest',
    typescript: 'jest',
    python: 'pytest',
    java: 'junit',
    go: 'testing',
    react: 'vitest',
    rust: 'cargo test'
  };
  return frameworks[projectType] || 'jest';
}

function getDefaultTestStages(projectType: string): TestInstructions['stages'] {
  return [
    {
      name: 'unit',
      command: getDefaultTestCommand(projectType),
      order: 1,
      timeout: 300000,
      optional: false
    },
    {
      name: 'integration',
      command: `${getDefaultTestCommand(projectType)} --testPathPattern=integration`,
      order: 2,
      timeout: 600000,
      optional: true
    },
    {
      name: 'e2e',
      command: 'npm run test:e2e',
      order: 3,
      timeout: 900000,
      optional: true
    }
  ];
}
