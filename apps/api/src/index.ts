import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { config } from './config/config.js';
import { logger } from './utils/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';

logger.info('Importing Kafka service...');
import { kafkaService } from './services/kafka.service.js';
logger.info('Kafka service imported');

logger.info('Importing Redis service...');
import { redisService } from './services/redis.service.js';
logger.info('Redis service imported');

logger.info('Importing Neo4j service...');
import { neo4jService } from './services/neo4j.service.js';
logger.info('Neo4j service imported');

logger.info('Importing GraphRAG service...');
import { graphRAGService } from './services/graphrag.service.js';
logger.info('GraphRAG service imported');

// Import routes
logger.info('Importing routes...');
import healthRoutes from './routes/health.routes.js';
import buildsRoutes from './routes/builds.routes.js';
import agentRoutes from './routes/agent.routes.js';
import testRoutes from './routes/test.routes.js';
import deployRoutes from './routes/deploy.routes.js';
import dependenciesRoutes from './routes/dependencies.routes.js';
import metricsRoutes from './routes/metrics.routes.js';
import mcpRoutes from './routes/mcp.routes.js';
import pipelinesRoutes from './routes/pipelines.routes.js';
import graphRoutes from './routes/graph.routes.js';
import credentialsRoutes from './routes/credentials.routes.js';
import githubRoutes from './routes/github.routes.js';
import workflowRoutes from './routes/workflow.routes.js';
import terminalRoutes from './routes/terminal.routes.js';
import projectRoutes from './routes/project.routes.js';
import integratedPipelineRoutes from './routes/pipeline.routes.js';
import integrationsRoutes from './routes/integrations.routes.js';
import chatRoutes from './routes/chat.routes.js';
import downloadRoutes from './routes/download.routes.js';
import analysisRoutes from './routes/analysis.routes.js';
import localConfigRoutes from './routes/local-config.routes.js';
import secretsRoutes from './routes/secrets.routes.js';
import sandboxRoutes from './routes/sandbox.routes.js';
logger.info('Routes imported');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Request logging - skip frequently polled metrics endpoint
app.use((req: Request, res: Response, next: NextFunction) => {
  // Skip logging for dashboard endpoint to reduce noise from frequent polling
  if (!req.path.includes('/metrics/dashboard')) {
    logger.info(`${req.method} ${req.path}`, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
  }
  next();
});

// Routes
app.use('/api/health', healthRoutes);
app.use('/api/builds', buildsRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/deploys', deployRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/dependencies', dependenciesRoutes);
app.use('/api/metrics', metricsRoutes);
app.use('/api/pipelines', pipelinesRoutes);
app.use('/api/graph', graphRoutes);
app.use('/api/mcp', mcpRoutes);
app.use('/api/credentials', credentialsRoutes);
app.use('/api/secrets', secretsRoutes);
app.use('/api/github', githubRoutes);
app.use('/api/workflow', workflowRoutes);
app.use('/api/terminal', terminalRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/pipeline', integratedPipelineRoutes);
app.use('/api/integrations', integrationsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/download', downloadRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/local-config', localConfigRoutes);
app.use('/api/sandbox', sandboxRoutes);

// Root endpoint
app.get('/', (req: Request, res: Response) => {
  res.json({
    name: 'CallistoAI API',
    version: '1.0.0',
    description: 'Intelligent CI/CD Build Orchestration with AI Agents',
    endpoints: {
      health: '/api/health',
      builds: '/api/builds',
      tests: '/api/tests',
      agent: '/api/agent',
      dependencies: '/api/dependencies',
      localConfig: '/api/local-config',
      secrets: '/api/secrets',
      sandbox: '/api/sandbox',
    },
  });
});

// 404 handler
app.use(notFoundHandler);

// Error handler (must be last)
app.use(errorHandler);

/**
 * Initialize Kafka in background
 */
async function initializeKafkaAsync(): Promise<void> {
  logger.info('Initializing Kafka in background...');
  
  let kafkaRetries = 0;
  const maxRetries = 10;
  
  while (kafkaRetries < maxRetries) {
    try {
      // Add delay before first attempt to let Kafka fully start
      if (kafkaRetries > 0) {
        const delayMs = Math.min(1000 + kafkaRetries * 500, 5000); // 1-6 seconds
        logger.info(`Waiting ${delayMs}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
      } else {
        // Initial 2 second delay to let Kafka broker start
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      // Ensure Kafka topics exist
      await kafkaService.ensureTopics();
      
      // Connect Kafka producer
      await kafkaService.connectProducer();
      
      // Connect Kafka consumer for monitoring build events
      await kafkaService.connectConsumer('callisto-api-consumer');
      
      // Start consuming build events
      kafkaService.startConsuming(async (event) => {
        logger.info(`Build event received: ${event.eventType} for task ${event.taskId}`, event);
        
        if (!event.taskId) {
          logger.warn('Received build event without taskId, skipping storage', { event });
          return;
        }
        
        // Store build status by taskId in Redis
        const buildStatus = {
          taskId: event.taskId,
          status: event.eventType === 'build_started' ? 'started' : 
                  event.eventType === 'build_completed' ? 'completed' :
                  event.eventType === 'build_failed' ? 'failed' :
                  event.eventType === 'build_skipped' ? 'skipped' :
                  event.eventType === 'build_cancelled' ? 'cancelled' : 'unknown',
          buildNumber: event.buildNumber,
          result: event.result,
          timestamp: event.timestamp,
          message: event.message || event.eventType,
          duration: event.duration,
          buildUrl: event.buildUrl
        };
        
        // Store with 1 hour TTL
        await redisService.set(
          `build:status:${event.taskId}`,
          JSON.stringify(buildStatus),
          3600
        );
        
        logger.info(`Stored build status for task ${event.taskId}`, { status: buildStatus.status });
        
        // Record in GraphRAG for pipeline visualization
        if (event.eventType === 'build_completed') {
          // Use serviceName from event, fallback to extracting from taskId
          const serviceName = event.serviceName || event.jobName?.replace('-ci', '') || 'unknown';
          const commitHash = event.commitHash || 'HEAD';
          const environment = event.environment || 'development';
          
          await graphRAGService.recordBuildEvent(
            event.taskId,
            serviceName,
            commitHash,
            environment,
            event.result || 'UNKNOWN',
            event.duration,
            event.buildUrl,
            event.result !== 'SUCCESS' ? {
              type: 'build_failure',
              message: `Build ${event.result || 'FAILED'}`
            } : undefined
          );
          
          logger.info(`Recorded build event in GraphRAG for task ${event.taskId}`);
        }
      });
      
      logger.info('✅ Kafka connected successfully');
      return;
    } catch (error) {
      kafkaRetries++;
      if (kafkaRetries >= maxRetries) {
        logger.error('❌ Failed to connect to Kafka after all retries', error);
        return;
      }
      logger.warn(`⚠️  Kafka connection failed, retrying (${kafkaRetries}/${maxRetries})...`);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
}

/**
 * Initialize services
 */
async function initializeServices(): Promise<void> {
  logger.info('✨ Initializing services...');

  try {
    // Initialize MCP client first (needed by other services)
    logger.info('🔧 Initializing MCP client...');
    try {
      const { getMCPClient } = await import('./services/mcp.service.js');
      const mcpClient = getMCPClient();
      await mcpClient.initialize();
      logger.info('✅ MCP client initialized successfully');
    } catch (error) {
      logger.warn('⚠️ MCP client initialization failed (continuing without MCP)', error);
    }

    // Initialize Neo4j (required for GraphRAG)
    logger.info('🔷 Connecting to Neo4j...');
    try {
      await neo4jService.connect();
      logger.info('✅ Neo4j connected successfully');
    } catch (error) {
      logger.warn('⚠️ Neo4j connection failed (continuing without graph database)', error);
    }

    logger.info('📦 Starting background Kafka initialization...');
    
    // Initialize Kafka in background (non-blocking)
    setTimeout(() => {
      logger.info('⏰ Kafka background init timeout triggered');
      initializeKafkaAsync().catch(error => {
        logger.error('Background Kafka initialization failed', error);
      });
    }, 1000);

    logger.info('✅ Services initialization started (Kafka connecting in background)');
  } catch (error) {
    logger.error('Failed to initialize services', error);
    throw error;
  }
}

/**
 * Start the server
 */
async function startServer(): Promise<void> {
  try {
    logger.info('🚀 startServer() function called');
    
    // Initialize services first
    logger.info('📡 Calling initializeServices()...');
    await initializeServices();
    logger.info('✅ initializeServices() completed');

    // Start HTTP server
    logger.info('🌐 Starting HTTP server...');
    const server = app.listen(config.server.port, () => {
      logger.info(`🚀 CallistoAI API Server started`);
      logger.info(`📡 Listening on port ${config.server.port}`);
      logger.info(`🌍 Environment: ${config.server.nodeEnv}`);
      logger.info(`🤖 AI Model: ${config.openRouter.model}`);
      logger.info(`📊 Health check: http://localhost:${config.server.port}/api/health`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      logger.info('Shutting down gracefully...');
      
      server.close(() => {
        logger.info('HTTP server closed');
      });

      await kafkaService.disconnect();
      await redisService.disconnect();
      
      logger.info('All services stopped');
      process.exit(0);
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
}

// Start the application
logger.info('Main module loading...');
logger.info(`import.meta.url: ${import.meta.url}`);
logger.info(`process.argv[1]: ${process.argv[1]}`);

// Fix path comparison for Windows and Docker (backslashes vs forward slashes)
// Ensure we always call replace on a string to avoid "Object is possibly 'undefined'."
const normalizedArgv = (process.argv[1] ?? '').replace(/\\/g, '/');
const normalizedMetaUrl = import.meta.url.replace(/\\/g, '/');

// Check if this is the main module by comparing file paths
// In Docker, argv[1] will be /app/dist/index.js and meta.url will be file:///app/dist/index.js
const isMainModule = 
  normalizedMetaUrl === `file:///${normalizedArgv}` ||
  normalizedMetaUrl.endsWith(normalizedArgv) ||
  normalizedMetaUrl.includes(normalizedArgv.split('/').pop() || 'index.js');

logger.info(`Normalized argv: ${normalizedArgv}`);
logger.info(`Normalized meta.url: ${normalizedMetaUrl}`);
logger.info(`Is main module: ${isMainModule}`);

if (isMainModule) {
  logger.info('✅ Starting server...');
  startServer().catch((error) => {
    logger.error('Fatal error during startup', error);
    process.exit(1);
  });
} else {
  logger.info('⚠️  Module imported, not starting server');
}

export default app;
