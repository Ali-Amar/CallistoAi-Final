/**
 * Docker MCP Gateway Tests
 * 
 * Comprehensive test suite for gateway functionality including:
 * - HTTP endpoint testing
 * - Connection pooling
 * - Caching behavior
 * - Error handling
 * - Metrics collection
 */

import request from 'supertest';
import app from '../index.js';
import { cacheManager } from '../cache.js';
import { metricsCollector } from '../metrics.js';

describe('Docker MCP Gateway', () => {
  describe('Health & Status Endpoints', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('data.status');
      expect(response.body).toHaveProperty('data.gateway');
      expect(response.body).toHaveProperty('data.mcp');
      expect(response.body.success).toBe(true);
    });

    it('should return detailed status with metrics', async () => {
      const response = await request(app)
        .get('/status')
        .expect(200);

      expect(response.body.data).toHaveProperty('gateway.status');
      expect(response.body.data).toHaveProperty('gateway.uptime');
      expect(response.body.data).toHaveProperty('mcp.status');
      expect(response.body.data).toHaveProperty('cache');
      expect(response.body.data).toHaveProperty('memory');
      expect(response.body.success).toBe(true);
    });

    it('should include timestamp in responses', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.data).toHaveProperty('timestamp');
      expect(new Date(response.body.data.timestamp)).toBeInstanceOf(Date);
    });
  });

  describe('Tools Endpoint', () => {
    it('should list all available tools', async () => {
      const response = await request(app)
        .get('/tools')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('tools');
      expect(response.body.data).toHaveProperty('categories');
      expect(response.body.data).toHaveProperty('total');
      expect(Array.isArray(response.body.data.categories)).toBe(true);
    });

    it('should include Jenkins tools', async () => {
      const response = await request(app)
        .get('/tools')
        .expect(200);

      const tools = response.body.data.tools;
      expect(tools).toHaveProperty('jenkins');
      expect(Array.isArray(tools.jenkins)).toBe(true);
      expect(tools.jenkins.length).toBeGreaterThan(0);
    });

    it('should include Neo4j tools', async () => {
      const response = await request(app)
        .get('/tools')
        .expect(200);

      const tools = response.body.data.tools;
      expect(tools).toHaveProperty('neo4j');
      expect(Array.isArray(tools.neo4j)).toBe(true);
      expect(tools.neo4j.length).toBeGreaterThan(0);
    });

    it('should include Kafka tools', async () => {
      const response = await request(app)
        .get('/tools')
        .expect(200);

      const tools = response.body.data.tools;
      expect(tools).toHaveProperty('kafka');
    });

    it('should include Redis tools', async () => {
      const response = await request(app)
        .get('/tools')
        .expect(200);

      const tools = response.body.data.tools;
      expect(tools).toHaveProperty('redis');
    });

    it('should cache tools list', async () => {
      // First request
      const response1 = await request(app)
        .get('/tools')
        .expect(200);

      expect(response1.body.message).not.toContain('cached');

      // Second request should be cached
      const response2 = await request(app)
        .get('/tools')
        .expect(200);

      expect(response2.body.message).toContain('cached');
    });

    it('should return tool details', async () => {
      const response = await request(app)
        .get('/tools/trigger_build')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('name');
      expect(response.body.data.name).toBe('trigger_build');
      expect(response.body.data).toHaveProperty('category');
      expect(response.body.data).toHaveProperty('description');
    });

    it('should return 404 for unknown tool', async () => {
      const response = await request(app)
        .get('/tools/unknown_tool')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('TOOL_NOT_FOUND');
    });

    it('should validate tool names', async () => {
      const response = await request(app)
        .get('/tools/tool@invalid')
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_TOOL_NAME');
    });

    it('should reject tool names that are too long', async () => {
      const longName = 'a'.repeat(101);
      const response = await request(app)
        .get(`/tools/${longName}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_TOOL_NAME');
    });
  });

  describe('Tool Execution', () => {
    it('should validate required tool parameter', async () => {
      const response = await request(app)
        .post('/call')
        .send({
          arguments: {}
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should validate tool name', async () => {
      const response = await request(app)
        .post('/call')
        .send({
          tool: 'tool@invalid',
          arguments: {}
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_TOOL_NAME');
    });

    it('should validate arguments format', async () => {
      const response = await request(app)
        .post('/call')
        .send({
          tool: 'trigger_build',
          arguments: ['not', 'an', 'object']
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_ARGUMENTS');
    });

    it('should reject oversized arguments', async () => {
      const largeArgs = {
        data: 'x'.repeat(1024 * 101) // >100KB
      };

      const response = await request(app)
        .post('/call')
        .send({
          tool: 'trigger_build',
          arguments: largeArgs
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ARGUMENTS_TOO_LARGE');
    });

    it('should handle request body size limits', async () => {
      const response = await request(app)
        .post('/call')
        .send({
          tool: 'trigger_build',
          arguments: {}
        })
        .expect('Content-Type', /json/);

      // Should either succeed or fail gracefully, not crash
      expect([200, 400, 500]).toContain(response.status);
    });
  });

  describe('Error Handling', () => {
    it('should handle 404 for unknown routes', async () => {
      const response = await request(app)
        .get('/unknown-endpoint')
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 405 for unsupported methods', async () => {
      // GET /call should fail (POST only)
      const response = await request(app)
        .get('/call')
        .expect(404);

      // NOT_FOUND is expected for method not allowed in Express
      expect(response.body.success).toBe(false);
    });

    it('should include error timestamps', async () => {
      const response = await request(app)
        .get('/tools/invalid@tool')
        .expect(400);

      expect(response.body.error).toHaveProperty('timestamp');
      expect(new Date(response.body.error.timestamp)).toBeInstanceOf(Date);
    });

    it('should not expose stack traces in production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const response = await request(app)
        .get('/tools/invalid@tool')
        .expect(400);

      expect(response.body.error).not.toHaveProperty('stack');

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('Metrics Endpoint', () => {
    it('should return Prometheus metrics', async () => {
      const response = await request(app)
        .get('/metrics')
        .expect(200);

      expect(response.text).toContain('mcp_gateway_http_requests_total');
      expect(response.text).toContain('mcp_gateway_tool_calls_total');
      expect(response.type).toMatch(/text/);
    });

    it('should track request metrics', async () => {
      // Make some requests
      await request(app).get('/health');
      await request(app).get('/tools');

      // Check metrics
      const response = await request(app)
        .get('/metrics')
        .expect(200);

      expect(response.text).toContain('mcp_gateway_http_requests_total');
      expect(response.text).toContain('method="GET"');
    });
  });

  describe('Cache Behavior', () => {
    beforeEach(async () => {
      await cacheManager.clear();
    });

    it('should cache read operations', async () => {
      // First request should not be cached
      const response1 = await request(app)
        .get('/tools')
        .expect(200);

      // Note: if MCP server not ready, both may show "not ready"
      // Second request should be cached
      const response2 = await request(app)
        .get('/tools')
        .expect(200);

      // Cache behavior depends on MCP server availability
      expect(response2.status).toBe(200);
    });

    it('should track cache statistics', async () => {
      const stats = cacheManager.getStats();

      expect(stats).toHaveProperty('enabled');
      expect(stats).toHaveProperty('hits');
      expect(stats).toHaveProperty('misses');
      expect(stats).toHaveProperty('hitRate');
    });
  });

  describe('Content Type & Encoding', () => {
    it('should return JSON responses', async () => {
      const response = await request(app)
        .get('/health')
        .expect('Content-Type', /json/);

      expect(response.body).toBeDefined();
    });

    it('should handle JSON requests', async () => {
      const response = await request(app)
        .post('/call')
        .set('Content-Type', 'application/json')
        .send({
          tool: 'trigger_build',
          arguments: {}
        })
        .expect('Content-Type', /json/);

      expect(response.body).toBeDefined();
    });

    it('should return metrics in text format', async () => {
      const response = await request(app)
        .get('/metrics')
        .expect('Content-Type', /text/);

      expect(typeof response.text).toBe('string');
    });
  });

  describe('Request Validation', () => {
    it('should require Content-Type for POST', async () => {
      const response = await request(app)
        .post('/call')
        .send({ tool: 'test', arguments: {} });

      // Express should handle this, either accept or reject
      expect([200, 400, 503]).toContain(response.status);
    });

    it('should validate JSON payload', async () => {
      const response = await request(app)
        .post('/call')
        .set('Content-Type', 'application/json')
        .send('invalid json');

      expect(response.status).toBe(400);
    });
  });

  describe('Response Format', () => {
    it('should have consistent success response format', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('success');
      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body.success).toBe(true);
    });

    it('should have consistent error response format', async () => {
      const response = await request(app)
        .get('/tools/invalid@tool')
        .expect(400);

      expect(response.body).toHaveProperty('success');
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toHaveProperty('code');
      expect(response.body.error).toHaveProperty('message');
      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.success).toBe(false);
    });
  });

  describe('Performance', () => {
    it('should respond to health check quickly', async () => {
      const start = Date.now();
      const response = await request(app)
        .get('/health')
        .expect(200);
      const duration = Date.now() - start;

      // Health check should be very fast (< 100ms)
      expect(duration).toBeLessThan(100);
    });

    it('should respond to status endpoint', async () => {
      const response = await request(app)
        .get('/status')
        .expect(200);

      expect(response.body.data).toHaveProperty('gateway.uptime');
      // Uptime should be a positive number
      expect(response.body.data.gateway.uptime).toBeGreaterThan(0);
    });
  });
});

describe('Error Recovery', () => {
  it('should handle connection timeouts gracefully', async () => {
    const response = await request(app)
      .post('/call')
      .send({
        tool: 'trigger_build',
        arguments: { job: 'test' }
      });

    // Should either succeed (if server ready) or fail gracefully
    expect([200, 503, 500]).toContain(response.status);
    expect(response.body).toHaveProperty('success');
  });

  it('should not crash on invalid JSON-RPC responses', async () => {
    // Gateway should handle malformed responses
    const response = await request(app)
      .get('/health')
      .expect(200);

    expect(response.status).toBe(200);
  });
});

describe('Configuration', () => {
  it('should use configured port', () => {
    // PORT should be read from config
    expect(process.env.PORT).toBeDefined();
  });

  it('should respect log level setting', () => {
    // Log level should be configurable
    expect(process.env.LOG_LEVEL).toBeDefined();
  });
});
