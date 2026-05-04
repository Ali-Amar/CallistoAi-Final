import Redis from 'ioredis';
import { config } from '../config/config.js';
import { logger } from '../utils/logger.js';

export interface BuildCache {
  taskId: string;
  buildNumber: number;
  status: string;
  result?: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export class RedisService {
  private client: Redis;
  private isConnected = false;

  constructor() {
    this.client = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db,
      lazyConnect: true,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: 3,
    });

    this.client.on('connect', () => {
      this.isConnected = true;
      logger.info('Redis connected successfully');
    });

    this.client.on('error', (error) => {
      logger.error('Redis connection error', error);
      this.isConnected = false;
    });

    this.client.on('close', () => {
      this.isConnected = false;
      logger.warn('Redis connection closed');
    });
  }

  /**
   * Cache build result
   */
  async cacheBuildResult(taskId: string, buildData: BuildCache, ttl: number = 86400): Promise<void> {
    try {
      const key = `build:${taskId}`;
      await this.client.setex(key, ttl, JSON.stringify(buildData));
      logger.debug(`Cached build result for task ${taskId}`);
    } catch (error) {
      logger.error(`Failed to cache build result for ${taskId}`, error);
      throw error;
    }
  }

  /**
   * Get cached build result
   */
  async getCachedBuild(taskId: string): Promise<BuildCache | null> {
    try {
      const key = `build:${taskId}`;
      const data = await this.client.get(key);
      
      if (!data) {
        return null;
      }

      return JSON.parse(data) as BuildCache;
    } catch (error) {
      logger.error(`Failed to get cached build for ${taskId}`, error);
      return null;
    }
  }

  /**
   * Store agent decision
   */
  async storeAgentDecision(
    taskId: string,
    decision: any,
    ttl: number = 3600
  ): Promise<void> {
    try {
      const key = `agent:decision:${taskId}`;
      await this.client.setex(key, ttl, JSON.stringify(decision));
      logger.debug(`Stored agent decision for task ${taskId}`);
    } catch (error) {
      logger.error(`Failed to store agent decision for ${taskId}`, error);
      throw error;
    }
  }

  /**
   * Get agent decision
   */
  async getAgentDecision(taskId: string): Promise<any | null> {
    try {
      const key = `agent:decision:${taskId}`;
      const data = await this.client.get(key);
      
      if (!data) {
        return null;
      }

      return JSON.parse(data);
    } catch (error) {
      logger.error(`Failed to get agent decision for ${taskId}`, error);
      return null;
    }
  }

  /**
   * Set key-value with TTL
   */
  async set(key: string, value: string, ttl?: number): Promise<void> {
    try {
      if (ttl) {
        await this.client.setex(key, ttl, value);
      } else {
        await this.client.set(key, value);
      }
    } catch (error) {
      logger.error(`Failed to set key ${key}`, error);
      throw error;
    }
  }

  /**
   * Get value by key
   */
  async get(key: string): Promise<string | null> {
    try {
      return await this.client.get(key);
    } catch (error) {
      logger.error(`Failed to get key ${key}`, error);
      return null;
    }
  }

  /**
   * Delete key
   */
  async delete(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      logger.error(`Failed to delete key ${key}`, error);
      throw error;
    }
  }

  /**
   * Check if connected
   */
  connected(): boolean {
    return this.isConnected;
  }

  /**
   * Disconnect Redis
   */
  async disconnect(): Promise<void> {
    await this.client.quit();
    logger.info('Redis disconnected');
  }
}

export const redisService = new RedisService();
