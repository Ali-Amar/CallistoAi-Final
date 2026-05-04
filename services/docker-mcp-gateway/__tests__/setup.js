/**
 * Jest Test Setup
 * 
 * Global test configuration and utilities
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';
process.env.PORT = '3001';
process.env.MCP_SERVER = 'node';
process.env.REDIS_URL = 'redis://localhost:6379';

// Increase test timeout for slow operations
jest.setTimeout(10000);

// Mock console methods to reduce noise
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Mock Redis for tests
jest.mock('redis', () => {
  return {
    createClient: jest.fn(() => ({
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
      flushDb: jest.fn().mockResolvedValue('OK'),
      on: jest.fn(),
      off: jest.fn(),
    })),
  };
});

// Global test utilities
global.sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

global.expectToContainAll = (str, patterns) => {
  patterns.forEach(pattern => {
    if (!str.includes(pattern)) {
      throw new Error(`Expected string to contain "${pattern}"`);
    }
  });
};
