/**
 * Docker MCP Gateway - HTTP Bridge for Model Context Protocol
 *
 * Exposes the MCP server (running on stdio) via HTTP REST API
 * Allows OpenRouter and other HTTP clients to call MCP tools
 *
 * Features:
 * - HTTP REST API for MCP tool execution
 * - Connection pooling for concurrent requests
 * - Redis caching for performance
 * - Prometheus metrics for monitoring
 * - Comprehensive error handling
 * - Request validation and sanitization
 *
 * API Endpoints:
 * - GET  /health          - Health check
 * - GET  /tools           - List available tools
 * - GET  /tools/:name     - Get tool details
 * - POST /call            - Execute a tool
 * - GET  /status          - Gateway status
 * - GET  /metrics         - Prometheus metrics
 */

import express from 'express';
import { spawn } from 'child_process';
import winston from 'winston';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { config, validateConfig } from './config.js';
import { MCPConnectionPool } from './pool.js';
import { cacheManager } from './cache.js';
import { metricsCollector } from './metrics.js';
import {
  errorHandler,
  validateToolName,
  validateToolArguments,
  sanitizeToolName,
  sanitizeArguments,
  successResponse,
  errorResponse,
  asyncHandler,
  notFoundHandler,
  APIError
} from './errors.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ============================================================================
// LOGGER SETUP
// ============================================================================

const logger = winston.createLogger({
  level: config.logging.level,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'docker-mcp-gateway' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp }) => {
          return `${timestamp} [${level}]: ${message}`;
        })
      )
    })
  ]
});

// Note: Other modules now create their own loggers, so we don't need to export globally
// winston.setLevels(logger.levels);
// Object.assign(winston, logger);

// ============================================================================
// MCP SERVER MANAGEMENT & CONNECTION POOL
// ============================================================================

let connectionPool = null;
let isReady = false;
let startTime = Date.now();

/**
 * Create a new MCP server process
 */
function createMCPProcess() {
  return new Promise((resolve, reject) => {
    try {
      const mcpServerPath = config.mcp.serverPath;
      const mcpServerArgs = config.mcp.serverArgs;

      // If MCP server path is empty, skip spawning (use external MCP server instead)
      if (!mcpServerPath || mcpServerPath.trim() === '') {
        logger.info('MCP server spawning disabled - using external MCP server');
        // Return a dummy process that simulates an already running server
        resolve({
          stdout: { on: () => {} },
          stderr: { on: () => {} },
          on: () => {},
          kill: () => {}
        });
        return;
      }

      logger.info('Creating MCP server process...');
      logger.debug(`MCP Command: ${mcpServerPath} ${mcpServerArgs.join(' ')}`);

      const mcpProcess = spawn(mcpServerPath, mcpServerArgs, {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env },
        cwd: path.join(__dirname, '..')
      });

      let initialized = false;
      const timeout = setTimeout(() => {
        if (!initialized) {
          logger.warn('MCP initialization timeout, but proceeding anyway');
          resolve(mcpProcess);
        }
      }, config.mcp.startupTimeout);

      const dataHandler = (data) => {
        const message = data.toString();
        logger.debug(`MCP stdout: ${message.trim()}`);

        if (!initialized && (
          message.includes('stdio') ||
          message.includes('ready') ||
          message.includes('started') ||
          message.includes('listening')
        )) {
          initialized = true;
          clearTimeout(timeout);
          resolve(mcpProcess);
        }
      };

      mcpProcess.stdout.on('data', dataHandler);

      mcpProcess.stderr.on('data', (data) => {
        const message = data.toString();
        if (message.includes('error') || message.includes('Error')) {
          logger.error(`MCP stderr: ${message.trim()}`);
        } else {
          logger.debug(`MCP stderr: ${message.trim()}`);
        }
      });

      mcpProcess.on('error', (error) => {
        clearTimeout(timeout);
        logger.error('MCP process error:', error);
        reject(error);
      });

      mcpProcess.on('exit', (code, signal) => {
        clearTimeout(timeout);
        if (code !== 0 && code !== null) {
          logger.error(`MCP process exited with code ${code} and signal ${signal}`);
          isReady = false;
        } else {
          logger.info('MCP process exited cleanly');
        }
      });
    } catch (error) {
      logger.error('Failed to create MCP process:', error);
      reject(error);
    }
  });
}

/**
 * Initialize connection pool
 */
async function initializePool() {
  try {
    connectionPool = new MCPConnectionPool(createMCPProcess);
    await connectionPool.initialize();
    isReady = true;
    metricsCollector.setMCPReady(true);
    logger.info('MCP connection pool ready');
  } catch (error) {
    logger.error('Failed to initialize connection pool:', error);
    throw error;
  }
}

/**
 * Shutdown connection pool
 */
async function shutdownPool() {
  if (connectionPool) {
    await connectionPool.shutdown();
    connectionPool = null;
    isReady = false;
    metricsCollector.setMCPReady(false);
  }
}

// ============================================================================
// EXPRESS SERVER SETUP
// ============================================================================

const app = express();
const PORT = config.server.port;

// Middleware
app.use(express.json({ limit: config.validation.maxBodySize }));
app.use(express.urlencoded({ limit: config.validation.maxBodySize, extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  const startTime = Date.now();

  // Log request
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent')
  });

  // Capture response
  res.on('finish', () => {
    const duration = (Date.now() - startTime) / 1000;
    metricsCollector.recordHttpRequest(req.method, req.path, res.statusCode, duration);
    logger.info(`${req.method} ${req.path} ${res.statusCode} (${duration.toFixed(3)}s)`);
  });

  next();
});

// CORS middleware
if (config.security.cors) {
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const allowedOrigins = config.security.origins;

    if (allowedOrigins.some(o => {
      if (o.includes('*')) {
        const pattern = o.replace(/\*/g, '.*');
        return new RegExp(`^${pattern}$`).test(origin);
      }
      return o === origin;
    })) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Access-Control-Allow-Credentials', config.security.credentials);
      res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-API-Key');
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }

    next();
  });
}

// API Key authentication middleware (optional)
if (config.security.apiKeyAuth) {
  app.use((req, res, next) => {
    const apiKey = req.headers[config.security.apiKeyHeader.toLowerCase()];
    const expectedKey = process.env.API_KEY;

    if (!apiKey || apiKey !== expectedKey) {
      return res.status(401).json(
        errorResponse('UNAUTHORIZED', 'Invalid or missing API key', 401)
      );
    }

    next();
  });
}

// ============================================================================
// ROUTES
// ============================================================================

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.json(successResponse({
    status: isReady ? 'ready' : 'initializing',
    gateway: 'running',
    mcp: isReady ? 'connected' : 'connecting',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  }, 'Health check'));
});

/**
 * Gateway status endpoint with detailed metrics
 */
app.get('/status', asyncHandler(async (req, res) => {
  const poolStats = connectionPool ? connectionPool.getStats() : null;
  const cacheStats = cacheManager.getStats();

  metricsCollector.updatePoolMetrics(poolStats || {});

  res.json(successResponse({
    gateway: {
      status: isReady ? 'running' : 'starting',
      version: '1.0.0',
      port: PORT,
      uptime: process.uptime(),
      startTime: new Date(startTime).toISOString()
    },
    mcp: {
      status: isReady ? 'connected' : 'connecting',
      processCount: poolStats?.totalConnections || 0,
      availableConnections: poolStats?.availableConnections || 0,
      waitingRequests: poolStats?.waitingRequests || 0
    },
    cache: cacheStats,
    memory: {
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
      external: Math.round(process.memoryUsage().external / 1024 / 1024)
    },
    timestamp: new Date().toISOString()
  }, 'Status'));
}));

/**
 * List available tools
 */
app.get('/tools', asyncHandler(async (req, res) => {
  if (!isReady) {
    return res.status(503).json(
      errorResponse('SERVICE_UNAVAILABLE', 'MCP server not ready', 503)
    );
  }

  // Try to get from cache first
  const cached = await cacheManager.get('tools_list', {});
  if (cached) {
    metricsCollector.recordCacheHit('tools_list');
    return res.json(successResponse(cached, 'Tools list (cached)'));
  }

  // Hardcoded tool list for now
  // In production, query from MCP server dynamically
  const tools = {
    jenkins: [
      { name: 'trigger_build', description: 'Start a Jenkins build job' },
      { name: 'get_build_status', description: 'Check build progress' },
      { name: 'get_build_logs', description: 'Retrieve console output' },
      { name: 'cancel_build', description: 'Stop a running build' },
      { name: 'list_jobs', description: 'List all Jenkins jobs' },
      { name: 'get_job_config', description: 'View job configuration' },
      { name: 'get_build_artifacts', description: 'List build artifacts' },
      { name: 'get_build_parameters', description: 'View build parameters' },
      { name: 'get_queue_info', description: 'Check Jenkins queue' },
      { name: 'replay_build', description: 'Re-run a previous build' },
      { name: 'get_build_test_results', description: 'Get test results' },
      { name: 'get_build_history', description: 'View historical builds' }
    ],
    neo4j: [
      { name: 'query_dependency_graph', description: 'Analyze service dependencies' },
      { name: 'find_circular_dependencies', description: 'Detect dependency cycles' },
      { name: 'get_build_instructions', description: 'Retrieve build steps' },
      { name: 'analyze_failure_patterns', description: 'Identify recurring failures' },
      { name: 'get_service_metadata', description: 'Get service information' },
      { name: 'find_similar_failures', description: 'Find similar error patterns' },
      { name: 'get_build_timeline', description: 'View build history timeline' },
      { name: 'get_dependency_impact', description: 'Analyze dependency changes' },
      { name: 'store_build_result', description: 'Save build results' },
      { name: 'search_knowledge_graph', description: 'Full-text search graph data' }
    ],
    kafka: [
      { name: 'publish_build_task', description: 'Queue a build task' },
      { name: 'publish_test_task', description: 'Queue a test task' },
      { name: 'get_worker_status', description: 'Check worker status' },
      { name: 'get_task_queue_depth', description: 'See pending tasks' },
      { name: 'get_recent_build_events', description: 'View build events' },
      { name: 'get_task_status', description: 'Check task status' }
    ],
    redis: [
      { name: 'check_build_cache', description: 'Check cached builds' },
      { name: 'get_build_status_from_cache', description: 'Get cached status' },
      { name: 'invalidate_cache', description: 'Clear cache' },
      { name: 'get_cache_statistics', description: 'View cache stats' }
    ],
    github: [
      { name: 'read_file', description: 'Read file from GitHub repository' },
      { name: 'read_directory', description: 'List directory contents' },
      { name: 'search_code', description: 'Search code patterns' },
      { name: 'get_file_history', description: 'View file change history' },
      { name: 'get_pull_request', description: 'Get PR details' },
      { name: 'list_pull_requests', description: 'List recent PRs' },
      { name: 'get_commit_info', description: 'Get commit details' },
      { name: 'list_commits', description: 'Get commit history' }
    ]
  };

  // Cache the result
  await cacheManager.set('tools_list', {}, tools);

  res.json(successResponse({
    categories: Object.keys(tools),
    total: Object.values(tools).reduce((sum, arr) => sum + arr.length, 0),
    tools
  }, 'Tools list'));
}));

/**
 * Get specific tool details
 */
app.get('/tools/:toolName', asyncHandler(async (req, res) => {
  const { toolName } = req.params;

  try {
    validateToolName(toolName);
  } catch (error) {
    return res.status(400).json(
      errorResponse(error.errorCode, error.message, error.statusCode)
    );
  }

  // Try cache first
  const cached = await cacheManager.get('tool_info', { toolName });
  if (cached) {
    metricsCollector.recordCacheHit(`tool_info_${toolName}`);
    return res.json(successResponse(cached, 'Tool details (cached)'));
  }

  const allTools = {
    trigger_build: { name: 'trigger_build', category: 'jenkins', description: 'Start a Jenkins build job' },
    get_build_status: { name: 'get_build_status', category: 'jenkins', description: 'Check build progress' },
    query_dependency_graph: { name: 'query_dependency_graph', category: 'neo4j', description: 'Analyze service dependencies' },
    publish_build_task: { name: 'publish_build_task', category: 'kafka', description: 'Queue a build task' },
    check_build_cache: { name: 'check_build_cache', category: 'redis', description: 'Check cached builds' }
  };

  const tool = allTools[toolName];
  if (!tool) {
    return res.status(404).json(
      errorResponse('TOOL_NOT_FOUND', `Tool ${toolName} not found`, 404)
    );
  }

  // Cache the result
  await cacheManager.set('tool_info', { toolName }, tool);

  res.json(successResponse(tool, 'Tool details'));
}));

/**
 * Call an MCP tool with caching and retry logic
 */
app.post('/call', asyncHandler(async (req, res) => {
  const { tool, arguments: toolArguments } = req.body;

  // Validate tool name
  try {
    validateToolName(tool);
  } catch (error) {
    return res.status(400).json(
      errorResponse(error.errorCode, error.message, error.statusCode)
    );
  }

  // Validate arguments
  try {
    validateToolArguments(toolArguments || {});
  } catch (error) {
    return res.status(400).json(
      errorResponse(error.errorCode, error.message, error.statusCode)
    );
  }

  try {
    logger.info(`Executing tool: ${sanitizeToolName(tool)}`, {
      arguments: sanitizeArguments(toolArguments || {})
    });

    // Check cache first
    const cached = await cacheManager.get(tool, toolArguments || {});
    if (cached) {
      metricsCollector.recordCacheHit(tool);
      return res.json(successResponse(cached, 'Result (cached)'));
    }

    metricsCollector.recordCacheMiss(tool);

    if (!isReady || !connectionPool) {
      return res.status(503).json(
        errorResponse('SERVICE_UNAVAILABLE', 'MCP server not ready', 503)
      );
    }

    // Get connection from pool
    let connection;
    let retries = 0;

    while (retries < config.mcp.maxRetries) {
      try {
        connection = await connectionPool.getConnection();
        break;
      } catch (error) {
        retries++;
        if (retries >= config.mcp.maxRetries) {
          logger.error(`Failed to get connection after ${retries} retries`);
          return res.status(503).json(
            errorResponse('CONNECTION_EXHAUSTED', 'No available connections', 503)
          );
        }
        await new Promise(r => setTimeout(r, config.mcp.retryDelay * retries));
      }
    }

    // Execute tool
    const startTime = Date.now();
    const mcpRequest = {
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: {
        name: tool,
        arguments: toolArguments || {}
      }
    };

    try {
      const result = await connection.execute(mcpRequest);
      const duration = (Date.now() - startTime) / 1000;

      metricsCollector.recordToolCall(tool, true, duration);

      // Cache successful result
      await cacheManager.set(tool, toolArguments || {}, result);

      res.json(successResponse(result, `Tool executed in ${duration.toFixed(3)}s`));
    } finally {
      connectionPool.releaseConnection(connection);
    }

  } catch (error) {
    const duration = (Date.now() - Date.now()) / 1000;
    metricsCollector.recordToolCall(tool, false, duration);
    metricsCollector.recordToolError(tool, error.name || 'UNKNOWN');

    logger.error(`Tool execution failed: ${tool}`, { error: error.message });

    res.status(500).json(
      errorResponse('TOOL_EXECUTION_FAILED', error.message, 500)
    );
  }
}));

/**
 * Prometheus metrics endpoint
 */
app.get('/metrics', asyncHandler(async (req, res) => {
  if (!config.metrics.enabled) {
    return res.status(404).json(
      errorResponse('NOT_FOUND', 'Metrics endpoint not enabled', 404)
    );
  }

  try {
    // Update metrics
    if (connectionPool) {
      metricsCollector.updatePoolMetrics(connectionPool.getStats());
    }
    metricsCollector.updateUptime(process.uptime());

    const metrics = await metricsCollector.getMetrics();
    res.set('Content-Type', metricsCollector.getContentType());
    res.send(metrics);
  } catch (error) {
    logger.error('Error generating metrics:', error);
    res.status(500).json(
      errorResponse('METRICS_ERROR', 'Failed to generate metrics', 500)
    );
  }
}));

/**
 * Raw MCP request endpoint (for advanced use)
 */
app.post('/raw', asyncHandler(async (req, res) => {
  if (!isReady || !connectionPool) {
    return res.status(503).json(
      errorResponse('SERVICE_UNAVAILABLE', 'MCP server not ready', 503)
    );
  }

  try {
    logger.debug('Raw MCP request:', req.body);

    const connection = await connectionPool.getConnection();
    const result = await connection.execute(req.body);
    connectionPool.releaseConnection(connection);

    res.json(successResponse(result, 'Raw request executed'));
  } catch (error) {
    logger.error('Raw request failed:', error);
    res.status(500).json(
      errorResponse('REQUEST_FAILED', error.message, 500)
    );
  }
}));

/**
 * Not found handler
 */
app.use(notFoundHandler);

/**
 * Global error handler
 */
app.use(errorHandler);

// ============================================================================
// STARTUP & SHUTDOWN
// ============================================================================

async function start() {
  try {
    logger.info('Starting Docker MCP Gateway...');
    logger.info(`Environment: ${config.server.env}`);
    logger.info(`Configuration validated: ${validateConfig()}`);

    // Initialize cache
    await cacheManager.initialize();

    // Initialize connection pool
    await initializePool();

    // Start Express server
    const server = app.listen(PORT, config.server.host, () => {
      logger.info(`✓ Docker MCP Gateway listening on http://${config.server.host}:${PORT}`);
      logger.info(`✓ Health check: GET http://localhost:${PORT}/health`);
      logger.info(`✓ Status: GET http://localhost:${PORT}/status`);
      logger.info(`✓ Tools list: GET http://localhost:${PORT}/tools`);
      logger.info(`✓ Execute tool: POST http://localhost:${PORT}/call`);
      logger.info(`✓ Metrics: GET http://localhost:${PORT}/metrics`);
    });

    return server;
  } catch (error) {
    logger.error('Failed to start gateway:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
let isShuttingDown = false;

async function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info('Shutting down Docker MCP Gateway...');

  try {
    await shutdownPool();
    await cacheManager.shutdown();
    logger.info('Gateway shut down successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('SIGHUP', shutdown);

// Start the server
start().catch((error) => {
  logger.error('Fatal error:', error);
  process.exit(1);
});

export default app;
