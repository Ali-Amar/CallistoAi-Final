#!/usr/bin/env node

/**
 * CallistoAI CLI Entry Point
 * This is the executable wrapper for the CLI
 */

import('../dist/index.js').catch((error) => {
  console.error('Failed to start Callisto CLI:', error.message);
  process.exit(1);
});
