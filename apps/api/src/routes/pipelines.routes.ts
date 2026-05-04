import type { Request, Response, NextFunction } from 'express';
import express from 'express';
import { logger } from '../utils/logger.js';
import { graphRAGService } from '../services/graphrag.service.js';
import { neo4jService } from '../services/neo4j.service.js';

const router = express.Router();

/**
 * GET /api/pipelines
 * Get all pipelines with their build history
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.floor(parseInt(req.query.limit as string) || 50);
    const service = req.query.service as string;

    const session = (neo4jService as any).getSession();
    
    let query = `
      MATCH (b:Build)-[:BUILT_FROM]->(s:Service)
      OPTIONAL MATCH (b)-[:DEPLOYED_TO]->(e:Environment)
      WHERE 1=1
    `;

    const params: Record<string, any> = {};

    if (service) {
      query += ` AND s.name = $serviceName`;
      params.serviceName = service;
    }

    query += `
      RETURN {
        taskId: b.taskId,
        serviceName: b.serviceName,
        commitHash: b.commitHash,
        environment: b.environment,
        status: b.status,
        duration: b.duration,
        buildUrl: b.buildUrl,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
        service: s.name,
        deployedTo: e.name
      } as pipeline
      ORDER BY b.createdAt DESC
      LIMIT toInteger($limit)
    `;

    params.limit = limit;

    const result = await session.run(query, params);
    const pipelines = result.records.map((record: any) => record.get('pipeline'));
    
    await session.close();

    res.json({
      pipelines,
      total: pipelines.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to fetch pipelines', error);
    next(error);
  }
});

/**
 * GET /api/pipelines/:taskId
 * Get detailed pipeline information by task ID
 */
router.get('/:taskId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { taskId } = req.params;

    const session = (neo4jService as any).getSession();
    
    const query = `
      MATCH (b:Build {taskId: $taskId})
      OPTIONAL MATCH (b)-[:BUILT_FROM]->(s:Service)
      OPTIONAL MATCH (b)-[:DEPLOYED_TO]->(e:Environment)
      OPTIONAL MATCH (b)-[:HAS_ERROR]->(err:Error)
      RETURN {
        taskId: b.taskId,
        serviceName: b.serviceName,
        commitHash: b.commitHash,
        environment: b.environment,
        status: b.status,
        duration: b.duration,
        buildUrl: b.buildUrl,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
        service: s.name,
        deployedTo: e.name,
        errors: COLLECT(err.message)
      } as pipeline
    `;

    const result = await session.run(query, { taskId });
    
    await session.close();

    if (result.records.length === 0) {
      res.status(404).json({
        error: 'Pipeline not found',
        taskId,
      });
      return;
    }

    const pipeline = result.records[0].get('pipeline');

    res.json({
      pipeline,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to fetch pipeline details', error);
    next(error);
  }
});

/**
 * GET /api/pipelines/by-service/:serviceName
 * Get all pipelines for a specific service
 */
router.get('/by-service/:serviceName', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName } = req.params;
    const limit = Math.floor(parseInt(req.query.limit as string) || 20);

    const session = (neo4jService as any).getSession();
    
    const query = `
      MATCH (b:Build {serviceName: $serviceName})
      OPTIONAL MATCH (b)-[:DEPLOYED_TO]->(e:Environment)
      RETURN {
        taskId: b.taskId,
        serviceName: b.serviceName,
        commitHash: b.commitHash,
        environment: b.environment,
        status: b.status,
        duration: b.duration,
        buildUrl: b.buildUrl,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
        deployedTo: e.name
      } as pipeline
      ORDER BY b.createdAt DESC
      LIMIT toInteger($limit)
    `;

    const result = await session.run(query, { serviceName, limit });
    const pipelines = result.records.map((record: any) => record.get('pipeline'));
    
    await session.close();

    res.json({
      serviceName,
      pipelines,
      total: pipelines.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to fetch service pipelines', error);
    next(error);
  }
});

/**
 * GET /api/pipelines/stats/summary
 * Get pipeline statistics and summary
 */
router.get('/stats/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const session = (neo4jService as any).getSession();
    
    const statsQuery = `
      MATCH (b:Build)
      OPTIONAL MATCH (s:Service)<-[:BUILT_FROM]-(b)
      OPTIONAL MATCH (e:Environment)<-[:DEPLOYED_TO]-(b)
      WITH b, s, e
      RETURN {
        totalBuilds: COUNT(DISTINCT b),
        successfulBuilds: COUNT(DISTINCT CASE WHEN b.status = 'SUCCESS' THEN b END),
        failedBuilds: COUNT(DISTINCT CASE WHEN b.status = 'FAILED' THEN b END),
        totalServices: COUNT(DISTINCT s),
        totalEnvironments: COUNT(DISTINCT e),
        avgDuration: AVG(b.duration),
        lastBuildTime: MAX(b.createdAt),
        successRate: CASE 
          WHEN COUNT(DISTINCT b) = 0 THEN 0
          ELSE ROUND(COUNT(DISTINCT CASE WHEN b.status = 'SUCCESS' THEN b END) * 100 / COUNT(DISTINCT b))
        END
      } as stats
    `;

    const result = await session.run(statsQuery);
    const stats = result.records[0]?.get('stats') || {};
    
    await session.close();

    res.json({
      stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to fetch pipeline statistics', error);
    next(error);
  }
});

export default router;
