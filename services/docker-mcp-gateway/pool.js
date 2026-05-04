/**
 * MCP Server Connection Pool
 * 
 * Manages a pool of connections to MCP servers to improve performance
 * and enable concurrent tool execution
 */

import { EventEmitter } from 'events';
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

class MCPConnection extends EventEmitter {
  constructor(id, createConnection) {
    super();
    this.id = id;
    this.createConnection = createConnection;
    this.connection = null;
    this.isActive = false;
    this.lastUsedTime = null;
    this.requestCount = 0;
    this.errorCount = 0;
  }

  async connect() {
    try {
      this.connection = await this.createConnection();
      this.isActive = true;
      this.errorCount = 0;
      logger.debug(`Connection ${this.id} established`);
    } catch (error) {
      this.isActive = false;
      this.errorCount++;
      logger.error(`Failed to establish connection ${this.id}:`, error);
      throw error;
    }
  }

  async disconnect() {
    if (this.connection) {
      try {
        // Connection cleanup handled by child process
        this.connection.kill?.();
        this.isActive = false;
        logger.debug(`Connection ${this.id} closed`);
      } catch (error) {
        logger.error(`Error closing connection ${this.id}:`, error);
      }
    }
  }

  async validateHealth() {
    if (!this.isActive) {
      return false;
    }

    try {
      // Ping MCP server
      const result = await this.execute({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/list',
        params: {}
      });
      
      return result && !result.error;
    } catch (error) {
      logger.warn(`Connection ${this.id} health check failed:`, error);
      this.isActive = false;
      return false;
    }
  }

  async execute(request) {
    if (!this.isActive) {
      throw new Error(`Connection ${this.id} is not active`);
    }

    this.lastUsedTime = Date.now();
    this.requestCount++;

    return new Promise((resolve, reject) => {
      if (!this.connection?.stdin) {
        reject(new Error('Connection not properly initialized'));
        return;
      }

      const timeout = setTimeout(() => {
        reject(new Error(`Request timeout on connection ${this.id}`));
      }, config.mcp.callTimeout);

      const dataHandler = (data) => {
        try {
          const response = JSON.parse(data.toString());
          clearTimeout(timeout);
          this.connection.stdout.removeListener('data', dataHandler);
          resolve(response);
        } catch (e) {
          // Not complete JSON, keep waiting
        }
      };

      this.connection.stdout.once('data', dataHandler);

      this.connection.stdin.write(
        JSON.stringify(request) + '\n',
        (err) => {
          if (err) {
            clearTimeout(timeout);
            reject(err);
          }
        }
      );
    });
  }

  isIdle() {
    return !this.lastUsedTime || 
           (Date.now() - this.lastUsedTime) > config.pool.idleTimeout;
  }

  getStats() {
    return {
      id: this.id,
      active: this.isActive,
      idle: this.isIdle(),
      requestCount: this.requestCount,
      errorCount: this.errorCount,
      lastUsedTime: this.lastUsedTime,
      uptime: this.lastUsedTime ? Date.now() - this.lastUsedTime : 0
    };
  }
}

export class MCPConnectionPool extends EventEmitter {
  constructor(createConnection) {
    super();
    this.createConnection = createConnection;
    this.connections = new Map();
    this.availableConnections = [];
    this.waitingRequests = [];
    this.isShuttingDown = false;
    this.validationInterval = null;
  }

  async initialize() {
    logger.info(`Initializing MCP connection pool (min: ${config.pool.minConnections}, max: ${config.pool.maxConnections})`);

    // Create minimum connections
    for (let i = 0; i < config.pool.minConnections; i++) {
      const conn = new MCPConnection(i, this.createConnection);
      try {
        await conn.connect();
        this.connections.set(i, conn);
        this.availableConnections.push(conn);
      } catch (error) {
        logger.error(`Failed to create minimum connection ${i}:`, error);
        // Continue creating other connections
      }
    }

    if (this.availableConnections.length === 0) {
      throw new Error('Failed to create any MCP connections');
    }

    // Start health check interval
    this.startHealthCheck();

    logger.info(`MCP connection pool initialized with ${this.availableConnections.length} connections`);
  }

  async getConnection() {
    if (this.isShuttingDown) {
      throw new Error('Connection pool is shutting down');
    }

    // Return available connection
    if (this.availableConnections.length > 0) {
      return this.availableConnections.pop();
    }

    // Create new connection if under limit
    if (this.connections.size < config.pool.maxConnections) {
      const connId = this.connections.size;
      const conn = new MCPConnection(connId, this.createConnection);
      try {
        await conn.connect();
        this.connections.set(connId, conn);
        return conn;
      } catch (error) {
        logger.error(`Failed to create dynamic connection:`, error);
        throw error;
      }
    }

    // Wait for a connection to become available
    return new Promise((resolve, reject) => {
      this.waitingRequests.push({ resolve, reject });
      
      // Timeout if waiting too long
      const timeout = setTimeout(() => {
        const index = this.waitingRequests.findIndex(r => r.resolve === resolve);
        if (index >= 0) {
          this.waitingRequests.splice(index, 1);
        }
        reject(new Error('Timeout waiting for available connection'));
      }, config.mcp.callTimeout);
    });
  }

  releaseConnection(connection) {
    if (!connection || this.isShuttingDown) {
      return;
    }

    // Handle waiting requests
    if (this.waitingRequests.length > 0) {
      const { resolve } = this.waitingRequests.shift();
      resolve(connection);
    } else {
      // Return to pool
      this.availableConnections.push(connection);
    }
  }

  startHealthCheck() {
    this.validationInterval = setInterval(async () => {
      for (const [id, conn] of this.connections.entries()) {
        if (!await conn.validateHealth()) {
          logger.warn(`Unhealthy connection ${id}, reconnecting...`);
          try {
            await conn.disconnect();
            await conn.connect();
          } catch (error) {
            logger.error(`Failed to reconnect ${id}:`, error);
            this.connections.delete(id);
          }
        }
      }
    }, config.pool.validationInterval);
  }

  stopHealthCheck() {
    if (this.validationInterval) {
      clearInterval(this.validationInterval);
      this.validationInterval = null;
    }
  }

  async shutdown() {
    logger.info('Shutting down MCP connection pool...');
    this.isShuttingDown = true;

    this.stopHealthCheck();

    // Disconnect all connections
    const promises = Array.from(this.connections.values()).map(conn =>
      conn.disconnect().catch(err => logger.error('Error disconnecting:', err))
    );

    await Promise.all(promises);
    this.connections.clear();
    this.availableConnections = [];

    logger.info('MCP connection pool shut down complete');
  }

  getStats() {
    return {
      totalConnections: this.connections.size,
      availableConnections: this.availableConnections.length,
      waitingRequests: this.waitingRequests.length,
      connections: Array.from(this.connections.values()).map(c => c.getStats())
    };
  }
}

export default MCPConnectionPool;
