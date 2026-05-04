/**
 * Integration MCP Tools
 * MCP tools for cloud provider integrations and documentation analysis
 */

import { z } from 'zod';

export const integrationTools = {
  create_integration: {
    name: 'create_integration',
    description: 'Create a new cloud provider integration from documentation URL. Analyzes the documentation and extracts instructions for authentication, CLI commands, API endpoints, and generates IaC templates.',
    inputSchema: z.object({
      name: z.string().describe('Name for the integration'),
      provider: z.string().min(1).describe('Integration provider identifier (for example: gcp, aws, azure, digitalocean, or custom domain)'),
      type: z.enum(['documentation', 'api', 'cli', 'iac']).describe('Integration type'),
      sourceUrl: z.string().url().describe('URL to the cloud documentation'),
      description: z.string().optional().describe('Optional description of the integration'),
    }),
  },

  list_integrations: {
    name: 'list_integrations',
    description: 'List all integrations for the current user. Can filter by provider, type, or status.',
    inputSchema: z.object({
      provider: z.string().min(1).optional().describe('Filter by provider identifier'),
      type: z.enum(['documentation', 'api', 'cli', 'iac']).optional().describe('Filter by integration type'),
      status: z.enum(['active', 'inactive', 'processing', 'error']).optional().describe('Filter by status'),
      search: z.string().optional().describe('Search by name or description'),
    }),
  },

  get_integration: {
    name: 'get_integration',
    description: 'Get details of a specific integration including instructions and IaC templates.',
    inputSchema: z.object({
      integrationId: z.string().describe('ID of the integration to retrieve'),
    }),
  },

  delete_integration: {
    name: 'delete_integration',
    description: 'Delete an integration and all associated instructions.',
    inputSchema: z.object({
      integrationId: z.string().describe('ID of the integration to delete'),
    }),
  },

  get_integration_instructions: {
    name: 'get_integration_instructions',
    description: 'Get the extracted CLI commands, API endpoints, and other instructions from an integration.',
    inputSchema: z.object({
      integrationId: z.string().describe('ID of the integration'),
    }),
  },

  get_iac_template: {
    name: 'get_iac_template',
    description: 'Get Infrastructure as Code templates generated from an integration. Returns Terraform, Pulumi, or other IaC formats.',
    inputSchema: z.object({
      integrationId: z.string().describe('ID of the integration'),
      format: z.enum(['terraform', 'pulumi', 'cloudformation', 'bicep', 'yaml']).optional().describe('Preferred IaC format'),
    }),
  },

  search_cloud_docs: {
    name: 'search_cloud_docs',
    description: 'Search cloud provider documentation using Tavily API. Returns relevant documentation pages and answers.',
    inputSchema: z.object({
      provider: z.string().min(1).describe('Provider identifier or domain to scope the search context'),
      query: z.string().describe('Search query for documentation'),
    }),
  },

  generate_iac: {
    name: 'generate_iac',
    description: 'Generate Infrastructure as Code template from a documentation URL. Analyzes the documentation and creates a deployable template.',
    inputSchema: z.object({
      docUrl: z.string().url().describe('URL to the cloud documentation'),
      resourceType: z.string().describe('Type of resource to create (e.g., "Cloud Run Container", "Lambda Function")'),
      format: z.enum(['terraform', 'pulumi', 'cloudformation', 'bicep', 'yaml']).default('terraform').describe('IaC format to generate'),
    }),
  },

  extract_doc_content: {
    name: 'extract_doc_content',
    description: 'Extract content from documentation URLs for analysis. Returns raw content and metadata.',
    inputSchema: z.object({
      urls: z.array(z.string().url()).describe('List of documentation URLs to extract'),
    }),
  },

  analyze_doc_for_instructions: {
    name: 'analyze_doc_for_instructions',
    description: 'Analyze a documentation page to extract CLI commands, API endpoints, and setup instructions.',
    inputSchema: z.object({
      docUrl: z.string().url().describe('URL to the documentation page'),
      targetAction: z.string().describe('Specific action to find instructions for (e.g., "authentication", "deploy", "configure")'),
    }),
  },

  get_integration_stats: {
    name: 'get_integration_stats',
    description: 'Get statistics about integrations including counts by provider, type, and status.',
    inputSchema: z.object({}),
  },

  reprocess_integration: {
    name: 'reprocess_integration',
    description: 'Reprocess an existing integration to update instructions and templates. Useful if documentation has changed.',
    inputSchema: z.object({
      integrationId: z.string().describe('ID of the integration to reprocess'),
    }),
  },

  deploy_with_integration: {
    name: 'deploy_with_integration',
    description: 'Deploy a resource using instructions from an integration. Executes the CLI commands or API calls extracted from the documentation.',
    inputSchema: z.object({
      integrationId: z.string().describe('ID of the integration to use'),
      action: z.enum(['deploy', 'configure', 'authenticate', 'setup']).describe('Action to perform'),
      parameters: z.record(z.string()).optional().describe('Parameters to substitute in commands (e.g., PROJECT_ID, REGION)'),
    }),
  },
};

export type IntegrationToolName = keyof typeof integrationTools;
