/**
 * MCP Worker Integration
 * Allows BuildWorker to use MCP tools via HTTP calls to the API service
 */

import { logger } from '../utils/logger.js';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';
const MCP_REQUEST_TIMEOUT_MS = Number.parseInt(process.env.MCP_REQUEST_TIMEOUT_MS ?? '', 10) || 30000;

export interface BuildDecisionContext {
  serviceName: string;
  commitHash: string;
  environment: string;
  isCached: boolean;
  dependencies: {
    upstream: string[];
    downstream: string[];
  };
  shouldProceed: boolean;
  reason: string;
}

/**
 * Call an MCP tool via the API service
 */
async function callMCPTool(toolName: string, args: any): Promise<any> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), MCP_REQUEST_TIMEOUT_MS);

    const response = await fetch(`${API_BASE_URL}/api/mcp/tools/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        toolName,
        args
      }),
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`MCP tool call failed: ${errorText || response.statusText}`);
    }

    const data: any = await response.json();
    return data.result;
  } catch (error: any) {
    logger.error(`Failed to call MCP tool ${toolName}:`, error);
    throw error;
  }
}

/**
 * Use MCP tools to make build decisions
 */
export async function makeBuildDecision(
  serviceName: string,
  commitHash: string,
  environment: string
): Promise<BuildDecisionContext> {
  try {
    // Step 1: Check if build is cached
    const cacheStatus = await callMCPTool('check_build_cache', {
      serviceName,
      commitHash
    });
    logger.info(`Build cache check for ${serviceName}:`, cacheStatus);
    
    // Step 2: Query dependencies
    const dependencies = await callMCPTool('query_dependency_graph', {
      service: serviceName
    });
    logger.info(`Dependencies for ${serviceName}:`, dependencies);
    
    // Step 3: Make decision
    const shouldProceed = !cacheStatus.isCached; // Skip if cached
    const reason = cacheStatus.isCached 
      ? `Build already cached from ${new Date(cacheStatus.lastBuildTime || 0).toISOString()}`
      : 'No cache hit, proceeding with build';
    
    return {
      serviceName,
      commitHash,
      environment,
      isCached: cacheStatus.isCached,
      dependencies: {
          upstream: dependencies.dependencies || [],
          downstream: dependencies.dependents || []
      },
      shouldProceed,
      reason
    };
  } catch (error) {
    logger.error('Failed to make build decision:', error);
    // Fail safe: proceed with build if decision fails
    return {
      serviceName,
      commitHash,
      environment,
      isCached: false,
      dependencies: {
          upstream: [],
          downstream: []
      },
      shouldProceed: true,
      reason: 'Decision system error, proceeding with safety default'
    };
  }
}

/**
 * Store build result in knowledge graph
 */
export async function storeBuildResult(
  taskId: string,
  serviceName: string,
  result: {
    status: 'success' | 'failure' | 'cancelled';
    duration: number;
    buildNumber?: number;
    logs?: string;
    commitHash?: string;
    branch?: string;
    environment?: string;
  }
): Promise<void> {
  try {
    await callMCPTool('store_build_result', {
      taskId,
      serviceName,
      result: {
        ...result,
        buildNumber: result.buildNumber || 0,
        branch: result.branch || 'main',
        commitHash: result.commitHash || 'HEAD',
        environment: result.environment || 'development',
        result: result.status === 'success' ? 'SUCCESS' : 'FAILURE'
      }
    });
    logger.info(`Build result stored for ${taskId}`);
  } catch (error) {
    logger.warn('Failed to store build result in knowledge graph:', error);
    // Non-critical, continue
  }
}

/**
 * Publish build event to Kafka via MCP
 */
export async function publishBuildEvent(event: {
  taskId: string;
  serviceName: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  buildNumber?: number;
  duration?: number;
}): Promise<void> {
  try {
    await callMCPTool('publish_build_event', {
      event
    });
    logger.info(`Build event published: ${event.taskId}`);
  } catch (error) {
    logger.warn('Failed to publish build event:', error);
    // Non-critical, continue
  }
}

/**
 * Get build instructions from knowledge graph
 */
export async function getBuildInstructions(serviceName: string, taskId?: string): Promise<string> {
  try {
    const result = await callMCPTool('get_build_instructions', {
      service: serviceName,
      task: taskId || serviceName
    });
    return result?.instructions || '';
  } catch (error) {
    logger.warn(`Failed to get build instructions for ${serviceName}:`, error);
    return '';
  }
}

