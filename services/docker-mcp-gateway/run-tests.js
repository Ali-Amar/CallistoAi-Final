#!/usr/bin/env node

/**
 * Test Runner Script
 * 
 * Convenient way to run tests with various options
 * Usage:
 *   npm test                    # Run all tests
 *   npm test -- --coverage      # Run with coverage report
 *   npm test -- --watch         # Watch mode
 *   npm test gateway            # Run specific test file
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const args = process.argv.slice(2);
const testDir = path.join(__dirname, '__tests__');

// Get test files
const testFiles = fs.readdirSync(testDir)
  .filter(f => f.endsWith('.test.js'))
  .map(f => f.replace('.test.js', ''));

console.log('🧪 Docker MCP Gateway Test Suite\n');
console.log('Available test files:');
testFiles.forEach(f => console.log(`  - ${f}`));
console.log();

let testArgs = ['jest', '--config', 'jest.config.json', ...args];

// If specific test mentioned, run just that one
const specificTest = args[0];
if (specificTest && !specificTest.startsWith('-')) {
  const testFile = testFiles.find(f => f === specificTest);
  if (testFile) {
    testArgs = ['jest', '--config', 'jest.config.json', testFile, ...args.slice(1)];
    console.log(`Running ${testFile} tests...\n`);
  }
} else {
  console.log('Running all tests...\n');
}

const child = spawn('npx', testArgs, {
  stdio: 'inherit',
  cwd: __dirname
});

child.on('exit', (code) => {
  process.exit(code);
});
