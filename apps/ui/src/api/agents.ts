import { apiClient } from './client';

export type AppAgentId =
  | 'build-agent'
  | 'test-agent'
  | 'deploy-agent'
  | 'architecture-decision-agent'
  | 'secrets-manager-agent'
  | 'documentation-reader-agent'
  | 'integrations-agent'
  | 'project-download-agent'
  | 'master-agent';

export interface AppAgentDescriptor {
  id: AppAgentId;
  name: string;
  category: 'execution' | 'analysis' | 'security' | 'orchestration';
  service: string;
  description: string;
  mcpToolName: 'execute_service_agent';
  workerTopic?: string;
  inputSchema: Record<string, string>;
  defaultInput?: Record<string, unknown>;
  examples: string[];
}

export interface AppAgentListResponse {
  success: boolean;
  count: number;
  agents: AppAgentDescriptor[];
  timestamp: string;
}

export interface AppAgentExecutionResult {
  success: boolean;
  agentId: AppAgentId;
  summary: string;
  data?: Record<string, unknown>;
  error?: string;
  startedAt: string;
  completedAt: string;
}

export const agentsAPI = {
  listAgents: async (): Promise<AppAgentListResponse> => {
    const { data } = await apiClient.get<AppAgentListResponse>('/agent/service-agents');
    return data;
  },

  executeAgent: async (agentId: AppAgentId, input: Record<string, unknown>): Promise<AppAgentExecutionResult> => {
    const { data } = await apiClient.post<AppAgentExecutionResult>('/agent/service-agents/execute', {
      agentId,
      input,
    });
    return data;
  },
};
