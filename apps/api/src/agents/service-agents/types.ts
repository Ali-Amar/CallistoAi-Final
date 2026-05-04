export type ServiceAgentId =
  | 'build-agent'
  | 'test-agent'
  | 'deploy-agent'
  | 'architecture-decision-agent'
  | 'secrets-manager-agent'
  | 'documentation-reader-agent'
  | 'integrations-agent'
  | 'iac-generator-agent'
  | 'project-download-agent'
  | 'master-agent';

export interface ServiceAgentDescriptor {
  id: ServiceAgentId;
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

export interface ServiceAgentExecutionRequest {
  agentId: ServiceAgentId;
  input: Record<string, unknown>;
}

export interface ServiceAgentExecutionResult {
  success: boolean;
  agentId: ServiceAgentId;
  summary: string;
  data?: Record<string, unknown>;
  error?: string;
  startedAt: string;
  completedAt: string;
}
