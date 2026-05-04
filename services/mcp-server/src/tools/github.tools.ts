/**
 * GitHub MCP Tools
 * MCP tools for GitHub repository operations
 */

import { z } from 'zod';

export const githubTools = {
  clone_repository: {
    name: 'clone_repository',
    description: 'Clone a GitHub repository for building. Uses stored credential placeholders for secure access. Returns the local path and detected project type.',
    inputSchema: z.object({
      owner: z.string().describe('Repository owner (username or organization)'),
      repo: z.string().describe('Repository name'),
      branch: z.string().default('main').describe('Branch to clone (default: main)'),
      depth: z.number().optional().describe('Shallow clone depth (optional, for faster clones)'),
      credentialPlaceholder: z.string().optional().describe('Credential placeholder like ${GITHUB_TOKEN_name} for private repos'),
    }),
  },

  get_repository_info: {
    name: 'get_repository_info',
    description: 'Get metadata about a GitHub repository including language, default branch, stars, and last update.',
    inputSchema: z.object({
      owner: z.string().describe('Repository owner'),
      repo: z.string().describe('Repository name'),
    }),
  },

  list_repository_files: {
    name: 'list_repository_files',
    description: 'List files and directories in a GitHub repository path.',
    inputSchema: z.object({
      owner: z.string().describe('Repository owner'),
      repo: z.string().describe('Repository name'),
      path: z.string().default('').describe('Path within repository (empty for root)'),
      ref: z.string().optional().describe('Git reference (branch, tag, or commit SHA)'),
    }),
  },

  get_file_content: {
    name: 'get_file_content',
    description: 'Get the content of a specific file from a GitHub repository.',
    inputSchema: z.object({
      owner: z.string().describe('Repository owner'),
      repo: z.string().describe('Repository name'),
      path: z.string().describe('File path within repository'),
      ref: z.string().optional().describe('Git reference (branch, tag, or commit SHA)'),
    }),
  },

  analyze_repository: {
    name: 'analyze_repository',
    description: 'Analyze a GitHub repository to detect project type, build configuration, and generate CI/CD recommendations.',
    inputSchema: z.object({
      owner: z.string().describe('Repository owner'),
      repo: z.string().describe('Repository name'),
    }),
  },

  list_branches: {
    name: 'list_branches',
    description: 'List all branches in a GitHub repository.',
    inputSchema: z.object({
      owner: z.string().describe('Repository owner'),
      repo: z.string().describe('Repository name'),
    }),
  },

  get_commit_history: {
    name: 'get_commit_history',
    description: 'Get recent commit history for a GitHub repository.',
    inputSchema: z.object({
      owner: z.string().describe('Repository owner'),
      repo: z.string().describe('Repository name'),
      branch: z.string().optional().describe('Branch name (optional)'),
      limit: z.number().default(10).describe('Number of commits to return'),
    }),
  },

  trigger_build_from_repo: {
    name: 'trigger_build_from_repo',
    description: 'Trigger a build pipeline for a GitHub repository. Clones the repo, detects project type, and creates a build task.',
    inputSchema: z.object({
      owner: z.string().describe('Repository owner'),
      repo: z.string().describe('Repository name'),
      branch: z.string().default('main').describe('Branch to build'),
      environment: z.enum(['development', 'staging', 'production']).default('development').describe('Target environment'),
      credentialPlaceholder: z.string().optional().describe('Credential placeholder for private repos'),
    }),
  },
};

export type GitHubToolName = keyof typeof githubTools;
