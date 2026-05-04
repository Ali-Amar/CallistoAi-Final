/**
 * Workflow MCP Handler
 * Executes autonomous workflow tools via Callisto API workflow endpoints
 */

import { logger } from '../utils/logger.js';

interface HandlerResult {
  success: boolean;
  [key: string]: unknown;
}

export class WorkflowHandler {
  private apiBaseUrl: string;
  private apiAuthToken: string | undefined;

  constructor() {
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';
    this.apiAuthToken = process.env.API_AUTH_TOKEN;
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiAuthToken) {
      headers.Authorization = `Bearer ${this.apiAuthToken}`;
    }

    return headers;
  }

  async handleExecuteWorkflow(args: {
    githubUrl: string;
    branch?: string;
    environment?: 'development' | 'staging' | 'production';
    deployTarget?: string;
    skipTests?: boolean;
    namespace?: string;
    replicaCount?: number;
    servicePort?: number;
    imageTag?: string;
    applyKubernetesManifests?: boolean;
    waitForRollout?: boolean;
    autoCreateNamespace?: boolean;
    integrationIds?: string[];
    documentationUrls?: string[];
    cloudProjectId?: string;
    cloudRegion?: string;
    provisioningFormat?: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
    credentials?: {
      github?: string;
      docker?: string;
      kubernetes?: string;
    };
  }): Promise<HandlerResult> {
    logger.info('Executing workflow via MCP', {
      githubUrl: args.githubUrl,
      deployTarget: args.deployTarget,
      environment: args.environment,
    });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/workflow/execute-sync`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(args),
      });

      if (!response.ok) {
        throw new Error(`Workflow execution failed: ${response.status}`);
      }

      const result = await response.json() as {
        success: boolean;
        workflowId: string;
        pipelineId: string;
        summary: string;
        steps: unknown[];
        architecture?: unknown;
        build?: unknown;
        test?: unknown;
        deployment?: unknown;
        error?: string;
      };

      return {
        success: result.success,
        workflowId: result.workflowId,
        pipelineId: result.pipelineId,
        summary: result.summary,
        steps: result.steps,
        architecture: result.architecture,
        build: result.build,
        test: result.test,
        deployment: result.deployment,
        error: result.error,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Workflow execution failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handleGetWorkflowStatus(args: { workflowId: string }): Promise<HandlerResult> {
    logger.info('Getting workflow status', { workflowId: args.workflowId });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/workflow/status/${args.workflowId}`, {
        headers: this.buildHeaders(),
      });

      if (!response.ok) {
        if (response.status === 404) {
          return { success: false, error: 'Workflow not found' };
        }
        throw new Error(`Failed to get workflow status: ${response.status}`);
      }

      const result = await response.json() as Record<string, unknown>;
      return {
        success: true,
        ...result,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Get workflow status failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handleGetPipeline(args: { pipelineId: string }): Promise<HandlerResult> {
    logger.info('Getting pipeline', { pipelineId: args.pipelineId });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/workflow/pipeline/${args.pipelineId}`, {
        headers: this.buildHeaders(),
      });

      if (!response.ok) {
        if (response.status === 404) {
          return { success: false, error: 'Pipeline not found' };
        }
        throw new Error(`Failed to get pipeline: ${response.status}`);
      }

      const result = await response.json() as Record<string, unknown>;
      return {
        success: true,
        pipeline: result,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Get pipeline failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handleListPipelines(args: { limit?: number; status?: string }): Promise<HandlerResult> {
    logger.info('Listing pipelines', { limit: args.limit, status: args.status });

    try {
      const params = new URLSearchParams();
      if (args.limit) params.append('limit', String(args.limit));

      const response = await fetch(`${this.apiBaseUrl}/api/workflow/pipelines?${params.toString()}`, {
        headers: this.buildHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to list pipelines: ${response.status}`);
      }

      const result = await response.json() as {
        pipelines: Array<Record<string, unknown>>;
      };

      const filtered = args.status
        ? result.pipelines.filter((pipeline) => pipeline.status === args.status)
        : result.pipelines;

      return {
        success: true,
        pipelines: filtered,
        count: filtered.length,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('List pipelines failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handlePreflightCheck(args: {
    githubUrl: string;
    environment?: 'development' | 'staging' | 'production';
  }): Promise<HandlerResult> {
    logger.info('Running workflow preflight check', { githubUrl: args.githubUrl });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/workflow/preflight`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(args),
      });

      if (!response.ok) {
        throw new Error(`Preflight check failed: ${response.status}`);
      }

      const result = await response.json() as Record<string, unknown>;
      return {
        success: true,
        ...result,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Preflight check failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handleGetErrorPatterns(args: { limit?: number; nodeType?: string }): Promise<HandlerResult> {
    logger.info('Getting workflow error patterns', { limit: args.limit, nodeType: args.nodeType });

    try {
      const params = new URLSearchParams();
      if (args.limit) params.append('limit', String(args.limit));

      const response = await fetch(`${this.apiBaseUrl}/api/workflow/errors?${params.toString()}`, {
        headers: this.buildHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to get error patterns: ${response.status}`);
      }

      const result = await response.json() as {
        patterns: Array<Record<string, unknown>>;
      };

      const filtered = args.nodeType
        ? result.patterns.filter((pattern) => pattern.nodeType === args.nodeType)
        : result.patterns;

      return {
        success: true,
        patterns: filtered,
        count: filtered.length,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Get error patterns failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handleAddErrorResolution(args: {
    patternId: string;
    resolution: string;
    suggestedFix?: string;
  }): Promise<HandlerResult> {
    logger.info('Adding workflow error resolution', { patternId: args.patternId });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/workflow/errors/${args.patternId}/resolution`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({
          resolution: args.resolution,
          suggestedFix: args.suggestedFix,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to add error resolution: ${response.status}`);
      }

      const result = await response.json() as Record<string, unknown>;
      return {
        success: true,
        ...result,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Add error resolution failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handleRetryStep(_args: { pipelineId: string; stepId: string }): Promise<HandlerResult> {
    return {
      success: false,
      error: 'Retry step is not implemented yet in API workflow routes.',
    };
  }

  async handleCancelWorkflow(_args: { workflowId: string }): Promise<HandlerResult> {
    return {
      success: false,
      error: 'Cancel workflow is not implemented yet in API workflow routes.',
    };
  }
}

export default WorkflowHandler;
