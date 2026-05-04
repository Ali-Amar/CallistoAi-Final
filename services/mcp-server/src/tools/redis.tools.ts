import { z } from 'zod';

/**
 * Redis Tools - 4 tools for caching operations
 * These tools expose Redis capabilities for build caching and status tracking
 */

export const redisTools = {
  // 1. Check build cache
  check_build_cache: {
    name: 'check_build_cache',
    description: 'Check if a build result is cached in Redis',
    inputSchema: z.object({
      service: z.string().describe('Service name'),
      branch: z.string().describe('Git branch'),
      commit: z.string().optional().describe('Git commit hash (optional for latest)')
    })
  },

  // 2. Get cached build status
  get_build_status_from_cache: {
    name: 'get_build_status_from_cache',
    description: 'Retrieve build status from Redis cache',
    inputSchema: z.object({
      taskId: z.string().describe('Task identifier')
    })
  },

  // 3. Invalidate cache
  invalidate_cache: {
    name: 'invalidate_cache',
    description: 'Invalidate cached build results for a service',
    inputSchema: z.object({
      service: z.string().describe('Service name'),
      branch: z.string().optional().describe('Specific branch (omit for all branches)')
    })
  },

  // 4. Get cache statistics
  get_cache_statistics: {
    name: 'get_cache_statistics',
    description: 'Get Redis cache statistics (hit rate, memory usage, keys)',
    inputSchema: z.object({
      pattern: z.string().optional().describe('Key pattern to filter (e.g., "build:*")')
    })
  }
};

export type RedisToolName = keyof typeof redisTools;
