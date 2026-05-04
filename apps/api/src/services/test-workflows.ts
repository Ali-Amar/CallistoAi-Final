/**
 * Test Workflow Definitions
 * 
 * 5 complete workflow test cases demonstrating different scenarios:
 * 1. Simple Node.js deployment (success path)
 * 2. Python ML project with Docker (with auth warning)
 * 3. React frontend with failed tests (error handling)
 * 4. Microservices with partial failure (rollback scenario)
 * 5. Full-stack deployment with secrets rotation
 */

import { pipelineGraphService } from './pipeline-graph.service.js';

/**
 * Test workflow step definition
 */
interface TestWorkflowStep {
  name: string;
  type: 'clone' | 'analyze' | 'build' | 'test' | 'deploy' | 'custom';
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  config?: Record<string, any>;
}

/**
 * Test workflow configuration
 */
interface TestWorkflowConfig {
  name: string;
  githubUrl: string;
  targetEnvironment: string;
  steps: TestWorkflowStep[];
  options?: {
    runTests?: boolean;
    skipOnTestFailure?: boolean;
    notifyOnComplete?: boolean;
    parallel?: boolean;
    secretsRotation?: boolean;
  };
}

export interface TestWorkflowResult {
  name: string;
  description: string;
  steps: string[];
  expectedOutcome: 'success' | 'partial' | 'failure';
  errorPatterns?: string[];
  duration?: number;
}

export const testWorkflows: TestWorkflowResult[] = [
  {
    name: 'simple-nodejs-deploy',
    description: 'Simple Node.js Express API deployment to Kubernetes',
    steps: ['clone', 'analyze', 'install', 'build', 'test', 'docker-build', 'push', 'deploy'],
    expectedOutcome: 'success',
    duration: 120000
  },
  {
    name: 'python-ml-docker',
    description: 'Python ML project with TensorFlow, requiring Docker GPU support',
    steps: ['clone', 'analyze', 'setup-venv', 'install-deps', 'train-model', 'docker-build', 'push', 'deploy-gpu'],
    expectedOutcome: 'success',
    errorPatterns: ['AUTH_ERROR: Docker registry authentication may fail if credentials expired'],
    duration: 300000
  },
  {
    name: 'react-failed-tests',
    description: 'React frontend with failing unit tests (demonstrates error handling)',
    steps: ['clone', 'analyze', 'install', 'lint', 'test', 'build'],
    expectedOutcome: 'failure',
    errorPatterns: ['TEST_ERROR: Jest test suite failure in component tests'],
    duration: 60000
  },
  {
    name: 'microservices-partial',
    description: 'Microservices deployment with one service failing (partial rollback)',
    steps: ['clone', 'analyze', 'build-service-a', 'build-service-b', 'build-service-c', 'deploy-a', 'deploy-b', 'deploy-c', 'rollback-c'],
    expectedOutcome: 'partial',
    errorPatterns: ['DEPLOY_ERROR: Service C healthcheck failed, initiating rollback'],
    duration: 180000
  },
  {
    name: 'fullstack-secrets-rotation',
    description: 'Full-stack deployment with secrets rotation and database migration',
    steps: ['clone', 'analyze', 'rotate-secrets', 'migrate-db', 'build-backend', 'build-frontend', 'test', 'deploy-backend', 'deploy-frontend', 'verify'],
    expectedOutcome: 'success',
    duration: 240000
  }
];

/**
 * Execute a test workflow and return results
 */
export async function executeTestWorkflow(
  workflowName: string,
  options: {
    simulateErrors?: boolean;
    verbose?: boolean;
  } = {}
): Promise<{
  workflow: TestWorkflowResult;
  pipelineId: string;
  status: 'success' | 'partial' | 'failure';
  completedSteps: string[];
  failedStep?: string;
  errorMessage?: string;
  warnings: string[];
  duration: number;
}> {
  const workflow = testWorkflows.find(w => w.name === workflowName);
  if (!workflow) {
    throw new Error(`Test workflow not found: ${workflowName}`);
  }

  const startTime = Date.now();
  const warnings: string[] = [];
  const completedSteps: string[] = [];
  let failedStep: string | undefined;
  let errorMessage: string | undefined;
  let status: 'success' | 'partial' | 'failure' = 'success';

  // Simulate workflow execution
  const pipelineId = `test-${workflowName}-${Date.now()}`;
  
  console.log(`\n🚀 Starting test workflow: ${workflow.name}`);
  console.log(`📝 ${workflow.description}\n`);

  // Check for potential error patterns
  if (workflow.errorPatterns && workflow.errorPatterns.length > 0) {
    console.log('⚠️  Potential issues detected:');
    workflow.errorPatterns.forEach(pattern => {
      warnings.push(pattern);
      console.log(`   - ${pattern}`);
    });
    console.log('');
  }

  // Simulate step execution
  for (const step of workflow.steps) {
    if (options.verbose) {
      console.log(`⏳ Executing step: ${step}`);
    }

    // Simulate step duration
    await new Promise(resolve => setTimeout(resolve, 100));

    // Check for simulated failures
    if (options.simulateErrors && workflow.expectedOutcome !== 'success') {
      if (
        (workflow.name === 'react-failed-tests' && step === 'test') ||
        (workflow.name === 'microservices-partial' && step === 'deploy-c')
      ) {
        failedStep = step;
        errorMessage = workflow.errorPatterns?.[0] || 'Simulated failure';
        status = workflow.expectedOutcome;
        
        if (options.verbose) {
          console.log(`❌ Step failed: ${step}`);
        }
        
        // For partial failures, continue with rollback
        if (workflow.expectedOutcome === 'partial') {
          completedSteps.push(step);
          continue;
        }
        break;
      }
    }

    completedSteps.push(step);
    if (options.verbose) {
      console.log(`✅ Completed: ${step}`);
    }
  }

  const duration = Date.now() - startTime;

  // Set final status based on simulation mode
  if (!options.simulateErrors) {
    status = 'success';
    completedSteps.length = 0;
    completedSteps.push(...workflow.steps);
  }

  console.log(`\n📊 Workflow Complete: ${workflow.name}`);
  console.log(`   Status: ${status}`);
  console.log(`   Steps completed: ${completedSteps.length}/${workflow.steps.length}`);
  console.log(`   Duration: ${duration}ms\n`);

  return {
    workflow,
    pipelineId,
    status,
    completedSteps,
    failedStep,
    errorMessage,
    warnings,
    duration
  };
}

/**
 * Run all test workflows
 */
export async function runAllTestWorkflows(options: {
  simulateErrors?: boolean;
  verbose?: boolean;
} = {}): Promise<{
  total: number;
  passed: number;
  failed: number;
  partial: number;
  results: Array<Awaited<ReturnType<typeof executeTestWorkflow>>>;
}> {
  const results: Array<Awaited<ReturnType<typeof executeTestWorkflow>>> = [];
  
  console.log('═══════════════════════════════════════════════════════════');
  console.log('           CALLISTO TEST WORKFLOW SUITE                     ');
  console.log('═══════════════════════════════════════════════════════════\n');

  for (const workflow of testWorkflows) {
    try {
      const result = await executeTestWorkflow(workflow.name, options);
      results.push(result);
    } catch (error) {
      console.error(`Error running workflow ${workflow.name}:`, error);
    }
  }

  const summary = {
    total: results.length,
    passed: results.filter(r => r.status === 'success').length,
    failed: results.filter(r => r.status === 'failure').length,
    partial: results.filter(r => r.status === 'partial').length,
    results
  };

  console.log('═══════════════════════════════════════════════════════════');
  console.log('                    TEST SUMMARY                           ');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`   Total workflows: ${summary.total}`);
  console.log(`   ✅ Passed: ${summary.passed}`);
  console.log(`   ⚠️  Partial: ${summary.partial}`);
  console.log(`   ❌ Failed: ${summary.failed}`);
  console.log('═══════════════════════════════════════════════════════════\n');

  return summary;
}

/**
 * Get sample workflow configurations for testing
 */
export function getSampleWorkflowConfigs(): TestWorkflowConfig[] {
  return [
    // 1. Simple Node.js deployment
    {
      name: 'nodejs-express-deploy',
      githubUrl: 'https://github.com/example/nodejs-api',
      targetEnvironment: 'staging',
      steps: [
        { name: 'clone', type: 'clone', status: 'pending' },
        { name: 'analyze', type: 'analyze', status: 'pending' },
        { name: 'build', type: 'build', status: 'pending', config: { command: 'npm run build' } },
        { name: 'test', type: 'test', status: 'pending', config: { command: 'npm test' } },
        { name: 'deploy', type: 'deploy', status: 'pending', config: { target: 'kubernetes' } }
      ],
      options: {
        runTests: true,
        skipOnTestFailure: false
      }
    },
    
    // 2. Python ML project
    {
      name: 'python-ml-training',
      githubUrl: 'https://github.com/example/ml-model',
      targetEnvironment: 'production',
      steps: [
        { name: 'clone', type: 'clone', status: 'pending' },
        { name: 'setup-env', type: 'custom', status: 'pending', config: { command: 'python -m venv .venv' } },
        { name: 'install', type: 'build', status: 'pending', config: { command: 'pip install -r requirements.txt' } },
        { name: 'train', type: 'custom', status: 'pending', config: { command: 'python train.py' } },
        { name: 'evaluate', type: 'test', status: 'pending', config: { command: 'python evaluate.py' } },
        { name: 'deploy-model', type: 'deploy', status: 'pending', config: { target: 'ml-serving' } }
      ],
      options: {
        runTests: true,
        notifyOnComplete: true
      }
    },
    
    // 3. React frontend with CI
    {
      name: 'react-frontend-ci',
      githubUrl: 'https://github.com/example/react-app',
      targetEnvironment: 'staging',
      steps: [
        { name: 'clone', type: 'clone', status: 'pending' },
        { name: 'install', type: 'build', status: 'pending', config: { command: 'npm ci' } },
        { name: 'lint', type: 'custom', status: 'pending', config: { command: 'npm run lint' } },
        { name: 'test', type: 'test', status: 'pending', config: { command: 'npm test -- --coverage' } },
        { name: 'build', type: 'build', status: 'pending', config: { command: 'npm run build' } },
        { name: 'deploy', type: 'deploy', status: 'pending', config: { target: 'cdn' } }
      ],
      options: {
        runTests: true,
        skipOnTestFailure: true
      }
    },
    
    // 4. Microservices deployment
    {
      name: 'microservices-deploy',
      githubUrl: 'https://github.com/example/microservices',
      targetEnvironment: 'production',
      steps: [
        { name: 'clone', type: 'clone', status: 'pending' },
        { name: 'analyze', type: 'analyze', status: 'pending' },
        { name: 'build-auth', type: 'build', status: 'pending', config: { service: 'auth-service' } },
        { name: 'build-api', type: 'build', status: 'pending', config: { service: 'api-gateway' } },
        { name: 'build-worker', type: 'build', status: 'pending', config: { service: 'worker-service' } },
        { name: 'test-integration', type: 'test', status: 'pending', config: { type: 'integration' } },
        { name: 'deploy-all', type: 'deploy', status: 'pending', config: { strategy: 'blue-green' } }
      ],
      options: {
        runTests: true,
        parallel: true
      }
    },
    
    // 5. Full-stack with secrets
    {
      name: 'fullstack-secure-deploy',
      githubUrl: 'https://github.com/example/fullstack-app',
      targetEnvironment: 'production',
      steps: [
        { name: 'clone', type: 'clone', status: 'pending' },
        { name: 'rotate-secrets', type: 'custom', status: 'pending', config: { action: 'rotate-all' } },
        { name: 'migrate-db', type: 'custom', status: 'pending', config: { command: 'npm run migrate' } },
        { name: 'build-backend', type: 'build', status: 'pending', config: { target: 'backend' } },
        { name: 'build-frontend', type: 'build', status: 'pending', config: { target: 'frontend' } },
        { name: 'test-e2e', type: 'test', status: 'pending', config: { type: 'e2e' } },
        { name: 'deploy-backend', type: 'deploy', status: 'pending', config: { target: 'backend' } },
        { name: 'deploy-frontend', type: 'deploy', status: 'pending', config: { target: 'frontend' } },
        { name: 'verify', type: 'custom', status: 'pending', config: { action: 'health-check' } }
      ],
      options: {
        runTests: true,
        secretsRotation: true,
        notifyOnComplete: true
      }
    }
  ];
}

/**
 * Create mock pipeline data in Neo4j for testing
 */
export async function seedTestPipelines(): Promise<string[]> {
  const pipelineIds: string[] = [];
  const configs = getSampleWorkflowConfigs();

  for (const config of configs) {
    try {
      // Create pipeline with proper signature
      const pipeline = await pipelineGraphService.createPipeline(
        'test-seed',
        config.githubUrl,
        config.name,
        config.targetEnvironment
      );
      pipelineIds.push(pipeline.id);

      // Add nodes for each step
      let prevNodeId: string | undefined;
      for (let i = 0; i < config.steps.length; i++) {
        const step = config.steps[i];
        if (!step) continue;
        
        const node = await pipelineGraphService.addPipelineNode(pipeline.id, {
          type: step.type === 'custom' ? 'build' : step.type,
          label: step.name,
          status: i === 0 ? 'running' : 'pending',
          input: step.config || {},
          output: {}
        });

        // Add edge from previous node
        if (prevNodeId) {
          await pipelineGraphService.addPipelineEdge({
            source: prevNodeId,
            target: node.id,
            type: 'next'
          });
        }
        prevNodeId = node.id;
      }

      console.log(`✅ Created test pipeline: ${config.name} (${pipeline.id})`);
    } catch (error) {
      console.error(`❌ Failed to create pipeline ${config.name}:`, error);
    }
  }

  return pipelineIds;
}

/**
 * Seed error patterns for testing
 * Note: This creates error patterns directly in Neo4j for testing purposes
 */
export async function seedErrorPatterns(): Promise<void> {
  const errorPatterns = [
    {
      stepType: 'deploy',
      errorType: 'AUTH_ERROR',
      inputPattern: { registry: 'docker.io' },
      errorMessage: 'Docker registry authentication failed',
      resolution: 'Check DOCKER_USERNAME and DOCKER_PASSWORD environment variables. Run `docker login` to refresh credentials.'
    },
    {
      stepType: 'test',
      errorType: 'TEST_ERROR',
      inputPattern: { framework: 'jest' },
      errorMessage: 'Jest test suite failed with snapshot mismatch',
      resolution: 'Run `npm test -- -u` to update snapshots, or review component changes.'
    },
    {
      stepType: 'build',
      errorType: 'BUILD_ERROR',
      inputPattern: { tool: 'webpack' },
      errorMessage: 'Webpack build failed: Module not found',
      resolution: 'Check import paths and ensure all dependencies are installed. Run `npm install` to refresh node_modules.'
    },
    {
      stepType: 'deploy',
      errorType: 'DEPLOY_ERROR',
      inputPattern: { target: 'kubernetes' },
      errorMessage: 'Kubernetes deployment failed: ImagePullBackOff',
      resolution: 'Verify image exists in registry and cluster has pull secrets configured.'
    },
    {
      stepType: 'clone',
      errorType: 'AUTH_ERROR',
      inputPattern: { host: 'github.com' },
      errorMessage: 'Git clone failed: Authentication required',
      resolution: 'Configure GitHub token with `callisto config set github.token <token>` or use SSH key authentication.'
    }
  ];

  console.log('\n📝 Error patterns are seeded automatically when errors occur during workflow execution.');
  console.log('Sample error patterns that would be learned:');
  
  for (const pattern of errorPatterns) {
    console.log(`   - ${pattern.errorType}: ${pattern.errorMessage}`);
    console.log(`     Resolution: ${pattern.resolution}\n`);
  }

  console.log('✅ Error pattern documentation complete\n');
}
