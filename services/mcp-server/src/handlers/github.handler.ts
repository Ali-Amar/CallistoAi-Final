/**
 * GitHub MCP Handler
 * Handles GitHub-related MCP tool calls
 */

import { logger } from '../utils/logger.js';

interface GitHubClient {
  getRepository(owner: string, repo: string): Promise<any>;
  listBranches(owner: string, repo: string): Promise<any[]>;
  getCommits(owner: string, repo: string, options: any): Promise<any[]>;
  getContents(owner: string, repo: string, path: string, ref?: string): Promise<any>;
  getFileContent(owner: string, repo: string, path: string, ref?: string): Promise<any>;
  cloneRepository(userId: string, request: any): Promise<any>;
  analyzeRepository(owner: string, repo: string): Promise<any>;
}

export class GitHubHandler {
  private client: GitHubClient | null = null;
  private apiBaseUrl: string;

  constructor(client?: GitHubClient) {
    this.client = client || null;
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';
  }

  async handleCloneRepository(args: {
    owner: string;
    repo: string;
    branch?: string;
    depth?: number;
    credentialPlaceholder?: string;
  }): Promise<any> {
    logger.info('Cloning repository', { owner: args.owner, repo: args.repo });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/github/repos/clone`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // In real implementation, would pass auth token
        },
        body: JSON.stringify({
          owner: args.owner,
          repo: args.repo,
          branch: args.branch || 'main',
          depth: args.depth,
          credentialPlaceholder: args.credentialPlaceholder,
        }),
      });

      if (!response.ok) {
        throw new Error(`Clone failed: ${response.status}`);
      }

      const result = await response.json() as {
        result: {
          path: string;
          repository: any;
          projectType: string;
          buildConfig: any;
        };
      };
      return {
        success: true,
        path: result.result.path,
        repository: result.result.repository,
        projectType: result.result.projectType,
        buildConfig: result.result.buildConfig,
      };
    } catch (error: any) {
      logger.error('Clone repository failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetRepositoryInfo(args: { owner: string; repo: string }): Promise<any> {
    logger.info('Getting repository info', { owner: args.owner, repo: args.repo });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/github/repos/${args.owner}/${args.repo}`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get repository: ${response.status}`);
      }

      const result = await response.json() as { repository: any };
      return {
        success: true,
        repository: result.repository,
      };
    } catch (error: any) {
      logger.error('Get repository info failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleListRepositoryFiles(args: {
    owner: string;
    repo: string;
    path?: string;
    ref?: string;
  }): Promise<any> {
    logger.info('Listing repository files', { owner: args.owner, repo: args.repo, path: args.path });

    try {
      const pathParam = args.path || '';
      const refParam = args.ref ? `?ref=${args.ref}` : '';
      
      const response = await fetch(
        `${this.apiBaseUrl}/api/github/repos/${args.owner}/${args.repo}/contents/${pathParam}${refParam}`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to list files: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('List repository files failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetFileContent(args: {
    owner: string;
    repo: string;
    path: string;
    ref?: string;
  }): Promise<any> {
    logger.info('Getting file content', { owner: args.owner, repo: args.repo, path: args.path });

    try {
      const refParam = args.ref ? `?ref=${args.ref}` : '';
      
      const response = await fetch(
        `${this.apiBaseUrl}/api/github/repos/${args.owner}/${args.repo}/contents/${args.path}${refParam}`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get file: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Get file content failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleAnalyzeRepository(args: { owner: string; repo: string }): Promise<any> {
    logger.info('Analyzing repository', { owner: args.owner, repo: args.repo });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/github/repos/${args.owner}/${args.repo}/analyze`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Analysis failed: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Analyze repository failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleListBranches(args: { owner: string; repo: string }): Promise<any> {
    logger.info('Listing branches', { owner: args.owner, repo: args.repo });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/github/repos/${args.owner}/${args.repo}/branches`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to list branches: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('List branches failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetCommitHistory(args: {
    owner: string;
    repo: string;
    branch?: string;
    limit?: number;
  }): Promise<any> {
    logger.info('Getting commit history', { owner: args.owner, repo: args.repo });

    try {
      const params = new URLSearchParams();
      if (args.branch) params.append('sha', args.branch);
      if (args.limit) params.append('per_page', String(args.limit));

      const response = await fetch(
        `${this.apiBaseUrl}/api/github/repos/${args.owner}/${args.repo}/commits?${params.toString()}`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get commits: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Get commit history failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleTriggerBuildFromRepo(args: {
    owner: string;
    repo: string;
    branch?: string;
    environment?: string;
    credentialPlaceholder?: string;
  }): Promise<any> {
    logger.info('Triggering build from repository', { owner: args.owner, repo: args.repo });

    try {
      // First analyze the repository
      const analysisResponse = await fetch(
        `${this.apiBaseUrl}/api/github/repos/${args.owner}/${args.repo}/analyze`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!analysisResponse.ok) {
        throw new Error('Repository analysis failed');
      }

      const analysis = await analysisResponse.json() as { analysis?: { projectType?: string } };

      // Clone the repository
      const cloneResponse = await fetch(`${this.apiBaseUrl}/api/github/repos/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: args.owner,
          repo: args.repo,
          branch: args.branch || 'main',
          credentialPlaceholder: args.credentialPlaceholder,
        }),
      });

      if (!cloneResponse.ok) {
        throw new Error('Repository clone failed');
      }

      const cloneResult = await cloneResponse.json() as { result?: { path?: string } };

      // Trigger build via the builds API
      const buildResponse = await fetch(`${this.apiBaseUrl}/api/builds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceName: args.repo,
          environment: args.environment || 'development',
          commitHash: 'HEAD',
          source: 'mcp-github-trigger',
          metadata: {
            repository: `${args.owner}/${args.repo}`,
            branch: args.branch || 'main',
            projectType: analysis.analysis?.projectType,
            localPath: cloneResult.result?.path,
          },
        }),
      });

      if (!buildResponse.ok) {
        throw new Error('Build trigger failed');
      }

      const buildResult = await buildResponse.json() as { taskId?: string };

      return {
        success: true,
        message: `Build triggered for ${args.owner}/${args.repo}`,
        analysis: analysis.analysis,
        clonePath: cloneResult.result?.path,
        buildTaskId: buildResult.taskId,
      };
    } catch (error: any) {
      logger.error('Trigger build from repo failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
