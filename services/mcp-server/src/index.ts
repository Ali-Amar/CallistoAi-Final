import { CallistoMCPServer } from './server.js';
import { logger } from './utils/logger.js';

/**
 * CallistoAI MCP Server Entry Point
 * Starts the Model Context Protocol server for LLM tool access
 */

async function main() {
  try {
    const server = new CallistoMCPServer();
    await server.start();

    logger.info('🚀 CallistoAI MCP Server is running');
    logger.info('📡 Listening for LLM requests via stdio transport');
    logger.info('🔧 32 tools available across Jenkins, Neo4j, Kafka, and Redis');
  } catch (error: any) {
    logger.error('Failed to start MCP server:', error);
    process.exit(1);
  }
}

main();
