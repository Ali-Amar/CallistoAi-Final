/**
 * Metrics Collection for MCP Gateway
 * 
 * Collects Prometheus metrics for monitoring gateway performance
 * and MCP tool execution
 */

import { register, Counter, Gauge, Histogram } from 'prom-client';
import winston from 'winston';
import { config } from './config.js';

const logger = winston.createLogger ? winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()]
}) : {
  info: (...args) => console.log('[INFO]', ...args),
  error: (...args) => console.error('[ERROR]', ...args),
  warn: (...args) => console.warn('[WARN]', ...args),
  debug: (...args) => console.debug('[DEBUG]', ...args)
};

export class MetricsCollector {
  constructor() {
    // HTTP request metrics
    this.httpRequestsTotal = new Counter({
      name: 'mcp_gateway_http_requests_total',
      help: 'Total HTTP requests',
      labelNames: ['method', 'route', 'status']
    });

    this.httpRequestDuration = new Histogram({
      name: 'mcp_gateway_http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'route'],
      buckets: [0.001, 0.01, 0.1, 0.5, 1, 2, 5, 10]
    });

    // MCP tool metrics
    this.toolCallsTotal = new Counter({
      name: 'mcp_gateway_tool_calls_total',
      help: 'Total MCP tool calls',
      labelNames: ['tool_name', 'success']
    });

    this.toolCallDuration = new Histogram({
      name: 'mcp_gateway_tool_call_duration_seconds',
      help: 'MCP tool call duration in seconds',
      labelNames: ['tool_name'],
      buckets: [0.01, 0.1, 0.5, 1, 2, 5, 10, 30]
    });

    this.toolCallErrors = new Counter({
      name: 'mcp_gateway_tool_call_errors_total',
      help: 'Total MCP tool call errors',
      labelNames: ['tool_name', 'error_type']
    });

    // Connection pool metrics
    this.poolConnectionsActive = new Gauge({
      name: 'mcp_gateway_pool_connections_active',
      help: 'Number of active connections in pool'
    });

    this.poolConnectionsAvailable = new Gauge({
      name: 'mcp_gateway_pool_connections_available',
      help: 'Number of available connections in pool'
    });

    this.poolWaitingRequests = new Gauge({
      name: 'mcp_gateway_pool_waiting_requests',
      help: 'Number of requests waiting for connections'
    });

    // Cache metrics
    this.cacheHits = new Counter({
      name: 'mcp_gateway_cache_hits_total',
      help: 'Total cache hits',
      labelNames: ['tool_name']
    });

    this.cacheMisses = new Counter({
      name: 'mcp_gateway_cache_misses_total',
      help: 'Total cache misses',
      labelNames: ['tool_name']
    });

    this.cacheSize = new Gauge({
      name: 'mcp_gateway_cache_size_bytes',
      help: 'Cache size in bytes'
    });

    // Gateway health metrics
    this.mcpReady = new Gauge({
      name: 'mcp_gateway_mcp_ready',
      help: 'MCP server ready status (1=ready, 0=not ready)'
    });

    this.gatewayUptime = new Gauge({
      name: 'mcp_gateway_uptime_seconds',
      help: 'Gateway uptime in seconds'
    });
  }

  /**
   * Record HTTP request
   */
  recordHttpRequest(method, route, status, duration) {
    this.httpRequestsTotal.inc({ method, route, status });
    this.httpRequestDuration.observe({ method, route }, duration);
  }

  /**
   * Record MCP tool call
   */
  recordToolCall(toolName, success, duration) {
    this.toolCallsTotal.inc({ tool_name: toolName, success: success ? 'true' : 'false' });
    if (success) {
      this.toolCallDuration.observe({ tool_name: toolName }, duration);
    }
  }

  /**
   * Record tool call error
   */
  recordToolError(toolName, errorType) {
    this.toolCallErrors.inc({ tool_name: toolName, error_type: errorType });
  }

  /**
   * Update pool metrics
   */
  updatePoolMetrics(stats) {
    this.poolConnectionsActive.set(stats.totalConnections);
    this.poolConnectionsAvailable.set(stats.availableConnections);
    this.poolWaitingRequests.set(stats.waitingRequests);
  }

  /**
   * Record cache hit
   */
  recordCacheHit(toolName) {
    this.cacheHits.inc({ tool_name: toolName });
  }

  /**
   * Record cache miss
   */
  recordCacheMiss(toolName) {
    this.cacheMisses.inc({ tool_name: toolName });
  }

  /**
   * Update cache size
   */
  updateCacheSize(sizeBytes) {
    this.cacheSize.set(sizeBytes);
  }

  /**
   * Update MCP readiness
   */
  setMCPReady(ready) {
    this.mcpReady.set(ready ? 1 : 0);
  }

  /**
   * Update gateway uptime
   */
  updateUptime(uptimeSeconds) {
    this.gatewayUptime.set(uptimeSeconds);
  }

  /**
   * Get all metrics as Prometheus format
   */
  async getMetrics() {
    return register.metrics();
  }

  /**
   * Get metrics content type
   */
  getContentType() {
    return register.contentType;
  }
}

export const metricsCollector = new MetricsCollector();
export default metricsCollector;
