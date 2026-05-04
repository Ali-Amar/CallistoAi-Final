import { z } from 'zod';

export const serviceAgentTools = {
  list_service_agents: {
    name: 'list_service_agents',
    description: 'List available small service agents exposed by the API for LLM orchestration.',
    inputSchema: z.object({}),
  },

  execute_service_agent: {
    name: 'execute_service_agent',
    description: 'Execute a specific API service agent with structured input.',
    inputSchema: z.object({
      agentId: z
        .enum([
          'build-agent',
          'test-agent',
          'deploy-agent',
          'architecture-decision-agent',
          'iac-generator-agent',
          'secrets-manager-agent',
          'documentation-reader-agent',
          'integrations-agent',
          'project-download-agent',
          'master-agent',
        ])
        .describe('Service agent identifier'),
      input: z.record(z.unknown()).default({}).describe('Input object for the selected service agent'),
    }),
  },
};

export type ServiceAgentToolName = keyof typeof serviceAgentTools;
