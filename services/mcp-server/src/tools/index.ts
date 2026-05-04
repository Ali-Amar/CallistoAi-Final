import { jenkinsTool} from './jenkins.tools.js';
import { neo4jTools } from './neo4j.tools.js';
import { kafkaTools } from './kafka.tools.js';
import { redisTools } from './redis.tools.js';
import { githubTools } from './github.tools.js';
import { credentialTools } from './credential.tools.js';
import { testTools } from './test.tools.js';
import { deployTools } from './deploy.tools.js';
import { secretsTools } from './secrets.tools.js';
import { workflowTools } from './workflow.tools.js';
import { cliTools } from './cli.tools.js';
import { integrationTools } from './integration.tools.js';
import { serviceAgentTools } from './service-agents.tools.js';
import { chatTools } from './chat.tools.js';
import { projectTools } from './project.tools.js';

/**
 * All CallistoAI MCP Tools
 * Exports all tools for LLM consumption
 */

export const allTools = {
  ...jenkinsTool,
  ...neo4jTools,
  ...kafkaTools,
  ...redisTools,
  ...githubTools,
  ...credentialTools,
  ...testTools,
  ...deployTools,
  ...secretsTools,
  ...workflowTools,
  ...cliTools,
  ...integrationTools,
  ...serviceAgentTools,
  ...chatTools,
  ...projectTools,
};

export type ToolName = keyof typeof allTools;

// Tool categories for organization
export const toolCategories = {
  jenkins: Object.keys(jenkinsTool),
  neo4j: Object.keys(neo4jTools),
  kafka: Object.keys(kafkaTools),
  redis: Object.keys(redisTools),
  github: Object.keys(githubTools),
  credentials: Object.keys(credentialTools),
  testing: Object.keys(testTools),
  deploy: Object.keys(deployTools),
  secrets: Object.keys(secretsTools),
  workflow: Object.keys(workflowTools),
  cli: Object.keys(cliTools),
  integrations: Object.keys(integrationTools),
  serviceAgents: Object.keys(serviceAgentTools),
  chat: Object.keys(chatTools),
  project: Object.keys(projectTools),
} as const;

// Count of tools per category
export const toolStats = {
  jenkins: Object.keys(jenkinsTool).length,
  neo4j: Object.keys(neo4jTools).length,
  kafka: Object.keys(kafkaTools).length,
  redis: Object.keys(redisTools).length,
  github: Object.keys(githubTools).length,
  credentials: Object.keys(credentialTools).length,
  testing: Object.keys(testTools).length,
  deploy: Object.keys(deployTools).length,
  secrets: Object.keys(secretsTools).length,
  workflow: Object.keys(workflowTools).length,
  cli: Object.keys(cliTools).length,
  integrations: Object.keys(integrationTools).length,
  serviceAgents: Object.keys(serviceAgentTools).length,
  chat: Object.keys(chatTools).length,
  project: Object.keys(projectTools).length,
  total: Object.keys(allTools).length
};

