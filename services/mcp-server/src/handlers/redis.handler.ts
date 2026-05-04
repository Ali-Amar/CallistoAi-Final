import { RedisClient } from '../clients/redis-client.js';
import { logger } from '../utils/logger.js';

/**
 * Redis Handler
 * Executes Redis caching operations
 */

export class RedisHandler {
  private client: RedisClient;

  constructor(client: RedisClient) {
    this.client = client;
  }

  async handleCheckBuildCache(args: {
    service: string;
    branch: string;
    commit?: string;
  }): Promise<any> {
    try {
      const cached = await this.client.checkBuildCache(
        args.service,
        args.branch,
        args.commit
      );

      if (!cached) {
        return {
          cached: false,
          message: `No cached build found for ${args.service}/${args.branch}`
        };
      }

      return {
        cached: true,
        result: cached
      };
    } catch (error: any) {
      logger.error('Failed to handle check_build_cache:', error.message);
      throw error;
    }
  }

  async handleGetBuildStatusFromCache(args: {
    taskId: string;
  }): Promise<any> {
    try {
      const status = await this.client.getTaskStatus(args.taskId);

      if (!status) {
        return {
          found: false,
          message: `No status found for task ${args.taskId}`
        };
      }

      return {
        found: true,
        status
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_status_from_cache:', error.message);
      throw error;
    }
  }

  async handleInvalidateCache(args: {
    service: string;
    branch?: string;
  }): Promise<{ invalidated: number; message: string }> {
    try {
      const count = await this.client.invalidateCache(args.service, args.branch);

      return {
        invalidated: count,
        message: `Invalidated ${count} cache entries for ${args.service}${args.branch ? `/${args.branch}` : ''}`
      };
    } catch (error: any) {
      logger.error('Failed to handle invalidate_cache:', error.message);
      throw error;
    }
  }

  async handleGetCacheStatistics(args: {
    pattern?: string;
  }): Promise<any> {
    try {
      const stats = await this.client.getCacheStatistics(args.pattern);

      return {
        ...stats,
        pattern: args.pattern || '*'
      };
    } catch (error: any) {
      logger.error('Failed to handle get_cache_statistics:', error.message);
      throw error;
    }
  }
}
