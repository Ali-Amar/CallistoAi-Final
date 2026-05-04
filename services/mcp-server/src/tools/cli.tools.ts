/**
 * CLI MCP Tools
 * MCP tools for CLI access via web terminal
 */

import { z } from 'zod';

export const cliTools = {
  open_web_terminal: {
    name: 'open_web_terminal',
    description: 'Open a web-based CLI terminal for CallistoAI. Provides interactive access to all CLI commands.',
    inputSchema: z.object({
      mode: z.enum(['interactive', 'command']).default('interactive').describe('Terminal mode'),
      initialCommand: z.string().optional().describe('Initial command to run'),
    }),
  },

  execute_cli_command: {
    name: 'execute_cli_command',
    description: 'Execute a CallistoAI CLI command remotely.',
    inputSchema: z.object({
      command: z.string().describe('CLI command to execute (e.g., "build sample-service", "pipeline run")'),
      args: z.array(z.string()).optional().describe('Command arguments'),
      options: z.record(z.string()).optional().describe('Command options'),
    }),
  },

  list_cli_commands: {
    name: 'list_cli_commands',
    description: 'List all available CallistoAI CLI commands.',
    inputSchema: z.object({
      category: z.enum(['all', 'build', 'test', 'deploy', 'pipeline', 'config', 'chat']).default('all').describe('Filter by category'),
    }),
  },

  get_cli_help: {
    name: 'get_cli_help',
    description: 'Get help documentation for a specific CLI command.',
    inputSchema: z.object({
      command: z.string().describe('Command to get help for'),
    }),
  },

  create_cli_session: {
    name: 'create_cli_session',
    description: 'Create a new CLI session for persistent terminal access.',
    inputSchema: z.object({
      sessionName: z.string().optional().describe('Optional name for the session'),
      projectPath: z.string().optional().describe('Working directory for the session'),
    }),
  },

  terminate_cli_session: {
    name: 'terminate_cli_session',
    description: 'Terminate an active CLI session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Session ID to terminate'),
    }),
  },

  get_cli_output: {
    name: 'get_cli_output',
    description: 'Get output from a running or completed CLI command.',
    inputSchema: z.object({
      executionId: z.string().describe('Command execution ID'),
      stream: z.boolean().default(false).describe('Stream output in real-time'),
    }),
  },
};

export type CliToolName = keyof typeof cliTools;
