import type { Request, Response, NextFunction } from 'express';
import express from 'express';
import { buildAgent } from '../agents/orchestrator/build-agent.js';
import { logger } from '../utils/logger.js';
import { validateRequest, validateTaskId } from '../middleware/validation.middleware.js';
import { z } from 'zod';

const router = express.Router();

/**
 * POST /api/builds
 * Trigger a new build using the AI agent
 */
router.post(
  '/',
  validateRequest({
    body: z.object({
      serviceName: z
        .string()
        .min(1, 'Service name is required')
        .max(100, 'Service name too long'),
      commitHash: z
        .string()
        .min(7, 'Commit hash must be at least 7 characters')
        .optional(),
      environment: z
        .enum(['development', 'staging', 'production'])
        .default('development'),
      parameters: z
        .record(z.string())
        .optional(),
      requestedBy: z.string().optional()
    })
  }),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { serviceName, commitHash, environment, parameters, requestedBy } = (req as any).validatedBody;

      logger.info('Received build request', { serviceName, commitHash, environment });

      // Execute build agent
      const result = await buildAgent.execute({
        serviceName,
        commitHash,
        environment,
        parameters,
        requestedBy: requestedBy || req.ip,
      });

      // Check if build was triggered
      if (result.error) {
        res.status(500).json({
          error: result.error,
          messages: result.messages.map(msg => msg.content),
        });
        return;
      }

      if (!result.analysis?.shouldBuild) {
        res.status(200).json({
          status: 'skipped',
          reason: result.analysis?.reason || 'Build not required',
          cacheHit: result.analysis?.cacheHit,
          messages: result.messages.map(msg => msg.content),
        });
        return;
      }

      // Build triggered successfully
      res.status(201).json({
        status: 'queued',
        taskId: result.taskId,
        buildTask: result.buildTask,
        analysis: result.analysis,
        messages: result.messages.map(msg => msg.content),
      });
    } catch (error: any) {
      logger.error('Build API error', error);
      next(error);
    }
  }
);

/**
 * GET /api/builds/status/:taskId
 * Get build status by task ID
 */
router.get(
  '/status/:taskId',
  validateTaskId,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { taskId } = (req as any).validatedParams;
      
      // Import redis service
      const { redisService } = await import('../services/redis.service.js');
      
      // Try to get build status from Redis
      const statusJson = await redisService.get(`build:status:${taskId}`);
      
      if (!statusJson) {
        res.status(404).json({
          error: 'Build status not found',
          taskId,
          message: 'Build may still be queued or taskId is invalid',
        });
        return;
      }
      
      const status = JSON.parse(statusJson);
      res.status(200).json(status);
    } catch (error) {
      logger.error('Status API error', error);
      next(error);
    }
  }
);

/**
 * POST /api/builds/batch
 * Trigger multiple builds at once
 */
router.post(
  '/batch',
  validateRequest({
    body: z.object({
      builds: z.array(z.object({
        serviceName: z.string().min(1).max(100),
        commitHash: z.string().min(7).optional(),
        environment: z.enum(['development', 'staging', 'production']).optional(),
        parameters: z.record(z.string()).optional(),
        requestedBy: z.string().optional()
      })).min(1, 'At least one build is required')
    })
  }),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { builds } = (req as any).validatedBody;

      logger.info(`Processing batch build request: ${builds.length} builds`);

      const results = await Promise.allSettled(
        builds.map((build: any) => buildAgent.execute({
          serviceName: build.serviceName,
          commitHash: build.commitHash,
          environment: build.environment || 'development',
          parameters: build.parameters,
          requestedBy: build.requestedBy || req.ip,
        }))
      );

      const successful = results.filter(r => r.status === 'fulfilled');
      const failed = results.filter(r => r.status === 'rejected');

      res.status(200).json({
        total: builds.length,
        successful: successful.length,
        failed: failed.length,
        results: results.map((result, index) => ({
          index,
          status: result.status,
          data: result.status === 'fulfilled' ? {
            taskId: (result as PromiseFulfilledResult<any>).value.taskId,
            analysis: (result as PromiseFulfilledResult<any>).value.analysis,
          } : {
            error: (result as PromiseRejectedResult).reason.message,
          },
        })),
      });
    } catch (error) {
      logger.error('Batch build API error', error);
      next(error);
    }
  }
);

export default router;
