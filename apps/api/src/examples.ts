/**
 * Example usage of CallistoAI API
 * This file demonstrates how to use the pipeline utilities programmatically
 */

import {
  executePipeline,
  executeBatchPipeline,
  createPipelineConfig,
  validatePipelineConfig,
  type PipelineConfig,
} from './pipeline.js';
import { logger } from './utils/logger.js';

/**
 * Example 1: Single build execution
 */
async function singleBuildExample() {
  logger.info('=== Example 1: Single Build ===');

  const config = createPipelineConfig(
    'sample-service',
    'main',
    'development',
    {
      parameters: {
        DOCKER_TAG: 'v1.0.0',
        SKIP_TESTS: 'false',
      },
      requestedBy: 'example-script',
    }
  );

  // Validate configuration
  const validation = validatePipelineConfig(config);
  if (!validation.valid) {
    logger.error('Invalid configuration', { errors: validation.errors });
    return;
  }

  // Execute pipeline
  const result = await executePipeline(config);

  if (result.success) {
    logger.info('Build triggered successfully', {
      taskId: result.taskId,
      analysis: result.analysis,
    });
  } else {
    logger.error('Build failed', { error: result.error });
  }
}

/**
 * Example 2: Batch build execution
 */
async function batchBuildExample() {
  logger.info('=== Example 2: Batch Build ===');

  const builds: PipelineConfig[] = [
    createPipelineConfig('service-1', 'main', 'development'),
    createPipelineConfig('service-2', 'feature-auth', 'staging'),
    createPipelineConfig('service-3', 'hotfix-123', 'production', {
      parameters: { PRIORITY: 'high' },
    }),
  ];

  const results = await executeBatchPipeline(builds);

  results.forEach((result, index) => {
    logger.info(`Build ${index + 1}:`, {
      success: result.success,
      taskId: result.taskId,
      error: result.error,
    });
  });
}

/**
 * Example 3: Using the API directly
 */
async function directApiExample() {
  logger.info('=== Example 3: Direct API Call ===');

  const apiUrl = 'http://localhost:3000';

  // Trigger a build via HTTP
  const response = await fetch(`${apiUrl}/api/builds`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      serviceName: 'sample-service',
      commitHash: 'main',
      environment: 'development',
      parameters: {
        DOCKER_TAG: 'v2.0.0',
      },
      requestedBy: 'api-example',
    }),
  });

  const data = await response.json();
  logger.info('API Response:', data);
}

/**
 * Example 4: Agent chat interaction
 */
async function agentChatExample() {
  logger.info('=== Example 4: Agent Chat ===');

  const apiUrl = 'http://localhost:3000';

  const response = await fetch(`${apiUrl}/api/agent/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: 'What are the best practices for deploying to production?',
      systemPrompt: 'You are a DevOps and CI/CD expert',
    }),
  });

  const data = await response.json();
  logger.info('Agent Response:', (data as any).response);
}

/**
 * Example 5: Build analysis
 */
async function buildAnalysisExample() {
  logger.info('=== Example 5: Build Analysis ===');

  const apiUrl = 'http://localhost:3000';

  const response = await fetch(`${apiUrl}/api/agent/analyze`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      serviceName: 'critical-service',
      commitHash: 'hotfix-urgent',
      environment: 'production',
      context: 'Emergency hotfix for critical bug affecting 50% of users',
    }),
  });

  const data = await response.json();
  logger.info('Analysis:', (data as any).analysis);
}

/**
 * Run all examples
 */
async function runExamples() {
  try {
    // Wait for API to be ready
    logger.info('Waiting for API to be ready...');
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Run examples sequentially
    await singleBuildExample();
    await new Promise(resolve => setTimeout(resolve, 1000));

    await batchBuildExample();
    await new Promise(resolve => setTimeout(resolve, 1000));

    await directApiExample();
    await new Promise(resolve => setTimeout(resolve, 1000));

    await agentChatExample();
    await new Promise(resolve => setTimeout(resolve, 1000));

    await buildAnalysisExample();

    logger.info('=== All examples completed ===');
  } catch (error) {
    logger.error('Example execution failed', error);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runExamples().catch(error => {
    logger.error('Fatal error', error);
    process.exit(1);
  });
}

export {
  singleBuildExample,
  batchBuildExample,
  directApiExample,
  agentChatExample,
  buildAnalysisExample,
};
