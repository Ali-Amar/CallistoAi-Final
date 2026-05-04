/**
 * Project MCP Tools
 * MCP tools for downloaded project lifecycle operations
 */

import { z } from 'zod';

export const projectTools = {
  download_project: {
    name: 'download_project',
    description: 'Download a GitHub repository into the authenticated user workspace and return metadata plus file structure.',
    inputSchema: z.object({
      githubUrl: z.string().describe('GitHub repository URL or owner/repo reference'),
      branch: z.string().default('main').describe('Branch to download'),
      depth: z.number().int().positive().optional().describe('Optional shallow clone depth'),
    }),
  },

  update_project: {
    name: 'update_project',
    description: 'Update an existing downloaded project with the latest changes.',
    inputSchema: z.object({
      projectId: z.string().describe('Downloaded project identifier'),
    }),
  },

  list_projects: {
    name: 'list_projects',
    description: 'List all downloaded projects for the authenticated user.',
    inputSchema: z.object({}),
  },

  get_project_tree: {
    name: 'get_project_tree',
    description: 'Get the file tree for a downloaded project.',
    inputSchema: z.object({
      projectId: z.string().describe('Downloaded project identifier'),
    }),
  },

  get_project_file: {
    name: 'get_project_file',
    description: 'Read a file from a downloaded project.',
    inputSchema: z.object({
      projectId: z.string().describe('Downloaded project identifier'),
      path: z.string().describe('File path inside the project'),
    }),
  },

  get_project_status: {
    name: 'get_project_status',
    description: 'Get the current status of a downloaded project.',
    inputSchema: z.object({
      projectId: z.string().describe('Downloaded project identifier'),
    }),
  },
};

export type ProjectToolName = keyof typeof projectTools;