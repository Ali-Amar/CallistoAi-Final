import { buildAgent } from './agents/orchestrator/build-agent.js';
import { logger } from './utils/logger.js';

/**
 * Pipeline orchestration utilities and helpers
 * This file provides programmatic access to the build pipeline
 */

export interface PipelineConfig {
  serviceName: string;
  commitHash: string;
  environment: 'development' | 'staging' | 'production';
  parameters?: Record<string, string>;
  requestedBy?: string;
}

export interface PipelineResult {
  success: boolean;
  taskId?: string;
  error?: string;
  analysis?: {
    shouldBuild: boolean;
    reason: string;
    priority?: 'low' | 'normal' | 'high';
  };
}

/**
 * Execute a build pipeline
 */
export async function executePipeline(config: PipelineConfig): Promise<PipelineResult> {
  try {
    logger.info('Executing pipeline', config);

    const result = await buildAgent.execute({
      serviceName: config.serviceName,
      commitHash: config.commitHash,
      environment: config.environment,
      parameters: config.parameters,
      requestedBy: config.requestedBy,
    });

    if (result.error) {
      return {
        success: false,
        error: result.error,
      };
    }

    return {
      success: true,
      taskId: result.taskId,
      analysis: result.analysis,
    };
  } catch (error: any) {
    logger.error('Pipeline execution failed', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Execute multiple pipelines in parallel
 */
export async function executeBatchPipeline(
  configs: PipelineConfig[]
): Promise<PipelineResult[]> {
  logger.info(`Executing batch pipeline: ${configs.length} builds`);

  const results = await Promise.allSettled(
    configs.map(config => executePipeline(config))
  );

  return results.map((result, index) => {
    if (result.status === 'fulfilled') {
      return result.value;
    } else {
      return {
        success: false,
        error: result.reason.message,
      };
    }
  });
}

/**
 * Create a pipeline configuration
 */
export function createPipelineConfig(
  serviceName: string,
  commitHash: string,
  environment: 'development' | 'staging' | 'production',
  options?: {
    parameters?: Record<string, string>;
    requestedBy?: string;
  }
): PipelineConfig {
  return {
    serviceName,
    commitHash,
    environment,
    parameters: options?.parameters,
    requestedBy: options?.requestedBy,
  };
}

/**
 * Validate pipeline configuration
 */
export function validatePipelineConfig(config: PipelineConfig): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!config.serviceName || config.serviceName.trim() === '') {
    errors.push('serviceName is required');
  }

  if (!config.commitHash || config.commitHash.trim() === '') {
    errors.push('commitHash is required');
  }

  if (!['development', 'staging', 'production'].includes(config.environment)) {
    errors.push('environment must be one of: development, staging, production');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export default {
  executePipeline,
  executeBatchPipeline,
  createPipelineConfig,
  validatePipelineConfig,
};
