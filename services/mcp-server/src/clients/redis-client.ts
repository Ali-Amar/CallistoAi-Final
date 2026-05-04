import Redis from 'ioredis';
import { logger } from '../utils/logger.js';

/**
 * Redis Client Wrapper for MCP Server
 * Wraps Redis operations for caching and status tracking
 */

export interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db?: number;
}

export interface CachedBuildResult {
  service: string;
  branch: string;
  commit: string;
  status: string;
  buildNumber: number;
  timestamp: number;
  artifacts?: string[];
}

export class RedisClient {
  private client: Redis;
  private config: RedisConfig;

  constructor(config: RedisConfig) {
    this.config = config;
    
    const redisOptions: any = {
      host: config.host,
      port: config.port,
      db: config.db || 0,
      retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      }
    };
    
    if (config.password) {
      redisOptions.password = config.password;
    }
    
    this.client = new Redis(redisOptions);

    this.client.on('error', (error) => {
      logger.error('Redis client error:', error.message);
    });

    this.client.on('connect', () => {
      logger.info('Connected to Redis');
    });
  }

  async checkBuildCache(service: string, branch: string, commit?: string): Promise<CachedBuildResult | null> {
    try {
      const key = commit 
        ? `build:${service}:${branch}:${commit}`
        : `build:${service}:${branch}:latest`;

      const cached = await this.client.get(key);
      
      if (!cached) {
        return null;
      }

      return JSON.parse(cached);
    } catch (error: any) {
      logger.error(`Failed to check build cache for ${service}/${branch}:`, error.message);
      throw new Error(`Failed to check build cache: ${error.message}`);
    }
  }

  async cacheBuildResult(result: CachedBuildResult, ttl: number = 86400): Promise<void> {
    try {
      const key = `build:${result.service}:${result.branch}:${result.commit}`;
      const latestKey = `build:${result.service}:${result.branch}:latest`;

      await Promise.all([
        this.client.setex(key, ttl, JSON.stringify(result)),
        this.client.setex(latestKey, ttl, JSON.stringify(result))
      ]);

      logger.info(`Cached build result for ${result.service}/${result.branch}`);
    } catch (error: any) {
      logger.error('Failed to cache build result:', error.message);
      throw new Error(`Failed to cache build result: ${error.message}`);
    }
  }

  async getTaskStatus(taskId: string): Promise<any | null> {
    try {
      const status = await this.client.get(`task:${taskId}`);
      return status ? JSON.parse(status) : null;
    } catch (error: any) {
      logger.error(`Failed to get task status for ${taskId}:`, error.message);
      throw new Error(`Failed to get task status: ${error.message}`);
    }
  }

  async setTaskStatus(taskId: string, status: any, ttl: number = 3600): Promise<void> {
    try {
      await this.client.setex(`task:${taskId}`, ttl, JSON.stringify(status));
      logger.info(`Set task status for ${taskId}`);
    } catch (error: any) {
      logger.error(`Failed to set task status for ${taskId}:`, error.message);
      throw new Error(`Failed to set task status: ${error.message}`);
    }
  }

  async invalidateCache(service: string, branch?: string): Promise<number> {
    try {
      const pattern = branch 
        ? `build:${service}:${branch}:*`
        : `build:${service}:*`;

      const keys = await this.client.keys(pattern);
      
      if (keys.length === 0) {
        return 0;
      }

      const deleted = await this.client.del(...keys);
      logger.info(`Invalidated ${deleted} cache entries for ${service}${branch ? `/${branch}` : ''}`);
      
      return deleted;
    } catch (error: any) {
      logger.error(`Failed to invalidate cache for ${service}:`, error.message);
      throw new Error(`Failed to invalidate cache: ${error.message}`);
    }
  }

  async getCacheStatistics(pattern: string = '*'): Promise<{
    totalKeys: number;
    memory: string;
    hitRate?: number;
  }> {
    try {
      const keys = await this.client.keys(pattern);
      const info = await this.client.info('memory');
      
      const memoryMatch = info.match(/used_memory_human:(.+)/);
      const memory = memoryMatch && memoryMatch[1] ? memoryMatch[1].trim() : 'unknown';

      return {
        totalKeys: keys.length,
        memory
      };
    } catch (error: any) {
      logger.error('Failed to get cache statistics:', error.message);
      throw new Error(`Failed to get cache statistics: ${error.message}`);
    }
  }

  async close(): Promise<void> {
    await this.client.quit();
    logger.info('Redis connection closed');
  }
}

export function createRedisClient(config: RedisConfig): RedisClient {
  return new RedisClient(config);
}
