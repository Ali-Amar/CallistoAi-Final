/**
 * Test MCP Tools
 * MCP tools for test execution and analysis
 */

import { z } from 'zod';

export const testTools = {
  run_test_suite: {
    name: 'run_test_suite',
    description: 'Run a test suite for a service. Publishes a test task to the test queue.',
    inputSchema: z.object({
      serviceName: z.string().describe('Name of the service to test'),
      testType: z.enum(['unit', 'integration', 'e2e', 'performance', 'security', 'smoke', 'regression']).describe('Type of tests to run'),
      environment: z.string().default('test').describe('Target environment'),
      buildNumber: z.number().optional().describe('Associated build number'),
      commitHash: z.string().optional().describe('Commit hash to test'),
      testSuite: z.string().optional().describe('Specific test suite to run'),
    }),
  },

  get_test_results: {
    name: 'get_test_results',
    description: 'Get test results for a specific build or test run.',
    inputSchema: z.object({
      taskId: z.string().optional().describe('Test task ID'),
      serviceName: z.string().optional().describe('Service name'),
      buildNumber: z.number().optional().describe('Build number'),
    }),
  },

  get_test_history: {
    name: 'get_test_history',
    description: 'Get test execution history for a service.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      testType: z.string().optional().describe('Filter by test type'),
      limit: z.number().default(10).describe('Number of results to return'),
    }),
  },

  analyze_test_failures: {
    name: 'analyze_test_failures',
    description: 'Analyze test failure patterns for a service. Returns common failure reasons and suggested fixes.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      testType: z.string().optional().describe('Filter by test type'),
      timeRange: z.enum(['24h', '7d', '30d']).default('7d').describe('Time range to analyze'),
    }),
  },

  get_coverage_report: {
    name: 'get_coverage_report',
    description: 'Get code coverage report for a service.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      buildNumber: z.number().optional().describe('Specific build number'),
    }),
  },

  compare_test_runs: {
    name: 'compare_test_runs',
    description: 'Compare test results between two builds or branches.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      baseline: z.union([z.number(), z.string()]).describe('Baseline build number or branch'),
      comparison: z.union([z.number(), z.string()]).describe('Comparison build number or branch'),
    }),
  },

  get_flaky_tests: {
    name: 'get_flaky_tests',
    description: 'Identify flaky tests that pass and fail intermittently.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      threshold: z.number().default(0.1).describe('Flakiness threshold (0-1)'),
    }),
  },

  suggest_test_improvements: {
    name: 'suggest_test_improvements',
    description: 'Get suggestions for improving test coverage and reliability based on historical data.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
    }),
  },
};

export type TestToolName = keyof typeof testTools;
