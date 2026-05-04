/**
 * Secrets MCP Tools
 * MCP tools for secrets and credential management
 */

import { z } from 'zod';

export const secretsTools = {
  store_secret: {
    name: 'store_secret',
    description: 'Store a secret in the credential vault with a placeholder name.',
    inputSchema: z.object({
      name: z.string().describe('Unique name for the secret (e.g., GITHUB_TOKEN_myproject)'),
      value: z.string().describe('The secret value'),
      type: z.enum(['api_key', 'token', 'password', 'certificate', 'ssh_key', 'custom']).describe('Type of secret'),
      service: z.string().optional().describe('Associated service name'),
      environment: z.enum(['development', 'staging', 'production', 'all']).default('all').describe('Environment scope'),
      expiresAt: z.string().optional().describe('Expiration date (ISO 8601)'),
      metadata: z.record(z.string()).optional().describe('Additional metadata'),
    }),
  },

  get_secret: {
    name: 'get_secret',
    description: 'Retrieve a secret value from the vault. Returns a placeholder for secure references.',
    inputSchema: z.object({
      name: z.string().describe('Secret name'),
      environment: z.enum(['development', 'staging', 'production']).optional().describe('Environment context'),
    }),
  },

  list_secrets: {
    name: 'list_secrets',
    description: 'List available secrets without revealing values. Returns names and metadata only.',
    inputSchema: z.object({
      service: z.string().optional().describe('Filter by service'),
      type: z.string().optional().describe('Filter by type'),
      environment: z.string().optional().describe('Filter by environment'),
    }),
  },

  delete_secret: {
    name: 'delete_secret',
    description: 'Delete a secret from the vault.',
    inputSchema: z.object({
      name: z.string().describe('Secret name to delete'),
    }),
  },

  rotate_secret: {
    name: 'rotate_secret',
    description: 'Rotate a secret with a new value while keeping the same name.',
    inputSchema: z.object({
      name: z.string().describe('Secret name to rotate'),
      newValue: z.string().describe('New secret value'),
      gracePeriod: z.number().default(3600).describe('Grace period in seconds before old value expires'),
    }),
  },

  validate_secret: {
    name: 'validate_secret',
    description: 'Validate a secret by testing its functionality (e.g., test API key, verify token).',
    inputSchema: z.object({
      name: z.string().describe('Secret name to validate'),
      testEndpoint: z.string().optional().describe('Endpoint to test the secret against'),
    }),
  },

  generate_placeholder: {
    name: 'generate_placeholder',
    description: 'Generate a credential placeholder reference for use in configurations.',
    inputSchema: z.object({
      secretName: z.string().describe('Name of the secret'),
      format: z.enum(['env', 'json', 'yaml', 'template']).default('template').describe('Output format'),
    }),
  },

  audit_secrets: {
    name: 'audit_secrets',
    description: 'Get audit log of secret access and modifications.',
    inputSchema: z.object({
      secretName: z.string().optional().describe('Filter by secret name'),
      action: z.enum(['read', 'write', 'delete', 'rotate']).optional().describe('Filter by action'),
      timeRange: z.enum(['24h', '7d', '30d']).default('7d').describe('Time range'),
    }),
  },

  check_expiring_secrets: {
    name: 'check_expiring_secrets',
    description: 'Check for secrets that are expiring soon.',
    inputSchema: z.object({
      daysAhead: z.number().default(30).describe('Number of days to look ahead'),
    }),
  },
};

export type SecretsToolName = keyof typeof secretsTools;
