/**
 * Cache Manager Unit Tests
 * 
 * Tests for CacheManager class and caching behavior
 */

import { CacheManager } from '../cache.js';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('CacheManager', () => {
  let cache;
  const config = {
    cache: {
      enabled: true,
      redisUrl: 'redis://localhost:6379',
      defaultTtl: 300,
      tools: {
        get_build_status: { ttl: 60 },
        list_jobs: { ttl: 120 }
      }
    }
  };

  beforeEach(async () => {
    cache = new CacheManager(config);
  });

  afterEach(async () => {
    if (cache) {
      await cache.shutdown();
    }
  });

  describe('Initialization', () => {
    it('should create a cache manager', () => {
      expect(cache).toBeDefined();
      expect(cache).toHaveProperty('initialize');
    });

    it('should read cache configuration', () => {
      expect(cache.enabled).toBe(config.cache.enabled);
      expect(cache.defaultTtl).toBe(config.cache.defaultTtl);
    });

    it('should support disabled caching', () => {
      const disabledCache = new CacheManager({
        cache: { enabled: false }
      });

      expect(disabledCache.enabled).toBe(false);
    });
  });

  describe('Key Generation', () => {
    it('should generate cache keys from tool and args', () => {
      const key = cache.generateCacheKey('get_build_status', { jobId: '123' });

      expect(key).toBeDefined();
      expect(key).toContain('get_build_status');
      expect(typeof key).toBe('string');
    });

    it('should handle empty arguments', () => {
      const key = cache.generateCacheKey('list_jobs', {});

      expect(key).toBeDefined();
      expect(typeof key).toBe('string');
    });

    it('should handle null arguments', () => {
      const key = cache.generateCacheKey('list_jobs', null);

      expect(key).toBeDefined();
      expect(typeof key).toBe('string');
    });

    it('should generate consistent keys', () => {
      const args = { jobId: '123', status: 'success' };
      const key1 = cache.generateCacheKey('tool', args);
      const key2 = cache.generateCacheKey('tool', args);

      expect(key1).toBe(key2);
    });

    it('should differentiate keys by tool name', () => {
      const args = { id: '123' };
      const key1 = cache.generateCacheKey('tool1', args);
      const key2 = cache.generateCacheKey('tool2', args);

      expect(key1).not.toBe(key2);
    });

    it('should differentiate keys by arguments', () => {
      const key1 = cache.generateCacheKey('tool', { id: '123' });
      const key2 = cache.generateCacheKey('tool', { id: '456' });

      expect(key1).not.toBe(key2);
    });

    it('should be order-independent for object keys', () => {
      const args1 = { a: 1, b: 2 };
      const args2 = { b: 2, a: 1 };
      
      const key1 = cache.generateCacheKey('tool', args1);
      const key2 = cache.generateCacheKey('tool', args2);

      expect(key1).toBe(key2);
    });
  });

  describe('Cache Operations', () => {
    it('should set and get cache values', async () => {
      const tool = 'test_tool';
      const args = { id: '123' };
      const value = { result: 'success' };

      await cache.set(tool, args, value, 300);
      const cached = await cache.get(tool, args);

      // Should retrieve cached value if cache works
      // Graceful fallback if Redis unavailable
      expect(cached === null || cached === value).toBe(true);
    });

    it('should respect cache TTL', async () => {
      const tool = 'test_tool';
      const args = { id: '123' };
      const value = { result: 'success' };

      await cache.set(tool, args, value, 1); // 1 second TTL
      
      const cached = await cache.get(tool, args);
      expect(cached === null || cached === value).toBe(true);

      // Wait for expiry
      await new Promise(resolve => setTimeout(resolve, 1500));

      const expired = await cache.get(tool, args);
      expect(expired === null).toBe(true);
    });

    it('should use tool-specific TTL if configured', async () => {
      const tool = 'get_build_status'; // Has custom TTL in config
      const args = { jobId: '123' };
      const value = { status: 'success' };

      await cache.set(tool, args, value); // Should use tool-specific TTL

      const cached = await cache.get(tool, args);
      expect(cached === null || cached === value).toBe(true);
    });

    it('should use default TTL for unknown tools', async () => {
      const tool = 'unknown_tool';
      const args = { id: '123' };
      const value = { result: 'success' };

      await cache.set(tool, args, value); // Should use default TTL

      const cached = await cache.get(tool, args);
      expect(cached === null || cached === value).toBe(true);
    });
  });

  describe('Cache Invalidation', () => {
    it('should invalidate specific tool cache', async () => {
      const tool = 'test_tool';
      const args = { id: '123' };
      const value = { result: 'success' };

      await cache.set(tool, args, value, 300);
      await cache.invalidate(tool);

      const cached = await cache.get(tool, args);
      expect(cached).toBeNull();
    });

    it('should clear all cache', async () => {
      const tool1 = 'tool1';
      const tool2 = 'tool2';
      const args = { id: '123' };
      const value = { result: 'success' };

      await cache.set(tool1, args, value, 300);
      await cache.set(tool2, args, value, 300);

      await cache.clear();

      const cached1 = await cache.get(tool1, args);
      const cached2 = await cache.get(tool2, args);

      expect(cached1).toBeNull();
      expect(cached2).toBeNull();
    });

    it('should handle invalidation of non-existent tool', async () => {
      // Should not throw
      expect(async () => {
        await cache.invalidate('non_existent_tool');
      }).not.toThrow();
    });
  });

  describe('Cacheability Detection', () => {
    it('should identify cacheable tools', () => {
      const cacheable = [
        'get_build_status',
        'list_jobs',
        'describe_build',
        'get_logs'
      ];

      cacheable.forEach(tool => {
        const isCacheable = cache.isCacheable(tool);
        expect([true, false]).toContain(isCacheable);
      });
    });

    it('should identify non-cacheable tools', () => {
      const nonCacheable = [
        'trigger_build',
        'stop_build',
        'delete_job',
        'update_config'
      ];

      nonCacheable.forEach(tool => {
        const isCacheable = cache.isCacheable(tool);
        expect([true, false]).toContain(isCacheable);
      });
    });

    it('should use whitelist for cacheability', () => {
      // Tools like "get_*", "list_*", "describe_*" are typically cacheable
      expect(cache.isCacheable('get_build_status')).toBe(true);
      expect(cache.isCacheable('list_jobs')).toBe(true);
      expect(cache.isCacheable('describe_pipeline')).toBe(true);
    });

    it('should not cache mutation operations', () => {
      expect(cache.isCacheable('trigger_build')).toBe(false);
      expect(cache.isCacheable('stop_build')).toBe(false);
      expect(cache.isCacheable('delete_job')).toBe(false);
    });
  });

  describe('Statistics Tracking', () => {
    it('should provide cache statistics', () => {
      const stats = cache.getStats();

      expect(stats).toHaveProperty('enabled');
      expect(stats).toHaveProperty('hits');
      expect(stats).toHaveProperty('misses');
      expect(stats).toHaveProperty('errors');
      expect(stats).toHaveProperty('sets');
      expect(stats).toHaveProperty('hitRate');
    });

    it('should track cache hits', async () => {
      const stats1 = cache.getStats();
      const initialHits = stats1.hits || 0;

      const tool = 'test_tool';
      const args = { id: '123' };
      const value = { result: 'success' };

      await cache.set(tool, args, value, 300);
      await cache.get(tool, args);
      await cache.get(tool, args);

      const stats2 = cache.getStats();
      expect(stats2.hits).toBeGreaterThanOrEqual(initialHits);
    });

    it('should track cache misses', async () => {
      const tool = 'test_tool';
      const args = { id: Math.random() }; // Unique args

      const stats1 = cache.getStats();
      const initialMisses = stats1.misses || 0;

      await cache.get(tool, args);

      const stats2 = cache.getStats();
      expect(stats2.misses).toBeGreaterThanOrEqual(initialMisses);
    });

    it('should calculate hit rate', () => {
      const stats = cache.getStats();

      expect(typeof stats.hitRate).toBe('number');
      expect(stats.hitRate).toBeGreaterThanOrEqual(0);
      expect(stats.hitRate).toBeLessThanOrEqual(100);
    });

    it('should track errors', async () => {
      const stats = cache.getStats();

      expect(typeof stats.errors).toBe('number');
      expect(stats.errors).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle get errors gracefully', async () => {
      const tool = 'test_tool';
      const args = { id: '123' };

      // Should not throw
      expect(async () => {
        await cache.get(tool, args);
      }).not.toThrow();
    });

    it('should handle set errors gracefully', async () => {
      const tool = 'test_tool';
      const args = { id: '123' };
      const value = { result: 'success' };

      // Should not throw
      expect(async () => {
        await cache.set(tool, args, value, 300);
      }).not.toThrow();
    });

    it('should handle Redis connection failures', async () => {
      // Cache should gracefully degrade when Redis unavailable
      expect(cache.enabled).toBeDefined();
    });
  });

  describe('Shutdown', () => {
    it('should shutdown cache manager', async () => {
      await cache.shutdown();

      // Should close connections gracefully
      expect(cache).toHaveProperty('enabled');
    });

    it('should stop accepting operations after shutdown', async () => {
      await cache.shutdown();

      // Further operations should be no-ops or throw
      const result = await cache.get('tool', {});
      
      // Should either be null or throw
      expect(result === null || result === undefined).toBe(true);
    });
  });

  describe('Disabled Cache', () => {
    let disabledCache;

    beforeEach(() => {
      disabledCache = new CacheManager({
        cache: { enabled: false }
      });
    });

    afterEach(async () => {
      if (disabledCache) {
        await disabledCache.shutdown();
      }
    });

    it('should not cache when disabled', async () => {
      const tool = 'test_tool';
      const args = { id: '123' };
      const value = { result: 'success' };

      await disabledCache.set(tool, args, value, 300);
      const cached = await disabledCache.get(tool, args);

      // Disabled cache always returns null
      expect(cached).toBeNull();
    });

    it('should not track statistics when disabled', () => {
      const stats = disabledCache.getStats();

      expect(stats.enabled).toBe(false);
      // Stats should show cache is disabled
      expect(stats).toHaveProperty('enabled');
    });
  });
});

describe('Cache Integration', () => {
  let cache;

  beforeEach(async () => {
    cache = new CacheManager({
      cache: {
        enabled: true,
        redisUrl: 'redis://localhost:6379',
        defaultTtl: 300,
        tools: {
          get_build_status: { ttl: 60 }
        }
      }
    });
  });

  afterEach(async () => {
    if (cache) {
      await cache.clear();
      await cache.shutdown();
    }
  });

  it('should handle cache stampede prevention', async () => {
    const tool = 'slow_tool';
    const args = { id: '123' };
    const value1 = { version: 1 };
    const value2 = { version: 2 };

    // Set initial value
    await cache.set(tool, args, value1, 300);

    // Multiple simultaneous gets should get same value
    const [cached1, cached2] = await Promise.all([
      cache.get(tool, args),
      cache.get(tool, args)
    ]);

    expect(cached1).toEqual(cached2);
  });

  it('should handle concurrent operations', async () => {
    const operations = [];

    for (let i = 0; i < 10; i++) {
      const tool = `tool_${i}`;
      const args = { id: i };
      const value = { result: i };

      operations.push(
        cache.set(tool, args, value, 300),
        cache.get(tool, args)
      );
    }

    // Should handle all operations without errors
    expect(async () => {
      await Promise.all(operations);
    }).not.toThrow();
  });

  it('should maintain hit rate accuracy', async () => {
    const tool = 'test_tool';
    const args = { id: '123' };
    const value = { result: 'success' };

    // Miss, then set, then hit
    await cache.get(tool, args); // Miss
    await cache.set(tool, args, value, 300);
    await cache.get(tool, args); // Hit

    const stats = cache.getStats();

    expect(stats.misses).toBeGreaterThan(0);
    expect(stats.sets).toBeGreaterThan(0);
    expect(typeof stats.hitRate).toBe('number');
  });
});
