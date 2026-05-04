import { createClient, RedisClientType } from 'redis';
import { logger } from '../utils/logger.js';

export interface CacheConfig {
  host: string;
  port: number;
  password?: string;
  database?: number;
  keyPrefix?: string;
  ttl?: {
    buildCache: number;    // Build artifact cache TTL in seconds
    skipCache: number;     // Skip decision cache TTL in seconds
    statusCache: number;   // Build status cache TTL in seconds
  };
}

export interface BuildCacheEntry {
  commitHash: string;
  serviceName: string;
  environment: string;
  artifactHash: string;
  buildNumber: number;
  buildUrl: string;
  timestamp: number;
  parameters: Record<string, string>;
  result: 'SUCCESS' | 'FAILURE' | 'ABORTED' | 'UNSTABLE';
  duration: number;
}

export interface SkipDecision {
  shouldSkip: boolean;
  reason: string;
  artifactFound: boolean;
  cacheKey: string;
  cachedBuildNumber?: number;
  cachedBuildUrl?: string;
  confidence: number;
}

export class CacheClient {
  private client: RedisClientType;
  private config: CacheConfig;
  private isConnected: boolean = false;

  constructor(config: CacheConfig) {
    this.config = {
      keyPrefix: 'callisto:',
      ttl: {
        buildCache: 7 * 24 * 60 * 60,    // 7 days
        skipCache: 24 * 60 * 60,         // 24 hours
        statusCache: 60 * 60             // 1 hour
      },
      ...config
    };

    this.client = createClient({
      socket: {
        host: this.config.host,
        port: this.config.port
      },
      ...(this.config.password && { password: this.config.password }),
      database: this.config.database || 0
    });

    this.client.on('error', (error) => {
      logger.error('Redis client error', { error });
    });

    this.client.on('connect', () => {
      logger.info('Redis client connected');
    });

    this.client.on('disconnect', () => {
      logger.warn('Redis client disconnected');
      this.isConnected = false;
    });
  }

  async connect(): Promise<void> {
    try {
      await this.client.connect();
      this.isConnected = true;
      logger.info('Redis cache client connected successfully', {
        host: this.config.host,
        port: this.config.port,
        database: this.config.database
      });
    } catch (error) {
      logger.error('Failed to connect Redis cache client', { error });
      throw new Error(`Failed to connect to Redis: ${error}`);
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this.isConnected) {
        await this.client.disconnect();
        this.isConnected = false;
        logger.info('Redis cache client disconnected');
      }
    } catch (error) {
      logger.error('Error disconnecting Redis cache client', { error });
    }
  }

  private getKey(type: string, identifier: string): string {
    return `${this.config.keyPrefix}${type}:${identifier}`;
  }

  /**
   * Check if a build should be skipped based on cache
   */
  async shouldSkipBuild(
    serviceName: string,
    commitHash: string,
    environment: string,
    parameters: Record<string, string>
  ): Promise<SkipDecision> {
    if (!this.isConnected) {
      logger.warn('Redis not connected, cannot check skip cache');
      return {
        shouldSkip: false,
        reason: 'Cache unavailable',
        artifactFound: false,
        cacheKey: '',
        confidence: 0
      };
    }

    try {
      // Create cache key based on service, commit, environment, and parameters
      const paramHash = this.hashParameters(parameters);
      const cacheKey = this.getKey('build', `${serviceName}:${commitHash}:${environment}:${paramHash}`);

      const cachedEntry = await this.client.get(cacheKey);
      
      if (!cachedEntry) {
        logger.debug('No cached build found', { serviceName, commitHash, environment });
        return {
          shouldSkip: false,
          reason: 'No cached build found',
          artifactFound: false,
          cacheKey,
          confidence: 0
        };
      }

      const buildData: BuildCacheEntry = JSON.parse(cachedEntry);
      
      // Only skip if the previous build was successful
      if (buildData.result === 'SUCCESS') {
        logger.info('Found successful cached build, recommending skip', {
          serviceName,
          commitHash,
          cachedBuildNumber: buildData.buildNumber,
          cachedResult: buildData.result
        });

        return {
          shouldSkip: true,
          reason: 'Successful build already exists for this commit and parameters',
          artifactFound: true,
          cacheKey,
          cachedBuildNumber: buildData.buildNumber,
          cachedBuildUrl: buildData.buildUrl,
          confidence: 0.95
        };
      } else {
        logger.info('Found cached build but it was not successful', {
          serviceName,
          commitHash,
          cachedResult: buildData.result
        });

        return {
          shouldSkip: false,
          reason: `Previous build failed with result: ${buildData.result}`,
          artifactFound: true,
          cacheKey,
          cachedBuildNumber: buildData.buildNumber,
          cachedBuildUrl: buildData.buildUrl,
          confidence: 0.8
        };
      }

    } catch (error) {
      logger.error('Error checking build skip cache', {
        serviceName,
        commitHash,
        environment,
        error
      });

      return {
        shouldSkip: false,
        reason: 'Cache check failed',
        artifactFound: false,
        cacheKey: '',
        confidence: 0
      };
    }
  }

  /**
   * Cache a successful build result
   */
  async cacheBuildResult(
    serviceName: string,
    commitHash: string,
    environment: string,
    parameters: Record<string, string>,
    buildNumber: number,
    result: 'SUCCESS' | 'FAILURE' | 'ABORTED' | 'UNSTABLE',
    duration: number,
    buildUrl: string,
    artifactHash?: string
  ): Promise<void> {
    if (!this.isConnected) {
      logger.warn('Redis not connected, cannot cache build result');
      return;
    }

    try {
      const paramHash = this.hashParameters(parameters);
      const cacheKey = this.getKey('build', `${serviceName}:${commitHash}:${environment}:${paramHash}`);

      const buildEntry: BuildCacheEntry = {
        commitHash,
        serviceName,
        environment,
        artifactHash: artifactHash || '',
        buildNumber,
        buildUrl,
        timestamp: Date.now(),
        parameters,
        result,
        duration
      };

      const ttl = this.config.ttl!.buildCache;
      await this.client.setEx(cacheKey, ttl, JSON.stringify(buildEntry));

      logger.info('Build result cached successfully', {
        serviceName,
        commitHash,
        environment,
        buildNumber,
        result,
        ttl
      });

    } catch (error) {
      logger.error('Failed to cache build result', {
        serviceName,
        commitHash,
        environment,
        buildNumber,
        error
      });
    }
  }

  /**
   * Cache build status for quick lookup
   */
  async cacheBuildStatus(
    jobName: string,
    buildNumber: number,
    status: any,
    ttlSeconds?: number
  ): Promise<void> {
    if (!this.isConnected) return;

    try {
      const cacheKey = this.getKey('status', `${jobName}:${buildNumber}`);
      const ttl = ttlSeconds || this.config.ttl!.statusCache;
      
      await this.client.setEx(cacheKey, ttl, JSON.stringify(status));
      
      logger.debug('Build status cached', { jobName, buildNumber, ttl });
    } catch (error) {
      logger.error('Failed to cache build status', { jobName, buildNumber, error });
    }
  }

  /**
   * Get cached build status
   */
  async getCachedBuildStatus(jobName: string, buildNumber: number): Promise<any | null> {
    if (!this.isConnected) return null;

    try {
      const cacheKey = this.getKey('status', `${jobName}:${buildNumber}`);
      const cachedStatus = await this.client.get(cacheKey);
      
      return cachedStatus ? JSON.parse(cachedStatus) : null;
    } catch (error) {
      logger.error('Failed to get cached build status', { jobName, buildNumber, error });
      return null;
    }
  }

  /**
   * Invalidate cache for a specific service and environment
   */
  async invalidateServiceCache(serviceName: string, environment?: string): Promise<void> {
    if (!this.isConnected) return;

    try {
      const pattern = environment 
        ? this.getKey('build', `${serviceName}:*:${environment}:*`)
        : this.getKey('build', `${serviceName}:*`);

      const keys = await this.client.keys(pattern);
      
      if (keys.length > 0) {
        await this.client.del(keys);
        logger.info('Service cache invalidated', { serviceName, environment, keysDeleted: keys.length });
      }
    } catch (error) {
      logger.error('Failed to invalidate service cache', { serviceName, environment, error });
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<{
    totalKeys: number;
    buildCacheKeys: number;
    statusCacheKeys: number;
    memory: any;
  }> {
    if (!this.isConnected) {
      return { totalKeys: 0, buildCacheKeys: 0, statusCacheKeys: 0, memory: null };
    }

    try {
      const buildKeys = await this.client.keys(this.getKey('build', '*'));
      const statusKeys = await this.client.keys(this.getKey('status', '*'));
      const totalKeys = buildKeys.length + statusKeys.length;

      // Get memory info (simplified since memory command might not be available)
      let memoryInfo = null;
      try {
        memoryInfo = await this.client.info('memory');
      } catch (error) {
        logger.debug('Memory info not available', { error });
      }

      return {
        totalKeys,
        buildCacheKeys: buildKeys.length,
        statusCacheKeys: statusKeys.length,
        memory: memoryInfo
      };
    } catch (error) {
      logger.error('Failed to get cache stats', { error });
      return { totalKeys: 0, buildCacheKeys: 0, statusCacheKeys: 0, memory: null };
    }
  }

  /**
   * Health check for Redis connection
   */
  async healthCheck(): Promise<boolean> {
    try {
      if (!this.isConnected) return false;
      
      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      logger.error('Redis health check failed', { error });
      return false;
    }
  }

  /**
   * Generic get method for retrieving cached data
   */
  async get(key: string): Promise<string | null> {
    if (!this.isConnected) {
      logger.warn('Redis not connected, cannot retrieve data', { key });
      return null;
    }

    try {
      const fullKey = this.getKey('generic', key);
      const value = await this.client.get(fullKey);
      
      if (value) {
        logger.debug('Cache hit', { key });
      } else {
        logger.debug('Cache miss', { key });
      }
      
      return value;
    } catch (error) {
      logger.error('Failed to get cached data', { key, error });
      return null;
    }
  }

  /**
   * Generic set method for storing cached data with optional TTL
   */
  async set(key: string, value: string, ttl?: number): Promise<void> {
    if (!this.isConnected) {
      logger.warn('Redis not connected, cannot store data', { key });
      return;
    }

    try {
      const fullKey = this.getKey('generic', key);
      
      if (ttl && ttl > 0) {
        await this.client.setEx(fullKey, ttl, value);
        logger.debug('Cached data with TTL', { key, ttl });
      } else {
        await this.client.set(fullKey, value);
        logger.debug('Cached data without TTL', { key });
      }
    } catch (error) {
      logger.error('Failed to cache data', { key, error });
      throw error;
    }
  }

  /**
   * Generic delete method for cached data.
   */
  async del(key: string): Promise<void> {
    if (!this.isConnected) {
      logger.warn('Redis not connected, cannot delete data', { key });
      return;
    }

    try {
      const fullKey = this.getKey('generic', key);
      await this.client.del(fullKey);
      logger.debug('Deleted cached data', { key });
    } catch (error) {
      logger.error('Failed to delete cached data', { key, error });
      throw error;
    }
  }

  /**
   * Create a hash of build parameters for consistent caching
   */
  private hashParameters(parameters: Record<string, string>): string {
    // Sort parameters by key for consistent hashing
    const sortedParams = Object.keys(parameters)
      .sort()
      .map(key => `${key}=${parameters[key]}`)
      .join('&');
    
    // Simple hash function (for production, consider using crypto.createHash)
    let hash = 0;
    for (let i = 0; i < sortedParams.length; i++) {
      const char = sortedParams.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return Math.abs(hash).toString(36);
  }
}