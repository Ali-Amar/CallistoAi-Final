/**
 * Workflow Routes
 * API endpoints for agentic workflow operations
 */

import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { workflowOrchestrator } from '../services/workflow-orchestrator.service.js';
import { pipelineGraphService } from '../services/pipeline-graph.service.js';
import { logger } from '../utils/logger.js';
import { optionalAuth } from '../middleware/auth.middleware.js';

const router = express.Router();

// Validation schemas
const executeWorkflowSchema = z.object({
  githubUrl: z.string().min(1, 'GitHub URL is required'),
  branch: z.string().optional(),
  environment: z.enum(['development', 'staging', 'production']).optional(),
  skipTests: z.boolean().optional(),
  deployTarget: z.string().optional(),
  namespace: z.string().optional(),
  replicaCount: z.number().int().min(1).max(20).optional(),
  servicePort: z.number().int().min(1).max(65535).optional(),
  imageTag: z.string().optional(),
  applyKubernetesManifests: z.boolean().optional(),
  waitForRollout: z.boolean().optional(),
  autoCreateNamespace: z.boolean().optional(),
  integrationIds: z.array(z.string()).optional(),
  documentationUrls: z.array(z.string().url()).optional(),
  cloudProjectId: z.string().optional(),
  cloudRegion: z.string().optional(),
  customDomain: z.string().optional(),
  provisioningFormat: z.enum(['terraform', 'pulumi', 'cloudformation', 'bicep', 'yaml']).optional(),
  credentials: z.object({
    github: z.string().optional(),
    docker: z.string().optional(),
    kubernetes: z.string().optional(),
    gcp: z.string().optional(),
  }).optional(),
});

const preflightSchema = z.object({
  githubUrl: z.string().min(1),
  environment: z.enum(['development', 'staging', 'production']).optional(),
});

/**
 * POST /api/workflow/execute
 * Execute a full deployment workflow from GitHub URL
 */
router.post(
  '/execute',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = executeWorkflowSchema.parse(req.body);
      const userId = (req as any).user?.id || (req as any).user?.userId || 'anonymous';

      logger.info('Executing workflow', { userId, githubUrl: validated.githubUrl });

      // Set up SSE for real-time updates
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      // Send initial event
      res.write(`data: ${JSON.stringify({ type: 'workflow:starting', message: 'Starting workflow...' })}\n\n`);

      // Set up event listeners for real-time updates
      const onWorkflowStarted = (data: any) => {
        res.write(`data: ${JSON.stringify({ type: 'workflow:started', ...data })}\n\n`);
      };

      const onStepStarted = (data: any) => {
        res.write(`data: ${JSON.stringify({ type: 'step:started', ...data })}\n\n`);
      };

      const onStepCompleted = (data: any) => {
        res.write(`data: ${JSON.stringify({ type: 'step:completed', ...data })}\n\n`);
      };

      const onStepFailed = (data: any) => {
        res.write(`data: ${JSON.stringify({ type: 'step:failed', ...data })}\n\n`);
      };

      const onWarning = (data: any) => {
        res.write(`data: ${JSON.stringify({ type: 'warning', ...data })}\n\n`);
      };

      const onWorkflowFailed = (data: any) => {
        res.write(`data: ${JSON.stringify({ type: 'workflow:failed', ...data })}\n\n`);
      };

      workflowOrchestrator.on('workflow:started', onWorkflowStarted);
      workflowOrchestrator.on('step:started', onStepStarted);
      workflowOrchestrator.on('step:completed', onStepCompleted);
      workflowOrchestrator.on('step:failed', onStepFailed);
      workflowOrchestrator.on('warning:potential_error', onWarning);
      workflowOrchestrator.on('workflow:failed', onWorkflowFailed);

      try {
        const result = await workflowOrchestrator.executeDeploymentWorkflow(userId, validated);

        // Send final result
        res.write(`data: ${JSON.stringify({ type: 'workflow:completed', result })}\n\n`);
        res.end();

      } finally {
        // Clean up listeners
        workflowOrchestrator.off('workflow:started', onWorkflowStarted);
        workflowOrchestrator.off('step:started', onStepStarted);
        workflowOrchestrator.off('step:completed', onStepCompleted);
        workflowOrchestrator.off('step:failed', onStepFailed);
        workflowOrchestrator.off('warning:potential_error', onWarning);
        workflowOrchestrator.off('workflow:failed', onWorkflowFailed);
      }

    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: 'Validation error', details: error.errors });
        return;
      }
      logger.error('Workflow execution failed:', error);
      next(error);
    }
  }
);

/**
 * POST /api/workflow/execute-sync
 * Execute workflow synchronously (returns JSON response)
 */
router.post(
  '/execute-sync',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = executeWorkflowSchema.parse(req.body);
      const userId = (req as any).user?.id || (req as any).user?.userId || 'anonymous';

      logger.info('Executing workflow (sync)', { userId, githubUrl: validated.githubUrl });

      const result = await workflowOrchestrator.executeDeploymentWorkflow(userId, validated);

      res.json({
        success: result.success,
        workflowId: result.workflowId,
        pipelineId: result.pipelineId,
        steps: result.steps,
        summary: result.summary,
        projectInfo: result.projectInfo,
        architecture: result.architecture,
        build: result.build,
        test: result.test,
        deployment: result.deployment,
        error: result.error,
      });

    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: 'Validation error', details: error.errors });
        return;
      }
      logger.error('Workflow execution failed:', error);
      next(error);
    }
  }
);

/**
 * POST /api/workflow/preflight
 * Check for potential errors before executing workflow
 */
router.post(
  '/preflight',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = preflightSchema.parse(req.body);

      const result = await workflowOrchestrator.preflightCheck({
        githubUrl: validated.githubUrl,
        environment: validated.environment,
      });

      res.json({
        canProceed: result.canProceed,
        warnings: result.warnings,
        warningCount: result.warnings.length,
      });

    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: 'Validation error', details: error.errors });
        return;
      }
      logger.error('Preflight check failed:', error);
      next(error);
    }
  }
);

/**
 * GET /api/workflow/status/:workflowId
 * Get workflow status by workflow execution ID
 */
router.get(
  '/status/:workflowId',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const workflowId = req.params.workflowId as string;
      const workflow = workflowOrchestrator.getWorkflowStatus(workflowId);

      if (!workflow) {
        res.status(404).json({ error: 'Workflow not found' });
        return;
      }

      res.json({
        workflowId: workflow.workflowId,
        pipelineId: workflow.pipelineId,
        success: workflow.success,
        summary: workflow.summary,
        steps: workflow.steps,
        error: workflow.error,
        projectInfo: workflow.projectInfo,
      });
    } catch (error) {
      logger.error('Failed to get workflow status:', error);
      next(error);
    }
  }
);

/**
 * GET /api/workflow/pipeline/:pipelineId
 * Get pipeline details with all nodes and edges
 */
router.get(
  '/pipeline/:pipelineId',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pipelineId = req.params.pipelineId as string;

      const pipeline = await workflowOrchestrator.getPipeline(pipelineId);

      if (!pipeline) {
        res.status(404).json({ error: 'Pipeline not found' });
        return;
      }

      res.json(pipeline);

    } catch (error) {
      logger.error('Failed to get pipeline:', error);
      next(error);
    }
  }
);

/**
 * GET /api/workflow/pipelines
 * Get user's pipelines
 */
router.get(
  '/pipelines',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.id || (req as any).user?.userId || 'anonymous';
      const limit = parseInt(req.query.limit as string) || 20;

      await pipelineGraphService.initialize();
      const pipelines = await pipelineGraphService.getUserPipelines(userId, limit);

      res.json({
        pipelines,
        count: pipelines.length,
      });

    } catch (error) {
      logger.error('Failed to get pipelines:', error);
      next(error);
    }
  }
);

/**
 * GET /api/workflow/errors
 * Get common error patterns
 */
router.get(
  '/errors',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;

      await pipelineGraphService.initialize();
      const patterns = await pipelineGraphService.getCommonErrorPatterns(limit);

      res.json({
        patterns,
        count: patterns.length,
      });

    } catch (error) {
      logger.error('Failed to get error patterns:', error);
      next(error);
    }
  }
);

/**
 * POST /api/workflow/errors/:patternId/resolution
 * Add resolution to an error pattern
 */
router.post(
  '/errors/:patternId/resolution',
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const patternId = req.params.patternId as string;
      const { resolution, suggestedFix } = req.body;

      if (!resolution) {
        res.status(400).json({ error: 'Resolution is required' });
        return;
      }

      await pipelineGraphService.initialize();
      await pipelineGraphService.addErrorResolution(patternId, resolution, suggestedFix);

      res.json({
        success: true,
        message: 'Resolution added successfully',
      });

    } catch (error) {
      logger.error('Failed to add error resolution:', error);
      next(error);
    }
  }
);

export default router;
