import { logger } from '../utils/logger.js';

interface HandlerResult {
  success: boolean;
  [key: string]: unknown;
}

export class ServiceAgentsHandler {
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

  async handleListServiceAgents(): Promise<HandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/agent/service-agents`, {
        headers: this.buildHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Failed to list service agents: ${response.status}`);
      }

      return await response.json() as HandlerResult;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('List service agents failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  async handleExecuteServiceAgent(args: {
    agentId:
      | 'build-agent'
      | 'test-agent'
      | 'deploy-agent'
      | 'architecture-decision-agent'
      | 'iac-generator-agent'
      | 'secrets-manager-agent'
      | 'documentation-reader-agent'
      | 'integrations-agent'
      | 'project-download-agent'
      | 'master-agent';
    input?: Record<string, unknown>;
  }): Promise<HandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/agent/service-agents/execute`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({
          agentId: args.agentId,
          input: args.input || {},
        }),
      });

      const body = await response.json() as HandlerResult;

      if (!response.ok) {
        return {
          ...body,
          success: false,
        };
      }

      return body;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Execute service agent failed', { error: errorMessage, agentId: args.agentId });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }
}
