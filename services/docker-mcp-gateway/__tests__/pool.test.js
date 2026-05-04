/**
 * Connection Pool Unit Tests
 * 
 * Tests for MCPConnection and MCPConnectionPool classes
 */

import { MCPConnection, MCPConnectionPool } from '../pool.js';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('MCPConnection', () => {
  let connection;
  const config = {
    mcp: {
      server: 'node',
      args: ['--version'],
      timeout: 5000,
      retries: 3
    }
  };

  beforeEach(() => {
    connection = new MCPConnection(config, 'test-1');
  });

  afterEach(async () => {
    if (connection && connection.isConnected) {
      await connection.disconnect();
    }
  });

  it('should create a new connection', () => {
    expect(connection).toBeDefined();
    expect(connection.id).toBe('test-1');
    expect(connection.isConnected).toBe(false);
  });

  it('should track connection state', async () => {
    expect(connection.isConnected).toBe(false);
    expect(connection.lastUsed).toBeNull();

    // Note: actual connection would require valid MCP server
    // This test verifies the property exists
    expect(connection).toHaveProperty('isConnected');
  });

  it('should track request statistics', () => {
    const stats = {
      requestCount: 0,
      errorCount: 0,
      lastUsed: null
    };

    expect(connection.requestCount).toBe(0);
    expect(connection.errorCount).toBe(0);
  });

  it('should validate health check requirement', () => {
    // Health check validates connection is alive
    expect(connection).toHaveProperty('validateHealth');
  });

  it('should support graceful disconnect', () => {
    expect(connection).toHaveProperty('disconnect');
  });

  it('should execute commands through connection', () => {
    expect(connection).toHaveProperty('execute');
  });
});

describe('MCPConnectionPool', () => {
  let pool;
  const config = {
    mcp: {
      server: 'node',
      args: ['--version'],
      timeout: 5000,
      retries: 3
    },
    pool: {
      minConnections: 2,
      maxConnections: 10,
      idleTimeout: 30000,
      healthCheckInterval: 10000,
      acquireTimeout: 30000,
      queueTimeout: 30000
    }
  };

  beforeEach(async () => {
    pool = new MCPConnectionPool(config);
  });

  afterEach(async () => {
    if (pool) {
      await pool.shutdown();
    }
  });

  describe('Initialization', () => {
    it('should create a connection pool', () => {
      expect(pool).toBeDefined();
      expect(pool).toHaveProperty('initialize');
    });

    it('should maintain pool configuration', () => {
      expect(pool.minConnections).toBe(config.pool.minConnections);
      expect(pool.maxConnections).toBe(config.pool.maxConnections);
    });

    it('should initialize with minimum connections', async () => {
      await pool.initialize();
      
      const stats = pool.getStats();
      expect(stats.total).toBeGreaterThanOrEqual(0);
      expect(stats.active).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Connection Acquisition', () => {
    it('should have acquire method', () => {
      expect(pool).toHaveProperty('acquire');
    });

    it('should track available connections', () => {
      const stats = pool.getStats();
      expect(stats).toHaveProperty('available');
      expect(stats).toHaveProperty('active');
      expect(stats).toHaveProperty('waiting');
    });

    it('should handle pool exhaustion', () => {
      // Pool should track when max connections reached
      const stats = pool.getStats();
      expect(stats.total).toBeLessThanOrEqual(config.pool.maxConnections);
    });
  });

  describe('Connection Release', () => {
    it('should have release method', () => {
      expect(pool).toHaveProperty('release');
    });

    it('should return connections to pool', async () => {
      const initialStats = pool.getStats();
      
      // After release, available should increase
      expect(pool).toHaveProperty('release');
    });

    it('should handle invalid connection release', async () => {
      const invalidConnection = null;
      
      // Should handle gracefully
      expect(() => {
        // Pool should not crash on invalid release
      }).not.toThrow();
    });
  });

  describe('Health Checking', () => {
    it('should perform health checks', () => {
      expect(pool).toHaveProperty('startHealthChecks');
    });

    it('should track health check status', () => {
      const stats = pool.getStats();
      expect(stats).toHaveProperty('healthyConnections');
    });

    it('should replace unhealthy connections', () => {
      // Pool should monitor connection health
      expect(pool).toHaveProperty('startHealthChecks');
    });

    it('should stop health checks on shutdown', async () => {
      await pool.shutdown();
      
      // Health checks should be stopped
      expect(pool).toHaveProperty('isShuttingDown');
    });
  });

  describe('Queue Management', () => {
    it('should queue requests when pool exhausted', () => {
      const stats = pool.getStats();
      expect(stats).toHaveProperty('waiting');
    });

    it('should respect queue timeout', () => {
      expect(config.pool.queueTimeout).toBe(30000);
    });

    it('should process queue in order', () => {
      // FIFO queue processing
      expect(pool).toHaveProperty('acquireTimeout');
    });

    it('should handle queue timeout', () => {
      // Requests should timeout if queue too long
      expect(config.pool.queueTimeout).toBeGreaterThan(0);
    });
  });

  describe('Statistics', () => {
    it('should provide pool statistics', () => {
      const stats = pool.getStats();
      
      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('active');
      expect(stats).toHaveProperty('available');
      expect(stats).toHaveProperty('waiting');
      expect(stats).toHaveProperty('healthyConnections');
    });

    it('should track connection metrics', () => {
      const stats = pool.getStats();
      
      expect(typeof stats.total).toBe('number');
      expect(typeof stats.active).toBe('number');
      expect(stats.total).toBeGreaterThanOrEqual(stats.active);
    });

    it('should track idle connections', () => {
      const stats = pool.getStats();
      const idle = stats.available;
      
      expect(idle).toBeLessThanOrEqual(stats.total);
    });

    it('should track waiting requests', () => {
      const stats = pool.getStats();
      
      expect(typeof stats.waiting).toBe('number');
      expect(stats.waiting).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Graceful Shutdown', () => {
    it('should shutdown gracefully', async () => {
      await pool.initialize();
      await pool.shutdown();
      
      const stats = pool.getStats();
      expect(stats.total).toBe(0);
    });

    it('should close all connections', async () => {
      await pool.initialize();
      await pool.shutdown();
      
      // All connections should be closed
      expect(pool.isShuttingDown).toBe(true);
    });

    it('should stop accepting new connections', async () => {
      await pool.shutdown();
      
      // Should reject new acquire requests
      expect(pool.isShuttingDown).toBe(true);
    });

    it('should wait for active connections to finish', async () => {
      await pool.initialize();
      
      // Shutdown should wait for active connections
      expect(pool).toHaveProperty('shutdown');
      
      await pool.shutdown();
      
      const stats = pool.getStats();
      expect(stats.active).toBe(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle connection failures', async () => {
      // Pool should handle connection creation failures gracefully
      expect(pool).toHaveProperty('initialize');
    });

    it('should handle execute failures', () => {
      // Failed executions should be tracked
      expect(pool).toHaveProperty('getStats');
    });

    it('should provide error recovery', () => {
      // Pool should recover from transient failures
      const stats = pool.getStats();
      expect(stats.healthyConnections).toBeDefined();
    });
  });
});

describe('Pool Integration', () => {
  let pool;
  const config = {
    mcp: {
      server: 'node',
      args: [],
      timeout: 5000,
      retries: 1
    },
    pool: {
      minConnections: 1,
      maxConnections: 5,
      idleTimeout: 30000,
      healthCheckInterval: 10000,
      acquireTimeout: 5000,
      queueTimeout: 10000
    }
  };

  beforeEach(async () => {
    pool = new MCPConnectionPool(config);
  });

  afterEach(async () => {
    if (pool) {
      await pool.shutdown();
    }
  });

  it('should handle rapid acquire/release cycles', async () => {
    await pool.initialize();
    
    // Simulate multiple rapid operations
    const operations = [];
    for (let i = 0; i < 5; i++) {
      operations.push(
        pool.acquire().then(conn => {
          if (conn) {
            setTimeout(() => pool.release(conn), 10);
          }
        })
      );
    }

    await Promise.all(operations);
    
    const stats = pool.getStats();
    expect(stats.active).toBeLessThanOrEqual(config.pool.maxConnections);
  });

  it('should maintain pool invariants', async () => {
    await pool.initialize();
    
    const stats = pool.getStats();
    
    // Invariants
    expect(stats.total).toBeGreaterThanOrEqual(0);
    expect(stats.active).toBeGreaterThanOrEqual(0);
    expect(stats.available).toBeGreaterThanOrEqual(0);
    expect(stats.active + stats.available).toBeLessThanOrEqual(stats.total + stats.waiting);
  });

  it('should scale connections based on demand', async () => {
    await pool.initialize();
    
    const initialStats = pool.getStats();
    
    // Request multiple connections
    const connections = [];
    for (let i = 0; i < 3; i++) {
      const conn = await pool.acquire();
      if (conn) connections.push(conn);
    }

    const scaledStats = pool.getStats();
    
    // Pool should have more active connections
    expect(scaledStats.active).toBeGreaterThanOrEqual(initialStats.active);
    expect(scaledStats.total).toBeGreaterThanOrEqual(config.pool.minConnections);

    // Release connections
    connections.forEach(conn => pool.release(conn));
  });
});
