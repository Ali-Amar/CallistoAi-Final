/**
 * Caching Layer for MCP Gateway
 * 
 * Provides Redis-backed caching for MCP tool results to improve
 * performance and reduce redundant tool calls
 */

import redis from 'redis';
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

export class CacheManager {
  constructor() {
    this.client = null;
    this.enabled = config.cache.enabled;
    this.stats = {
      hits: 0,
      misses: 0,
      errors: 0,
      sets: 0
    };
  }

  async initialize() {
    if (!this.enabled) {
      logger.info('Caching disabled');
      return;
    }

    try {
      this.client = redis.createClient({
        url: config.cache.url,
        socket: {
          reconnectStrategy: (retries) => {
            if (retries > 10) {
              logger.error('Max Redis reconnection attempts reached');
              return new Error('Redis connection failed');
            }
            return retries * 50;
          }
        }
      });

      this.client.on('error', (err) => {
        logger.error('Redis error:', err);
        this.stats.errors++;
      });

      this.client.on('connect', () => {
        logger.info('Redis cache connected');
      });

      this.client.on('disconnect', () => {
        logger.warn('Redis cache disconnected');
      });

      await this.client.connect();
      logger.info(`Cache initialized (Redis: ${config.cache.url})`);
    } catch (error) {
      logger.error('Failed to initialize cache:', error);
      this.enabled = false;
    }
  }

  /**
   * Generate cache key for a request
   */
  generateKey(toolName, args) {
    const sortedArgs = Object.keys(args)
      .sort()
      .reduce((result, key) => {
        result[key] = args[key];
        return result;
      }, {});

    return `mcp:${toolName}:${JSON.stringify(sortedArgs)}`;
  }

  /**
   * Check if tool result is cacheable
   */
  isCacheable(toolName) {
    if (!this.enabled || !this.client) {
      return false;
    }

    const category = toolName.split('_')[0];
    
    // Cache read-only operations
    if (toolName.startsWith('list_') || toolName.startsWith('get_') || 
        toolName.startsWith('query_') || toolName.startsWith('search_')) {
      return true;
    }

    // Don't cache mutations
    if (toolName.startsWith('create_') || toolName.startsWith('update_') ||
        toolName.startsWith('delete_') || toolName.startsWith('publish_')) {
      return false;
    }

    return config.cache.cacheable[toolName] === true;
  }

  /**
   * Get cached result
   */
  async get(toolName, args) {
    if (!this.isCacheable(toolName)) {
      return null;
    }

    try {
      const key = this.generateKey(toolName, args);
      const cached = await this.client.get(key);

      if (cached) {
        this.stats.hits++;
        logger.debug(`Cache hit for ${toolName}`);
        return JSON.parse(cached);
      }

      this.stats.misses++;
      return null;
    } catch (error) {
      logger.error('Cache get error:', error);
      this.stats.errors++;
      return null;
    }
  }

  /**
   * Set cached result
   */
  async set(toolName, args, result, ttl = null) {
    if (!this.isCacheable(toolName)) {
      return;
    }

    try {
      const key = this.generateKey(toolName, args);
      const ttlSeconds = ttl || config.cache.defaultTtl;

      await this.client.setEx(
        key,
        ttlSeconds,
        JSON.stringify(result)
      );

      this.stats.sets++;
      logger.debug(`Cached result for ${toolName} (TTL: ${ttlSeconds}s)`);
    } catch (error) {
      logger.error('Cache set error:', error);
      this.stats.errors++;
    }
  }

  /**
   * Invalidate cache for a tool
   */
  async invalidate(toolName, args = null) {
    if (!this.enabled || !this.client) {
      return;
    }

    try {
      if (args) {
        // Invalidate specific cache entry
        const key = this.generateKey(toolName, args);
        await this.client.del(key);
      } else {
        // Invalidate all entries for this tool
        const pattern = `mcp:${toolName}:*`;
        const keys = await this.client.keys(pattern);
        if (keys.length > 0) {
          await this.client.del(keys);
        }
      }

      logger.info(`Invalidated cache for ${toolName}`);
    } catch (error) {
      logger.error('Cache invalidation error:', error);
      this.stats.errors++;
    }
  }

  /**
   * Clear all cache
   */
  async clear() {
    if (!this.enabled || !this.client) {
      return;
    }

    try {
      const pattern = 'mcp:*';
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(keys);
      }
      logger.info(`Cleared ${keys.length} cache entries`);
    } catch (error) {
      logger.error('Cache clear error:', error);
      this.stats.errors++;
    }
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const total = this.stats.hits + this.stats.misses;
    const hitRate = total > 0 ? (this.stats.hits / total * 100).toFixed(2) : 0;

    return {
      enabled: this.enabled,
      connected: this.client ? this.client.isOpen : false,
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate: `${hitRate}%`,
      sets: this.stats.sets,
      errors: this.stats.errors
    };
  }

  /**
   * Shutdown cache manager
   */
  async shutdown() {
    if (this.client) {
      try {
        await this.client.disconnect();
        logger.info('Cache manager shut down');
      } catch (error) {
        logger.error('Error shutting down cache manager:', error);
      }
    }
  }
}

export const cacheManager = new CacheManager();
export default cacheManager;
