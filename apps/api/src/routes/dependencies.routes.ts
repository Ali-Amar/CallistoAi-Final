import express, { type Request, type Response, type NextFunction } from 'express';
import { neo4jService } from '../services/neo4j.service.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

/**
 * GET /api/dependencies/services
 * Get all services (must be before /:serviceName route)
 */
router.get('/services', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info('Fetching all services');
    
    const result = await neo4jService.getAllServicesWithDependencies();
    
    res.json({
      services: result.services || [],
    });
    return;
  } catch (error: any) {
    logger.error('Failed to fetch services', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies/services/:serviceName
 * Get service details
 */
router.get('/services/:serviceName', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName } = req.params;
    
    logger.info('Fetching service details', { serviceName });
    
    const details = await neo4jService.getServiceDetails(serviceName || "");
    
    if (!details) {
      res.status(404).json({
        success: false,
        error: `Service '${serviceName}' not found`,
      });
      return;
    }
    
    res.json(details);
    return;
  } catch (error: any) {
    logger.error('Failed to fetch service details', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies/services/:serviceName/instructions/:task
 * Get instructions for a specific service and task
 */
router.get('/services/:serviceName/instructions/:task', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName, task } = req.params;
    
    logger.info('Fetching instructions for service task', { serviceName, task });
    
    const instructions = await neo4jService.getInstructionsForService(
      serviceName || "",
      task as any
    );
    
    res.json({
      service: serviceName,
      task,
      instructions,
    });
    return;
  } catch (error: any) {
    logger.error('Failed to fetch instructions', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies/circular
 * Find circular dependencies (must be before /:serviceName route)
 */
router.get('/circular', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info('Searching for circular dependencies');
    
    const cycles = await neo4jService.findCircularDependencies();
    
    res.json({
      circularDependencies: cycles,
      message: cycles.length === 0 ? 'No circular dependencies found' : `Found ${cycles.length} circular dependencies`,
    });
  } catch (error: any) {
    logger.error('Failed to find circular dependencies', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies
 * Get all services with their dependencies
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info('Fetching all services with dependencies');
    
    const result = await neo4jService.getAllServicesWithDependencies();
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logger.error('Failed to fetch dependencies', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies/:serviceName
 * Get detailed information about a specific service (legacy route)
 */
router.get('/:serviceName', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName } = req.params;
    
    logger.info('Fetching service details', { serviceName });
    
    const details = await neo4jService.getServiceDetails(serviceName || "");
    
    if (!details) {
      res.status(404).json({
        success: false,
        error: `Service '${serviceName}' not found`,
      });
      return;
    }
    
    res.json({
      success: true,
      data: details,
    });
    return;
  } catch (error: any) {
    logger.error('Failed to fetch service details', { error: error.message });
    next(error);
  }
});

/**
 * POST /api/dependencies/services
 * Create or update a service node
 */
router.post('/services', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, name, type, status, version, repository, metadata } = req.body;
    
    if (!id || !name || !type || !status) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: id, name, type, status',
      });
      return;
    }
    
    logger.info('Creating/updating service node', { name });
    
    const service = await neo4jService.createOrUpdateService({
      id,
      name,
      type,
      status,
      version,
      repository,
      metadata,
    });
    
    res.json({
      success: true,
      data: service,
    });
    return;
  } catch (error: any) {
    logger.error('Failed to create/update service', { error: error.message });
    next(error);
  }
});

/**
 * POST /api/dependencies/relationships
 * Create a dependency relationship
 */
router.post('/relationships', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { from, to, type, metadata } = req.body;
    
    if (!from || !to || !type) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: from, to, type',
      });
      return;
    }
    
    logger.info('Creating dependency relationship', { from, to, type });
    
    await neo4jService.createDependency({ from, to, type, metadata });
    
    res.json({
      success: true,
      message: 'Dependency relationship created',
    });
    return;
  } catch (error: any) {
    logger.error('Failed to create dependency', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies/:serviceName/impact
 * Get impact analysis for a service
 */
router.get('/:serviceName/impact', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName } = req.params;
    
    logger.info('Performing impact analysis', { serviceName });
    
    const impact = await neo4jService.getImpactAnalysis(serviceName || "");
    
    res.json({
      success: true,
      data: impact,
    });
    return;
  } catch (error: any) {
    logger.error('Failed to perform impact analysis', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies/:serviceName/depth
 * Get dependency depth for a service
 */
router.get('/:serviceName/depth', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName } = req.params;
    
    logger.info('Calculating dependency depth', { serviceName });
    
    const depth = await neo4jService.getDependencyDepth(serviceName || "");
    
    res.json({
      success: true,
      data: { depth },
    });
    return;
  } catch (error: any) {
    logger.error('Failed to calculate dependency depth', { error: error.message });
    next(error);
  }
});



/**
 * GET /api/dependencies/services
 * Get all services (simplified)
 */
router.get('/services', async (req: Request, res: Response, next: NextFunction) => {
  try {
    logger.info('Fetching all services');
    
    const services = await neo4jService.getAllServicesWithDependencies();
    
    res.json({
      services: services.services || [],
    });
    return;
  } catch (error: any) {
    logger.error('Failed to fetch services', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies/:serviceName/instructions (legacy)
 * Get instructions for a service
 */
router.get('/:serviceName/instructions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName } = req.params;
    const { type } = req.query;
    
    logger.info('Fetching instructions for service', { serviceName, type });
    
    const instructions = await neo4jService.getInstructionsForService(
      serviceName || "",
      type as any
    );
    
    res.json({
      success: true,
      data: instructions,
    });
    return;
  } catch (error: any) {
    logger.error('Failed to fetch instructions', { error: error.message });
    next(error);
  }
});

/**
 * POST /api/dependencies/instructions
 * Create or update an instruction
 */
router.post('/instructions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, type, serviceName, instructions, conditions, priority, metadata } = req.body;
    
    if (!id || !type || !serviceName || !instructions) {
      res.status(400).json({
        success: false,
        error: 'Missing required fields: id, type, serviceName, instructions',
      });
      return;
    }
    
    logger.info('Creating/updating instruction', { id, serviceName, type });
    
    const instruction = await neo4jService.createOrUpdateInstruction({
      id,
      type,
      serviceName,
      instructions,
      conditions,
      priority,
      metadata,
    });
    
    res.json({
      success: true,
      data: instruction,
    });
    return;
  } catch (error: any) {
    logger.error('Failed to create/update instruction', { error: error.message });
    next(error);
  }
});

/**
 * GET /api/dependencies/analysis/circular
 * Detect circular dependencies in the system
 */
router.get('/analysis/circular', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const session = (neo4jService as any).getSession();
    
    const query = `
      MATCH path = (s:Service)-[*..5]->(s)
      WHERE length(path) > 0
      RETURN {
        services: [node in nodes(path) | node.name],
        path: [rel in relationships(path) | type(rel)],
        cycleLength: length(path)
      } as cycle
      LIMIT 10
    `;

    const result = await session.run(query);
    const cycles = result.records.map((record: any) => record.get('cycle'));
    
    await session.close();

    res.json({
      hasCycles: cycles.length > 0,
      cycles,
      totalCycles: cycles.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.warn('Circular dependency analysis error (expected if no cycles exist)', { error: error.message });
    // Return empty result if no cycles found
    res.json({
      hasCycles: false,
      cycles: [],
      totalCycles: 0,
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
