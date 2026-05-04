/**
 * Jest setup file to handle serialization and other global configurations
 */

// Increase timeout for all tests
jest.setTimeout(30000);

// Mock child process warning about circular structures
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Converting circular structure to JSON')
    ) {
      // Suppress circular structure warnings
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});

// Global test setup
globalThis.testConfig = {
  apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:3000/api',
  timeout: 30000
};
