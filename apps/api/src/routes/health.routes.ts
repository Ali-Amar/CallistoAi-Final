import express, { type Request, type Response } from 'express';
import { kafkaService } from '../services/kafka.service.js';
import { redisService } from '../services/redis.service.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

/**
 * GET /api/health
 * Health check endpoint
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        kafka: kafkaService.isProducerConnected(),
        redis: redisService.connected(),
      },
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    };

    const allHealthy = Object.values(health.services).every(s => s === true);
    const statusCode = allHealthy ? 200 : 503;

    if (!allHealthy) {
      health.status = 'degraded';
    }

    return res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check failed', error);
    return res.status(503).json({
      status: 'unhealthy',
      error: 'Health check failed',
    });
  }
});

/**
 * GET /api/health/ready
 * Readiness probe
 */
router.get('/ready', async (req: Request, res: Response) => {
  try {
    const ready = kafkaService.isProducerConnected() && redisService.connected();

    if (ready) {
      return res.status(200).json({ ready: true });
    } else {
      return res.status(503).json({ ready: false });
    }
  } catch (error) {
    return res.status(503).json({ ready: false });
  }
});

/**
 * GET /api/health/live
 * Liveness probe
 */
router.get('/live', (req: Request, res: Response) => {
  return res.status(200).json({ alive: true });
});

export default router;
