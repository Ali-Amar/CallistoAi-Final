/**
 * Project MCP Handler
 * Handles downloaded project lifecycle tool calls
 */

import { logger } from '../utils/logger.js';

interface HandlerResult {
  success: boolean;
  [key: string]: unknown;
}

export class ProjectHandler {
  private apiBaseUrl: string;
  private apiAuthToken: string | undefined;

  constructor() {
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';
    this.apiAuthToken = process.env.API_AUTH_TOKEN;
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiAuthToken) {
      headers.Authorization = `Bearer ${this.apiAuthToken}`;
    }

    return headers;
  }

  private async requestJson(path: string, init?: RequestInit, failureLabel?: string): Promise<HandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}${path}`, {
        ...init,
        headers: {
          ...this.buildHeaders(),
          ...(init?.headers || {}),
        },
      });

      return await response.json() as HandlerResult;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error(failureLabel || 'Project request failed', { error: errorMessage, path });
      return { success: false, error: errorMessage };
    }
  }

  async handleDownloadProject(args: { githubUrl: string; branch?: string; depth?: number }): Promise<HandlerResult> {
    return this.requestJson(
      '/api/projects/download',
      { method: 'POST', body: JSON.stringify(args) },
      'Download project failed'
    );
  }

  async handleUpdateProject(args: { projectId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/projects/${encodeURIComponent(args.projectId)}/update`,
      { method: 'POST' },
      'Update project failed'
    );
  }

  async handleListProjects(): Promise<HandlerResult> {
    return this.requestJson('/api/projects/list', undefined, 'List projects failed');
  }

  async handleGetProjectTree(args: { projectId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/projects/${encodeURIComponent(args.projectId)}/tree`,
      undefined,
      'Get project tree failed'
    );
  }

  async handleGetProjectFile(args: { projectId: string; path: string }): Promise<HandlerResult> {
    const params = new URLSearchParams({ path: args.path });
    return this.requestJson(
      `/api/projects/${encodeURIComponent(args.projectId)}/file?${params.toString()}`,
      undefined,
      'Get project file failed'
    );
  }

  async handleGetProjectStatus(args: { projectId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/projects/${encodeURIComponent(args.projectId)}/status`,
      undefined,
      'Get project status failed'
    );
  }
}