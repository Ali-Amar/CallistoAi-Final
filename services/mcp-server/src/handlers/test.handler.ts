/**
 * Test MCP Handler
 * Handles test execution and analysis MCP tool calls
 */

import { logger } from '../utils/logger.js';

export class TestHandler {
  private apiBaseUrl: string;

  constructor() {
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';
  }

  async handleRunTestSuite(args: {
    projectId: string;
    testTypes?: string[];
    filter?: string;
    parallel?: boolean;
    coverage?: boolean;
    timeout?: number;
  }): Promise<any> {
    logger.info('Running test suite', { projectId: args.projectId, testTypes: args.testTypes });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/tests/run`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: args.projectId,
            testTypes: args.testTypes || ['unit'],
            filter: args.filter,
            parallel: args.parallel ?? true,
            coverage: args.coverage ?? false,
            timeout: args.timeout || 300000, // 5 minutes default
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to run test suite: ${response.status}`);
      }

      const result = await response.json() as {
        testRunId: string;
        status: string;
        estimatedDuration: number;
      };

      return {
        success: true,
        testRunId: result.testRunId,
        status: result.status,
        message: `Test suite started. Run ID: ${result.testRunId}`,
        estimatedDuration: result.estimatedDuration,
      };
    } catch (error: any) {
      logger.error('Run test suite failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetTestResults(args: {
    testRunId: string;
    includeDetails?: boolean;
  }): Promise<any> {
    logger.info('Getting test results', { testRunId: args.testRunId });

    try {
      const params = new URLSearchParams();
      if (args.includeDetails) params.append('includeDetails', 'true');

      const response = await fetch(
        `${this.apiBaseUrl}/api/tests/results/${args.testRunId}?${params.toString()}`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        if (response.status === 404) {
          return {
            success: false,
            error: 'Test run not found',
          };
        }
        throw new Error(`Failed to get test results: ${response.status}`);
      }

      const result = await response.json() as {
        status: string;
        summary: {
          total: number;
          passed: number;
          failed: number;
          skipped: number;
          duration: number;
        };
        coverage: unknown;
        failures?: { testName: string; error: string }[];
        completedAt: string;
      };

      return {
        success: true,
        testRunId: args.testRunId,
        status: result.status,
        summary: {
          total: result.summary.total,
          passed: result.summary.passed,
          failed: result.summary.failed,
          skipped: result.summary.skipped,
          duration: result.summary.duration,
          passRate: result.summary.total > 0 
            ? ((result.summary.passed / result.summary.total) * 100).toFixed(1) + '%'
            : 'N/A',
        },
        coverage: result.coverage,
        failures: result.failures?.slice(0, 10), // Limit failures for LLM context
        completedAt: result.completedAt,
      };
    } catch (error: any) {
      logger.error('Get test results failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleAnalyzeTestFailures(args: {
    testRunId: string;
    maxFailures?: number;
  }): Promise<any> {
    logger.info('Analyzing test failures', { testRunId: args.testRunId });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/tests/analyze/${args.testRunId}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            maxFailures: args.maxFailures || 10,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to analyze test failures: ${response.status}`);
      }

      const result = await response.json() as {
        totalFailures: number;
        analyzedCount: number;
        analysis: {
          testName: string;
          testFile: string;
          errorType: string;
          errorMessage: string;
          possibleCauses: string[];
          suggestedFixes: string[];
          similarFailures: string[];
        }[];
        patterns: string[];
        recommendations: string[];
      };

      return {
        success: true,
        testRunId: args.testRunId,
        totalFailures: result.totalFailures,
        analyzedCount: result.analyzedCount,
        analysis: result.analysis.map((a: any) => ({
          testName: a.testName,
          testFile: a.testFile,
          errorType: a.errorType,
          errorMessage: a.errorMessage,
          possibleCauses: a.possibleCauses,
          suggestedFixes: a.suggestedFixes,
          similarFailures: a.similarFailures,
        })),
        patterns: result.patterns,
        recommendations: result.recommendations,
      };
    } catch (error: any) {
      logger.error('Analyze test failures failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetTestHistory(args: {
    projectId: string;
    limit?: number;
    testType?: string;
  }): Promise<any> {
    logger.info('Getting test history', { projectId: args.projectId });

    try {
      const params = new URLSearchParams();
      params.append('projectId', args.projectId);
      if (args.limit) params.append('limit', String(args.limit));
      if (args.testType) params.append('testType', args.testType);

      const response = await fetch(
        `${this.apiBaseUrl}/api/tests/history?${params.toString()}`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get test history: ${response.status}`);
      }

      const result = await response.json() as {
        runs: {
          testRunId: string;
          status: string;
          passed: number;
          failed: number;
          total: number;
          passRate: number;
          duration: number;
          triggeredBy: string;
          createdAt: string;
        }[];
        trends: unknown;
        averagePassRate: number;
        totalRuns: number;
      };

      return {
        success: true,
        projectId: args.projectId,
        runs: result.runs.map((r: any) => ({
          testRunId: r.testRunId,
          status: r.status,
          passed: r.passed,
          failed: r.failed,
          total: r.total,
          passRate: r.passRate,
          duration: r.duration,
          triggeredBy: r.triggeredBy,
          createdAt: r.createdAt,
        })),
        trends: result.trends,
        averagePassRate: result.averagePassRate,
        totalRuns: result.totalRuns,
      };
    } catch (error: any) {
      logger.error('Get test history failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetCoverageReport(args: {
    testRunId: string;
    format?: 'summary' | 'detailed';
  }): Promise<any> {
    logger.info('Getting coverage report', { testRunId: args.testRunId });

    try {
      const params = new URLSearchParams();
      params.append('format', args.format || 'summary');

      const response = await fetch(
        `${this.apiBaseUrl}/api/tests/coverage/${args.testRunId}?${params.toString()}`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get coverage report: ${response.status}`);
      }

      const result = await response.json() as {
        coverage: {
          lines: number;
          statements: number;
          branches: number;
          functions: number;
        };
        uncoveredFiles?: string[];
        lowCoverageFiles?: string[];
        recommendations: string[];
      };

      return {
        success: true,
        testRunId: args.testRunId,
        coverage: {
          lines: result.coverage.lines,
          statements: result.coverage.statements,
          branches: result.coverage.branches,
          functions: result.coverage.functions,
        },
        uncoveredFiles: result.uncoveredFiles?.slice(0, 10),
        lowCoverageFiles: result.lowCoverageFiles?.slice(0, 10),
        recommendations: result.recommendations,
      };
    } catch (error: any) {
      logger.error('Get coverage report failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleCompareTestRuns(args: {
    baseRunId: string;
    compareRunId: string;
  }): Promise<any> {
    logger.info('Comparing test runs', { baseRunId: args.baseRunId, compareRunId: args.compareRunId });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/tests/compare`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            baseRunId: args.baseRunId,
            compareRunId: args.compareRunId,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to compare test runs: ${response.status}`);
      }

      const result = await response.json() as {
        base: { status: string };
        compare: { status: string };
        passRateDelta: number;
        durationDelta: number;
        newFailures: string[];
        fixedTests: string[];
        newTests: string[];
        removedTests: string[];
        analysis: string;
        verdict: string;
      };

      return {
        success: true,
        comparison: {
          baseRunId: args.baseRunId,
          compareRunId: args.compareRunId,
          baseStatus: result.base.status,
          compareStatus: result.compare.status,
          passRateDelta: result.passRateDelta,
          durationDelta: result.durationDelta,
          newFailures: result.newFailures,
          fixedTests: result.fixedTests,
          newTests: result.newTests,
          removedTests: result.removedTests,
        },
        analysis: result.analysis,
        verdict: result.verdict,
      };
    } catch (error: any) {
      logger.error('Compare test runs failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetFlakyTests(args: {
    projectId: string;
    minOccurrences?: number;
  }): Promise<any> {
    logger.info('Getting flaky tests', { projectId: args.projectId });

    try {
      const params = new URLSearchParams();
      params.append('projectId', args.projectId);
      if (args.minOccurrences) params.append('minOccurrences', String(args.minOccurrences));

      const response = await fetch(
        `${this.apiBaseUrl}/api/tests/flaky?${params.toString()}`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get flaky tests: ${response.status}`);
      }

      const result = await response.json() as {
        flakyTests: {
          testName: string;
          testFile: string;
          flakyRate: number;
          occurrences: number;
          lastFlake: string;
          pattern: string;
          suggestedFix: string;
        }[];
        totalFlaky: number;
        overallFlakyRate: number;
        recommendations: string[];
      };

      return {
        success: true,
        projectId: args.projectId,
        flakyTests: result.flakyTests.map((t: any) => ({
          testName: t.testName,
          testFile: t.testFile,
          flakyRate: t.flakyRate,
          occurrences: t.occurrences,
          lastFlake: t.lastFlake,
          pattern: t.pattern,
          suggestedFix: t.suggestedFix,
        })),
        totalFlaky: result.totalFlaky,
        overallFlakyRate: result.overallFlakyRate,
        recommendations: result.recommendations,
      };
    } catch (error: any) {
      logger.error('Get flaky tests failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleRetryFailedTests(args: {
    testRunId: string;
    maxRetries?: number;
  }): Promise<any> {
    logger.info('Retrying failed tests', { testRunId: args.testRunId });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/tests/retry`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            testRunId: args.testRunId,
            maxRetries: args.maxRetries || 2,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to retry failed tests: ${response.status}`);
      }

      const result = await response.json() as {
        newTestRunId: string;
        testsToRetry: number;
        status: string;
      };

      return {
        success: true,
        newTestRunId: result.newTestRunId,
        testsToRetry: result.testsToRetry,
        status: result.status,
        message: `Retry run started with ${result.testsToRetry} tests`,
      };
    } catch (error: any) {
      logger.error('Retry failed tests failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
