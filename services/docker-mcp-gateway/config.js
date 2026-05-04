/**
 * Docker MCP Gateway Configuration
 * 
 * Configuration for MCP server connections, connection pooling,
 * caching, and metrics collection
 */

export const config = {
  // Server configuration
  server: {
    port: parseInt(process.env.PORT || '3001'),
    host: process.env.HOST || '0.0.0.0',
    env: process.env.NODE_ENV || 'development'
  },

  // Logging configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: 'json'
  },

  // MCP Server configuration
  mcp: {
    // Path to MCP server executable
    serverPath: process.env.MCP_SERVER_PATH || 'node',
    // Arguments for MCP server
    serverArgs: (process.env.MCP_SERVER_ARGS || '').trim() 
      ? (process.env.MCP_SERVER_ARGS || 'dist/index.js').split(' ')
      : [],
    // Timeout for MCP server startup (ms)
    startupTimeout: parseInt(process.env.MCP_STARTUP_TIMEOUT || '10000'),
    // Timeout for individual tool calls (ms)
    callTimeout: parseInt(process.env.MCP_CALL_TIMEOUT || '30000'),
    // Maximum retries for failed calls
    maxRetries: parseInt(process.env.MCP_MAX_RETRIES || '3'),
    // Retry delay (ms)
    retryDelay: parseInt(process.env.MCP_RETRY_DELAY || '1000')
  },

  // Connection pooling configuration
  pool: {
    // Maximum number of concurrent MCP server connections
    maxConnections: parseInt(process.env.POOL_MAX_CONNECTIONS || '10'),
    // Minimum number of idle connections to maintain
    minConnections: parseInt(process.env.POOL_MIN_CONNECTIONS || '2'),
    // Connection idle timeout (ms)
    idleTimeout: parseInt(process.env.POOL_IDLE_TIMEOUT || '30000'),
    // Connection validation interval (ms)
    validationInterval: parseInt(process.env.POOL_VALIDATION_INTERVAL || '10000')
  },

  // Redis caching configuration
  cache: {
    // Enable caching
    enabled: process.env.CACHE_ENABLED !== 'false',
    // Redis connection URL
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    // Default TTL for cached results (seconds)
    defaultTtl: parseInt(process.env.CACHE_TTL || '300'),
    // Tools to cache by category
    cacheable: {
      // Cache list operations (slower to generate)
      list_tools: true,
      // Cache tool metadata (doesn't change often)
      get_tool_info: true,
      // Cache read-only queries
      queries: true,
      // Don't cache mutations/side effects
      mutations: false
    }
  },

  // Metrics and monitoring
  metrics: {
    // Enable Prometheus metrics
    enabled: process.env.METRICS_ENABLED !== 'false',
    // Metrics port (same as main port by default)
    port: parseInt(process.env.METRICS_PORT || '3001'),
    // Metrics path
    path: '/metrics',
    // Collect detailed request metrics
    detailed: process.env.METRICS_DETAILED === 'true'
  },

  // Rate limiting configuration
  rateLimit: {
    // Enable rate limiting
    enabled: process.env.RATE_LIMIT_ENABLED !== 'false',
    // Requests per window
    requestsPerWindow: parseInt(process.env.RATE_LIMIT_REQUESTS || '100'),
    // Window size (ms)
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '60000'),
    // Message when rate limited
    message: 'Too many requests, please try again later'
  },

  // Request validation
  validation: {
    // Maximum request body size
    maxBodySize: process.env.MAX_BODY_SIZE || '10mb',
    // Require tool name
    requireToolName: true,
    // Validate tool arguments
    validateArguments: true
  },

  // Health check configuration
  health: {
    // Health check interval (ms)
    interval: parseInt(process.env.HEALTH_CHECK_INTERVAL || '10000'),
    // MCP readiness check
    checkMCP: true,
    // Database connection checks
    checkDatabases: true
  },

  // Security configuration
  security: {
    // Enable CORS
    cors: process.env.CORS_ENABLED !== 'false',
    // Allow credentials in CORS
    credentials: process.env.CORS_CREDENTIALS === 'true',
    // Allowed origins (comma-separated)
    origins: (process.env.CORS_ORIGINS || 'http://localhost:*,http://127.0.0.1:*').split(','),
    // API key authentication (if enabled)
    apiKeyAuth: process.env.API_KEY_AUTH === 'true',
    // API key header name
    apiKeyHeader: process.env.API_KEY_HEADER || 'X-API-Key'
  }
};

/**
 * Get configuration for a specific component
 */
export function getConfig(component) {
  return config[component] || config;
}

/**
 * Validate configuration on startup
 */
export function validateConfig() {
  const errors = [];

  if (config.server.port < 1 || config.server.port > 65535) {
    errors.push('Invalid port number');
  }

  if (config.pool.maxConnections < 1) {
    errors.push('Pool max connections must be at least 1');
  }

  if (config.cache.defaultTtl < 0) {
    errors.push('Cache TTL must be non-negative');
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }

  return true;
}

export default config;
