/**
 * Agent Exports
 * Exports all agent classes for use in workers
 */

export { TestAgent } from './TestAgent.js';
export type { 
  TestAgentConfig, 
  TestPlan, 
  TestStage, 
  TestExecutionResult, 
  TestFailure, 
  FailureAnalysis 
} from './TestAgent.js';

export {
  callMCPTool,
  getTestInstructions,
  analyzeTestFailure,
  storeTestResult,
  findSimilarTestFailures,
  getTestHistory,
  detectFlakyTests
} from './test-mcp-integration.js';

export {
  listWorkerAgents,
  getWorkerAgent,
} from './registry.js';

export type {
  WorkerAgentId,
  WorkerAgentDescriptor,
} from './registry.js';
