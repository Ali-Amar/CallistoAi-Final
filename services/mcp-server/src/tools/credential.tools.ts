/**
 * Credential MCP Tools
 * MCP tools for secure credential management
 * LLM only sees placeholders, never actual values
 */

import { z } from 'zod';

export const credentialTools = {
  list_credentials: {
    name: 'list_credentials',
    description: 'List all stored credential placeholders for the user. Returns placeholders only, never actual values. Use these placeholders in build configurations.',
    inputSchema: z.object({
      type: z.string().optional().describe('Filter by credential type (github, gitlab, aws, jenkins, etc.)'),
      activeOnly: z.boolean().default(true).describe('Only return active credentials'),
    }),
  },

  get_credential_placeholder: {
    name: 'get_credential_placeholder',
    description: 'Get the placeholder string for a stored credential. Use this placeholder in build configurations.',
    inputSchema: z.object({
      credentialId: z.string().describe('The credential ID to get placeholder for'),
    }),
  },

  check_credential_status: {
    name: 'check_credential_status',
    description: 'Check if a credential is valid and active. Returns status without exposing actual values.',
    inputSchema: z.object({
      credentialId: z.string().optional().describe('Specific credential ID to check'),
      placeholder: z.string().optional().describe('Or check by placeholder string'),
    }),
  },

  get_credential_types: {
    name: 'get_credential_types',
    description: 'Get list of supported credential types and their required fields. Use this to guide users on what credentials they need to add.',
    inputSchema: z.object({}),
  },

  suggest_credentials_for_repo: {
    name: 'suggest_credentials_for_repo',
    description: 'Suggest which credentials might be needed for a repository based on its project type.',
    inputSchema: z.object({
      projectType: z.string().describe('Project type (nodejs, python, java, etc.)'),
      hasDocker: z.boolean().default(false).describe('Whether the project uses Docker'),
      deployTarget: z.string().optional().describe('Deployment target (aws, azure, kubernetes, etc.)'),
    }),
  },
};

export type CredentialToolName = keyof typeof credentialTools;
