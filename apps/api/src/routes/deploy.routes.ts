import express, { type Request, type Response, type NextFunction } from 'express';
import { deployAgent } from '../agents/orchestrator/deploy-agent.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      serviceName,
      version,
      environment,
      deployTarget,
      platform,
      region,
      replicas,
      parameters,
      requestedBy,
    } = req.body;
    const resolvedDeployTarget = deployTarget || platform;

    if (!serviceName || !version || !environment || !resolvedDeployTarget) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['serviceName', 'version', 'environment', 'deployTarget'],
      });
    }

    const validEnvironments = ['development', 'staging', 'production'];
    if (!validEnvironments.includes(environment)) {
      return res.status(400).json({
        error: 'Invalid environment',
        validEnvironments,
      });
    }

    if (typeof resolvedDeployTarget !== 'string' || resolvedDeployTarget.trim().length === 0) {
      return res.status(400).json({
        error: 'Invalid deployTarget',
      });
    }

    logger.info('Received deployment request', {
      serviceName,
      version,
      environment,
      deployTarget: resolvedDeployTarget,
    });

    const result = await deployAgent.execute(
      serviceName,
      version,
      environment,
      resolvedDeployTarget,
      region,
      replicas,
      parameters,
      requestedBy || req.ip
    );

    if (result.error) {
      return res.status(500).json({
        error: result.error,
        messages: result.messages.map(msg => msg.content),
      });
    }

    if (!result.analysis?.shouldDeploy) {
      return res.status(200).json({
        status: 'skipped',
        reason: result.analysis?.reason || 'Deployment not required',
        priority: result.analysis?.priority,
        riskLevel: result.analysis?.riskLevel,
        messages: result.messages.map(msg => msg.content),
      });
    }

    if (result.analysis?.requiresApproval && environment === 'production') {
      return res.status(200).json({
        status: 'pending_approval',
        taskId: result.taskId,
        serviceName,
        version,
        environment,
        deployTarget: resolvedDeployTarget,
        platform: resolvedDeployTarget,
        riskLevel: result.analysis?.riskLevel,
        rollbackPlan: result.analysis?.rollbackPlan,
        message: 'Production deployment requires approval',
        messages: result.messages.map(msg => msg.content),
      });
    }

    return res.status(201).json({
      status: 'queued',
      taskId: result.taskId,
      serviceName,
      version,
      environment,
      deployTarget: resolvedDeployTarget,
      platform: resolvedDeployTarget,
      priority: result.analysis?.priority || 'normal',
      riskLevel: result.analysis?.riskLevel || 'medium',
      estimatedDuration: result.analysis?.estimatedDuration,
      rollbackPlan: result.analysis?.rollbackPlan,
      messages: result.messages.map(msg => msg.content),
    });

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Deployment trigger failed', { error: errorMessage });
    next(error);
    return;
  }
});

router.get('/:taskId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;

    logger.info('Deployment status request', { taskId });

    return res.status(200).json({
      taskId,
      status: 'deploying',
      message: 'Deployment status tracking will be implemented with Kafka event consumption',
      timestamp: Date.now(),
    });

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to get deployment status', { error: errorMessage });
    next(error);
    return;
  }
});

router.post('/:taskId/approve', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const { approvedBy } = req.body;

    logger.info('Deployment approval request', { taskId, approvedBy });

    return res.status(200).json({
      taskId,
      status: 'approved',
      message: 'Deployment approved and queued for execution',
      approvedBy,
      timestamp: Date.now(),
    });

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to approve deployment', { error: errorMessage });
    next(error);
    return;
  }
});

router.post('/:taskId/reject', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const { rejectedBy, reason } = req.body;

    logger.info('Deployment rejection request', { taskId, rejectedBy, reason });

    return res.status(200).json({
      taskId,
      status: 'rejected',
      message: 'Deployment has been rejected',
      rejectedBy,
      reason,
      timestamp: Date.now(),
    });

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to reject deployment', { error: errorMessage });
    next(error);
    return;
  }
});

router.post('/:taskId/rollback', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    const { targetVersion, requestedBy } = req.body;

    logger.info('Deployment rollback request', { taskId, targetVersion, requestedBy });

    return res.status(200).json({
      taskId,
      status: 'rolling_back',
      message: 'Rollback initiated',
      targetVersion,
      requestedBy,
      timestamp: Date.now(),
    });

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Failed to initiate rollback', { error: errorMessage });
    next(error);
    return;
  }
});

export default router;
