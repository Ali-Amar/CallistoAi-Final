import express, { type Request, type Response, type NextFunction } from 'express';
import { testAgent } from '../agents/orchestrator/test-agent.js';
import { redisService } from '../services/redis.service.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

/**
 * POST /api/tests
 * Trigger a new test execution using the AI agent
 */
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName, testType, environment, commitHash, testSuite, parameters, requestedBy } = req.body;

    // Validate request
    if (!serviceName || !testType || !environment) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['serviceName', 'testType', 'environment'],
      });
    }

    // Validate testType
    const validTestTypes = ['unit', 'integration', 'e2e', 'performance', 'security'];
    if (!validTestTypes.includes(testType)) {
      return res.status(400).json({
        error: 'Invalid testType',
        validTypes: validTestTypes,
      });
    }

    logger.info('Received test request', { serviceName, testType, environment });

    // Execute test agent
    const result = await testAgent.execute(
      serviceName,
      testType,
      environment,
      commitHash,
      testSuite,
      parameters,
      requestedBy || req.ip
    );

    // Check if test was triggered
    if (result.error) {
      return res.status(500).json({
        error: result.error,
        messages: result.messages.map(msg => msg.content),
      });
    }

    if (!result.analysis?.shouldExecute) {
      return res.status(200).json({
        status: 'skipped',
        reason: result.analysis?.reason || 'Tests not required',
        priority: result.analysis?.priority,
        riskLevel: result.analysis?.riskLevel,
        messages: result.messages.map(msg => msg.content),
      });
    }

    // Return success with task ID
    return res.status(201).json({
      status: 'queued',
      taskId: result.taskId,
      serviceName,
      testType,
      environment,
      priority: result.analysis?.priority || 'normal',
      riskLevel: result.analysis?.riskLevel || 'medium',
      estimatedDuration: result.analysis?.estimatedDuration,
      messages: result.messages.map(msg => msg.content),
    });

  } catch (error: any) {
    logger.error('Test trigger failed', { error: error.message });
    next(error);
    return;
  }
});

/**
 * GET /api/tests/:taskId
 * Get test status by task ID
 */
router.get('/:taskId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { taskId } = req.params;
    logger.info('Test status request', { taskId });

    const statusData = await redisService.get(`build:status:${taskId}`);
    
    if (!statusData) {
      return res.status(404).json({
        error: 'Test task not found',
        taskId
      });
    }

    const status = JSON.parse(statusData);
    
    return res.status(200).json({
      taskId: status.taskId,
      status: status.status,
      result: status.result,
      buildNumber: status.buildNumber,
      duration: status.duration,
      timestamp: status.timestamp,
      passed: status.passed || 0,
      failed: status.failed || 0,
      skipped: status.skipped || 0,
      reportUrl: status.reportUrl,
      buildUrl: status.buildUrl,
      fromCache: status.fromCache || false,
      message: status.message
    });

  } catch (error: any) {
    logger.error('Failed to get test status', { error: error.message });
    next(error);
    return;
  }
});

/**
 * POST /api/tests/analyze
 * Analyze test results using AI
 */
router.post('/analyze', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName, testType, passed, failed, skipped, failedTests } = req.body;

    // Validate request
    if (!serviceName || !testType || passed === undefined || failed === undefined) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['serviceName', 'testType', 'passed', 'failed'],
      });
    }

    logger.info('Analyzing test results', { serviceName, testType, passed, failed });

    const analysis = await testAgent.analyzeTestResults(
      serviceName,
      testType,
      passed,
      failed,
      skipped || 0,
      failedTests
    );

    return res.status(200).json({
      serviceName,
      testType,
      analysis,
      summary: {
        total: passed + failed + (skipped || 0),
        passed,
        failed,
        skipped: skipped || 0,
        successRate: ((passed / (passed + failed)) * 100).toFixed(2) + '%',
      },
    });

  } catch (error: any) {
    logger.error('Test analysis failed', { error: error.message });
    next(error);
    return;
  }
});

export default router;
