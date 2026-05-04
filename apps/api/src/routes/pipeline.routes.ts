/**
 * Integrated Pipeline Routes
 * Orchestrates Build → Test → Deploy workflow for downloaded projects
 */

import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { logger } from '../utils/logger.js';
import { authenticateToken } from '../middleware/auth.middleware.js';
import { buildAgent } from '../agents/orchestrator/build-agent.js';
import { testAgent } from '../agents/orchestrator/test-agent.js';
import { deployAgent } from '../agents/orchestrator/deploy-agent.js';
import { neo4jService } from '../services/neo4j.service.js';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import * as fs from 'fs';

const router = express.Router();

// Validation schema
const pipelineExecutionSchema = z.object({
  projectId: z.string().min(1),
  buildConfig: z.object({
    serviceName: z.string().min(1),
    environment: z.enum(['development', 'staging', 'production']).default('development'),
    credentials: z.object({
      jenkinsUrl: z.string().url().optional(),
      jenkinsUser: z.string().optional(),
      jenkinsToken: z.string().optional(),
    }).optional(),
  }),
  testConfig: z.object({
    testType: z.enum(['unit', 'integration', 'e2e', 'performance', 'security']).default('unit'),
    testFolder: z.string().optional(),
    testSuite: z.string().optional(),
  }).optional(),
  deployConfig: z.object({
    deployTarget: z.string().optional(),
    platform: z.string().optional(),
    region: z.string().optional(),
    replicas: z.number().min(1).max(10).default(1),
    ddnsEnabled: z.boolean().default(true),
    secureMode: z.boolean().default(true), // Only expose health endpoint
  }).optional(),
});

interface PipelineStage {
  stage: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  startTime?: Date;
  endTime?: Date;
  result?: any;
  error?: string;
}

interface PipelineExecution {
  pipelineId: string;
  projectId: string;
  projectPath: string;
  status: 'initializing' | 'running' | 'completed' | 'failed';
  stages: {
    build: PipelineStage;
    test: PipelineStage;
    deploy: PipelineStage;
  };
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
  metadata: {
    buildTaskId?: string;
    testTaskId?: string;
    deployTaskId?: string;
    deploymentUrl?: string;
  };
}

// In-memory storage for pipeline executions (consider moving to Redis)
const pipelineExecutions = new Map<string, PipelineExecution>();

/**
 * Store pipeline workflow in Neo4j
 */
async function storeWorkflowInNeo4j(pipeline: PipelineExecution): Promise<void> {
  try {
    await neo4jService.executeQuery(
      `
      CREATE (p:Pipeline {
        id: $pipelineId,
        projectId: $projectId,
        projectPath: $projectPath,
        status: $status,
        createdAt: datetime($createdAt),
        updatedAt: datetime($updatedAt)
      })
      
      CREATE (b:Stage:BuildStage {
        name: 'Build',
        status: $buildStatus,
        startTime: $buildStartTime,
        endTime: $buildEndTime
      })
      
      CREATE (t:Stage:TestStage {
        name: 'Test',
        status: $testStatus,
        startTime: $testStartTime,
        endTime: $testEndTime
      })
      
      CREATE (d:Stage:DeployStage {
        name: 'Deploy',
        status: $deployStatus,
        startTime: $deployStartTime,
        endTime: $deployEndTime
      })
      
      CREATE (p)-[:HAS_STAGE {order: 1}]->(b)
      CREATE (b)-[:NEXT_STAGE]->(t)
      CREATE (p)-[:HAS_STAGE {order: 2}]->(t)
      CREATE (t)-[:NEXT_STAGE]->(d)
      CREATE (p)-[:HAS_STAGE {order: 3}]->(d)
      
      RETURN p
      `,
      {
        pipelineId: pipeline.pipelineId,
        projectId: pipeline.projectId,
        projectPath: pipeline.projectPath,
        status: pipeline.status,
        createdAt: pipeline.createdAt.toISOString(),
        updatedAt: pipeline.updatedAt.toISOString(),
        buildStatus: pipeline.stages.build.status,
        buildStartTime: pipeline.stages.build.startTime?.toISOString(),
        buildEndTime: pipeline.stages.build.endTime?.toISOString(),
        testStatus: pipeline.stages.test.status,
        testStartTime: pipeline.stages.test.startTime?.toISOString(),
        testEndTime: pipeline.stages.test.endTime?.toISOString(),
        deployStatus: pipeline.stages.deploy.status,
        deployStartTime: pipeline.stages.deploy.startTime?.toISOString(),
        deployEndTime: pipeline.stages.deploy.endTime?.toISOString(),
      }
    );

    logger.info('Pipeline workflow stored in Neo4j', { pipelineId: pipeline.pipelineId });
  } catch (error) {
    logger.error('Failed to store workflow in Neo4j:', error);
  }
}

/**
 * Update pipeline workflow in Neo4j
 */
async function updateWorkflowInNeo4j(pipeline: PipelineExecution): Promise<void> {
  try {
    await neo4jService.executeQuery(
      `
      MATCH (p:Pipeline {id: $pipelineId})
      SET p.status = $status,
          p.updatedAt = datetime($updatedAt)
      
      WITH p
      MATCH (p)-[:HAS_STAGE]->(b:BuildStage)
      SET b.status = $buildStatus,
          b.endTime = $buildEndTime
      
      WITH p
      MATCH (p)-[:HAS_STAGE]->(t:TestStage)
      SET t.status = $testStatus,
          t.startTime = $testStartTime,
          t.endTime = $testEndTime
      
      WITH p
      MATCH (p)-[:HAS_STAGE]->(d:DeployStage)
      SET d.status = $deployStatus,
          d.startTime = $deployStartTime,
          d.endTime = $deployEndTime
      
      RETURN p
      `,
      {
        pipelineId: pipeline.pipelineId,
        status: pipeline.status,
        updatedAt: pipeline.updatedAt.toISOString(),
        buildStatus: pipeline.stages.build.status,
        buildEndTime: pipeline.stages.build.endTime?.toISOString(),
        testStatus: pipeline.stages.test.status,
        testStartTime: pipeline.stages.test.startTime?.toISOString(),
        testEndTime: pipeline.stages.test.endTime?.toISOString(),
        deployStatus: pipeline.stages.deploy.status,
        deployStartTime: pipeline.stages.deploy.startTime?.toISOString(),
        deployEndTime: pipeline.stages.deploy.endTime?.toISOString(),
      }
    );
  } catch (error) {
    logger.error('Failed to update workflow in Neo4j:', error);
  }
}

/**
 * POST /api/pipeline/execute
 * Execute integrated Build → Test → Deploy pipeline
 */
router.post(
  '/execute',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const validation = pipelineExecutionSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          error: 'Invalid request',
          details: validation.error.errors,
        });
        return;
      }

      const { projectId, buildConfig, testConfig, deployConfig } = validation.data;

      // Verify project exists
      const projectPath = path.join(
        process.env.CLONE_BASE_PATH || '/tmp/callisto-repos',
        userId,
        projectId
      );

      if (!fs.existsSync(projectPath)) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }

      // Initialize pipeline execution
      const pipelineId = uuidv4();
      const pipeline: PipelineExecution = {
        pipelineId,
        projectId,
        projectPath,
        status: 'initializing',
        stages: {
          build: { stage: 'build', status: 'pending' },
          test: { stage: 'test', status: 'pending' },
          deploy: { stage: 'deploy', status: 'pending' },
        },
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: {},
      };

      pipelineExecutions.set(pipelineId, pipeline);

      // Store initial workflow in Neo4j
      await storeWorkflowInNeo4j(pipeline);

      logger.info('Starting integrated pipeline execution', {
        pipelineId,
        projectId,
        userId,
      });

      // Return immediately with pipeline ID
      res.status(202).json({
        pipelineId,
        status: 'initializing',
        message: 'Pipeline execution started',
        stages: pipeline.stages,
      });

      // Execute pipeline stages asynchronously
      executePipelineAsync(pipelineId, {
        projectId,
        projectPath,
        buildConfig,
        testConfig,
        deployConfig,
      }).catch((error) => {
        logger.error('Pipeline execution failed', { pipelineId, error });
      });
    } catch (error: any) {
      logger.error('Failed to start pipeline:', error);
      res.status(500).json({
        error: 'Failed to start pipeline',
        message: error.message,
      });
    }
  }
);

/**
 * Execute pipeline stages asynchronously
 */
async function executePipelineAsync(
  pipelineId: string,
  config: {
    projectId: string;
    projectPath: string;
    buildConfig: any;
    testConfig?: any;
    deployConfig?: any;
  }
): Promise<void> {
  const pipeline = pipelineExecutions.get(pipelineId);
  if (!pipeline) return;

  try {
    pipeline.status = 'running';
    pipeline.updatedAt = new Date();

    //STAGE 1: Build
    logger.info('Executing build stage', { pipelineId });
    pipeline.stages.build.status = 'running';
    pipeline.stages.build.startTime = new Date();
    await updateWorkflowInNeo4j(pipeline);

    const buildResult = await buildAgent.execute({
      serviceName: config.buildConfig.serviceName,
      commitHash: 'HEAD',
      environment: config.buildConfig.environment,
      parameters: config.buildConfig.credentials,
      requestedBy: `pipeline-${pipelineId}`,
    });

    if (buildResult.error) {
      throw new Error(`Build failed: ${buildResult.error}`);
    }

    pipeline.stages.build.status = 'completed';
    pipeline.stages.build.endTime = new Date();
    pipeline.stages.build.result = buildResult;
    pipeline.metadata.buildTaskId = buildResult.taskId;
    await updateWorkflowInNeo4j(pipeline);

    // STAGE 2: Test (if configured)
    if (config.testConfig) {
      logger.info('Executing test stage', { pipelineId });
      pipeline.stages.test.status = 'running';
      pipeline.stages.test.startTime = new Date();
      await updateWorkflowInNeo4j(pipeline);

      const testResult = await testAgent.execute(
        config.buildConfig.serviceName,
        config.testConfig.testType,
        config.buildConfig.environment,
        config.testConfig.testSuite,
        undefined,
        config.testConfig.testFolder,
        `pipeline-${pipelineId}`
      );

      if (testResult.error) {
        throw new Error(`Test failed: ${testResult.error}`);
      }

      pipeline.stages.test.status = 'completed';
      pipeline.stages.test.endTime = new Date();
      pipeline.stages.test.result = testResult;
      pipeline.metadata.testTaskId = testResult.taskId;
      await updateWorkflowInNeo4j(pipeline);
    } else {
      pipeline.stages.test.status = 'skipped';
    }

    // STAGE 3: Deploy (if configured)
    if (config.deployConfig) {
      logger.info('Executing deploy stage', { pipelineId });
      pipeline.stages.deploy.status = 'running';
      pipeline.stages.deploy.startTime = new Date();
      await updateWorkflowInNeo4j(pipeline);

      const deployResult = await deployAgent.execute(
        config.buildConfig.serviceName,
        buildResult.taskId || 'latest',
        config.buildConfig.environment,
        config.deployConfig.deployTarget || config.deployConfig.platform || 'docker',
        config.deployConfig.region,
        config.deployConfig.replicas,
        {
          ddnsEnabled: String(config.deployConfig.ddnsEnabled),
          secureMode: String(config.deployConfig.secureMode),
        },
        `pipeline-${pipelineId}`
      );

      if (deployResult.error) {
        throw new Error(`Deploy failed: ${deployResult.error}`);
      }

      pipeline.stages.deploy.status = 'completed';
      pipeline.stages.deploy.endTime = new Date();
      pipeline.stages.deploy.result = deployResult;
      pipeline.metadata.deployTaskId = deployResult.taskId;

      // Generate DDNS URL
      if (config.deployConfig.ddnsEnabled) {
        pipeline.metadata.deploymentUrl = `https://${config.buildConfig.serviceName}.callisto.app`;
      }

      await updateWorkflowInNeo4j(pipeline);
    } else {
      pipeline.stages.deploy.status = 'skipped';
    }

    // Pipeline completed successfully
    pipeline.status = 'completed';
    pipeline.completedAt = new Date();
    pipeline.updatedAt = new Date();
    await updateWorkflowInNeo4j(pipeline);

    logger.info('Pipeline execution completed successfully', { pipelineId });
  } catch (error: any) {
    logger.error('Pipeline execution failed', { pipelineId, error });

    // Mark current and subsequent stages as failed
    if (pipeline.stages.build.status === 'running') {
      pipeline.stages.build.status = 'failed';
      pipeline.stages.build.endTime = new Date();
      pipeline.stages.build.error = error.message;
    }
    if (pipeline.stages.test.status === 'running') {
      pipeline.stages.test.status = 'failed';
      pipeline.stages.test.endTime = new Date();
      pipeline.stages.test.error = error.message;
    }
    if (pipeline.stages.deploy.status === 'running') {
      pipeline.stages.deploy.status = 'failed';
      pipeline.stages.deploy.endTime = new Date();
      pipeline.stages.deploy.error = error.message;
    }

    pipeline.status = 'failed';
    pipeline.updatedAt = new Date();
    await updateWorkflowInNeo4j(pipeline);
  }
}

/**
 * GET /api/pipeline/:pipelineId/status
 * Get pipeline execution status
 */
router.get(
  '/:pipelineId/status',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const { pipelineId } = req.params;
      if (!pipelineId) {
        res.status(400).json({ error: 'Pipeline ID is required' });
        return;
      }
      const pipeline = pipelineExecutions.get(pipelineId);

      if (!pipeline) {
        res.status(404).json({ error: 'Pipeline not found' });
        return;
      }

      res.json({
        pipelineId: pipeline.pipelineId,
        projectId: pipeline.projectId,
        status: pipeline.status,
        stages: pipeline.stages,
        metadata: pipeline.metadata,
        createdAt: pipeline.createdAt,
        updatedAt: pipeline.updatedAt,
        completedAt: pipeline.completedAt,
      });
    } catch (error: any) {
      logger.error('Failed to get pipeline status:', error);
      res.status(500).json({
        error: 'Failed to get pipeline status',
        message: error.message,
      });
    }
  }
);

/**
 * GET /api/pipeline/list
 * List all pipeline executions
 */
router.get(
  '/list',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const pipelines = Array.from(pipelineExecutions.values()).map((p) => ({
        pipelineId: p.pipelineId,
        projectId: p.projectId,
        status: p.status,
        stages: p.stages,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        completedAt: p.completedAt,
      }));

      res.json({ pipelines });
    } catch (error: any) {
      logger.error('Failed to list pipelines:', error);
      res.status(500).json({
        error: 'Failed to list pipelines',
        message: error.message,
      });
    }
  }
);

export default router;
