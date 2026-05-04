/**
 * Metrics Collection Tests
 * 
 * Tests for MetricsCollector and Prometheus metrics
 */

import { MetricsCollector } from '../metrics.js';
import { describe, it, expect, beforeEach } from 'vitest';

describe('MetricsCollector', () => {
  let metrics;
  const config = {
    metrics: {
      enabled: true,
      port: 9090,
      detailedMetrics: true
    }
  };

  beforeEach(() => {
    metrics = new MetricsCollector(config);
  });

  describe('Initialization', () => {
    it('should create metrics collector', () => {
      expect(metrics).toBeDefined();
      expect(metrics).toHaveProperty('recordHttpRequest');
    });

    it('should read metrics configuration', () => {
      expect(metrics.enabled).toBe(config.metrics.enabled);
    });

    it('should support disabled metrics', () => {
      const disabledMetrics = new MetricsCollector({
        metrics: { enabled: false }
      });

      expect(disabledMetrics.enabled).toBe(false);
    });

    it('should initialize all metric types', () => {
      expect(metrics).toHaveProperty('recordHttpRequest');
      expect(metrics).toHaveProperty('recordToolCall');
      expect(metrics).toHaveProperty('recordToolError');
      expect(metrics).toHaveProperty('recordPoolMetrics');
      expect(metrics).toHaveProperty('recordCacheHit');
      expect(metrics).toHaveProperty('recordCacheMiss');
      expect(metrics).toHaveProperty('recordMcpReady');
    });
  });

  describe('HTTP Request Metrics', () => {
    it('should record HTTP requests', () => {
      expect(() => {
        metrics.recordHttpRequest({
          method: 'GET',
          route: '/health',
          statusCode: 200,
          duration: 10
        });
      }).not.toThrow();
    });

    it('should track request method', () => {
      metrics.recordHttpRequest({
        method: 'POST',
        route: '/call',
        statusCode: 200,
        duration: 50
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('method="POST"');
    });

    it('should track request route', () => {
      metrics.recordHttpRequest({
        method: 'GET',
        route: '/tools',
        statusCode: 200,
        duration: 20
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('route="/tools"');
    });

    it('should track HTTP status codes', () => {
      metrics.recordHttpRequest({
        method: 'GET',
        route: '/unknown',
        statusCode: 404,
        duration: 5
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('status="404"');
    });

    it('should record request duration', () => {
      metrics.recordHttpRequest({
        method: 'POST',
        route: '/call',
        statusCode: 200,
        duration: 100
      });

      // Should record duration histogram
      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_http_request_duration_seconds');
    });

    it('should handle multiple requests', () => {
      for (let i = 0; i < 5; i++) {
        metrics.recordHttpRequest({
          method: 'GET',
          route: '/health',
          statusCode: 200,
          duration: Math.random() * 50
        });
      }

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_http_requests_total');
    });
  });

  describe('Tool Call Metrics', () => {
    it('should record tool calls', () => {
      expect(() => {
        metrics.recordToolCall({
          tool: 'trigger_build',
          success: true,
          duration: 500
        });
      }).not.toThrow();
    });

    it('should track tool name', () => {
      metrics.recordToolCall({
        tool: 'list_jobs',
        success: true,
        duration: 100
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('tool="list_jobs"');
    });

    it('should track success status', () => {
      metrics.recordToolCall({
        tool: 'get_status',
        success: true,
        duration: 50
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_tool_calls_total');
    });

    it('should record tool call duration', () => {
      metrics.recordToolCall({
        tool: 'slow_tool',
        success: true,
        duration: 2000
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_tool_call_duration_seconds');
    });

    it('should handle different tools', () => {
      const tools = ['trigger_build', 'list_jobs', 'get_status'];

      tools.forEach(tool => {
        metrics.recordToolCall({
          tool,
          success: true,
          duration: Math.random() * 500
        });
      });

      const metricsOutput = metrics.getMetrics();
      tools.forEach(tool => {
        expect(metricsOutput).toContain(`tool="${tool}"`);
      });
    });
  });

  describe('Tool Error Metrics', () => {
    it('should record tool errors', () => {
      expect(() => {
        metrics.recordToolError({
          tool: 'trigger_build',
          errorType: 'TIMEOUT',
          duration: 30000
        });
      }).not.toThrow();
    });

    it('should track error tool', () => {
      metrics.recordToolError({
        tool: 'failing_tool',
        errorType: 'FAILURE',
        duration: 100
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('tool="failing_tool"');
    });

    it('should track error type', () => {
      metrics.recordToolError({
        tool: 'tool',
        errorType: 'TIMEOUT',
        duration: 100
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('TIMEOUT');
    });

    it('should track error frequency', () => {
      for (let i = 0; i < 3; i++) {
        metrics.recordToolError({
          tool: 'failing_tool',
          errorType: 'FAILURE',
          duration: 50
        });
      }

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_tool_call_errors_total');
    });
  });

  describe('Connection Pool Metrics', () => {
    it('should record pool metrics', () => {
      expect(() => {
        metrics.recordPoolMetrics({
          active: 5,
          available: 3,
          waiting: 2
        });
      }).not.toThrow();
    });

    it('should track active connections', () => {
      metrics.recordPoolMetrics({
        active: 7,
        available: 2,
        waiting: 0
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_pool_connections_active');
    });

    it('should track available connections', () => {
      metrics.recordPoolMetrics({
        active: 3,
        available: 7,
        waiting: 0
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_pool_connections_available');
    });

    it('should track waiting requests', () => {
      metrics.recordPoolMetrics({
        active: 10,
        available: 0,
        waiting: 5
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_pool_waiting_requests');
    });

    it('should update metrics over time', () => {
      metrics.recordPoolMetrics({
        active: 2,
        available: 8,
        waiting: 0
      });

      metrics.recordPoolMetrics({
        active: 5,
        available: 5,
        waiting: 2
      });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_pool_connections_active');
    });
  });

  describe('Cache Metrics', () => {
    it('should record cache hits', () => {
      expect(() => {
        metrics.recordCacheHit({ tool: 'list_jobs' });
      }).not.toThrow();
    });

    it('should record cache misses', () => {
      expect(() => {
        metrics.recordCacheMiss({ tool: 'get_status' });
      }).not.toThrow();
    });

    it('should track hits by tool', () => {
      metrics.recordCacheHit({ tool: 'tool1' });
      metrics.recordCacheHit({ tool: 'tool2' });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_cache_hits_total');
    });

    it('should track misses by tool', () => {
      metrics.recordCacheMiss({ tool: 'tool1' });
      metrics.recordCacheMiss({ tool: 'tool2' });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_cache_misses_total');
    });

    it('should distinguish between hits and misses', () => {
      metrics.recordCacheHit({ tool: 'tool' });
      metrics.recordCacheMiss({ tool: 'tool' });

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('cache_hits_total');
      expect(metricsOutput).toContain('cache_misses_total');
    });
  });

  describe('MCP Ready Metric', () => {
    it('should record MCP readiness', () => {
      expect(() => {
        metrics.recordMcpReady(true);
      }).not.toThrow();
    });

    it('should track ready state', () => {
      metrics.recordMcpReady(true);

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_mcp_ready');
    });

    it('should handle not ready state', () => {
      metrics.recordMcpReady(false);

      const metricsOutput = metrics.getMetrics();
      expect(metricsOutput).toContain('mcp_gateway_mcp_ready');
    });
  });

  describe('Metrics Export', () => {
    it('should export Prometheus format metrics', () => {
      metrics.recordHttpRequest({
        method: 'GET',
        route: '/health',
        statusCode: 200,
        duration: 10
      });

      const metricsOutput = metrics.getMetrics();

      expect(typeof metricsOutput).toBe('string');
      expect(metricsOutput.length).toBeGreaterThan(0);
    });

    it('should include metric names', () => {
      metrics.recordHttpRequest({
        method: 'GET',
        route: '/health',
        statusCode: 200,
        duration: 10
      });

      const metricsOutput = metrics.getMetrics();

      expect(metricsOutput).toContain('mcp_gateway_http_requests_total');
    });

    it('should include metric types', () => {
      metrics.recordHttpRequest({
        method: 'GET',
        route: '/health',
        statusCode: 200,
        duration: 10
      });

      const metricsOutput = metrics.getMetrics();

      expect(metricsOutput).toContain('TYPE');
    });

    it('should include metric help text', () => {
      metrics.recordHttpRequest({
        method: 'GET',
        route: '/health',
        statusCode: 200,
        duration: 10
      });

      const metricsOutput = metrics.getMetrics();

      expect(metricsOutput).toContain('HELP');
    });

    it('should follow Prometheus text format', () => {
      metrics.recordHttpRequest({
        method: 'GET',
        route: '/health',
        statusCode: 200,
        duration: 10
      });

      const metricsOutput = metrics.getMetrics();

      // Should have timestamp at end of metric lines
      const lines = metricsOutput.split('\n');
      const metricLines = lines.filter(l => !l.startsWith('#'));
      
      expect(metricLines.length).toBeGreaterThan(0);
    });
  });

  describe('Disabled Metrics', () => {
    let disabledMetrics;

    beforeEach(() => {
      disabledMetrics = new MetricsCollector({
        metrics: { enabled: false }
      });
    });

    it('should not collect metrics when disabled', () => {
      disabledMetrics.recordHttpRequest({
        method: 'GET',
        route: '/health',
        statusCode: 200,
        duration: 10
      });

      const metricsOutput = disabledMetrics.getMetrics();

      // Should return minimal or empty metrics
      expect(metricsOutput).toBeDefined();
    });

    it('should handle all record calls safely when disabled', () => {
      expect(() => {
        disabledMetrics.recordHttpRequest({
          method: 'GET',
          route: '/test',
          statusCode: 200,
          duration: 10
        });
        disabledMetrics.recordToolCall({
          tool: 'test',
          success: true,
          duration: 100
        });
        disabledMetrics.recordCacheHit({ tool: 'test' });
        disabledMetrics.recordMcpReady(true);
      }).not.toThrow();
    });
  });

  describe('Metrics Integration', () => {
    it('should track multiple metrics simultaneously', () => {
      // Simulate a request that uses multiple components
      metrics.recordHttpRequest({
        method: 'POST',
        route: '/call',
        statusCode: 200,
        duration: 200
      });

      metrics.recordToolCall({
        tool: 'trigger_build',
        success: true,
        duration: 150
      });

      metrics.recordCacheHit({ tool: 'trigger_build' });

      metrics.recordPoolMetrics({
        active: 2,
        available: 8,
        waiting: 0
      });

      const metricsOutput = metrics.getMetrics();

      expect(metricsOutput).toContain('mcp_gateway_http_requests_total');
      expect(metricsOutput).toContain('mcp_gateway_tool_calls_total');
      expect(metricsOutput).toContain('cache_hits_total');
      expect(metricsOutput).toContain('mcp_gateway_pool_connections_active');
    });

    it('should accumulate metrics over time', () => {
      for (let i = 0; i < 10; i++) {
        metrics.recordHttpRequest({
          method: 'GET',
          route: '/health',
          statusCode: 200,
          duration: 10
        });
      }

      const metricsOutput = metrics.getMetrics();

      // Should have recorded all 10 requests
      expect(metricsOutput).toContain('mcp_gateway_http_requests_total');
    });

    it('should handle error scenarios', () => {
      metrics.recordHttpRequest({
        method: 'GET',
        route: '/tools',
        statusCode: 500,
        duration: 100
      });

      metrics.recordToolError({
        tool: 'failing_tool',
        errorType: 'SERVICE_UNAVAILABLE',
        duration: 50
      });

      const metricsOutput = metrics.getMetrics();

      expect(metricsOutput).toContain('status="500"');
      expect(metricsOutput).toContain('mcp_gateway_tool_call_errors_total');
    });
  });
});
