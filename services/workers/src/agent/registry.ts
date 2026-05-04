export type WorkerAgentId =
  | 'build-agent'
  | 'test-agent'
  | 'deploy-agent'
  | 'architecture-decision-agent'
  | 'secrets-manager-agent'
  | 'documentation-reader-agent'
  | 'integrations-agent'
  | 'project-download-agent'
  | 'master-agent';

export interface WorkerAgentDescriptor {
  id: WorkerAgentId;
  name: string;
  owner: 'api' | 'workers' | 'hybrid';
  topic?: string;
  description: string;
}

const WORKER_AGENT_REGISTRY: WorkerAgentDescriptor[] = [
  {
    id: 'build-agent',
    name: 'Build Agent',
    owner: 'workers',
    topic: 'build_task',
    description: 'Consumes build tasks and orchestrates Jenkins build execution.',
  },
  {
    id: 'test-agent',
    name: 'Test Agent',
    owner: 'workers',
    topic: 'test_task',
    description: 'Consumes test tasks and executes test pipelines.',
  },
  {
    id: 'deploy-agent',
    name: 'Deploy Agent',
    owner: 'workers',
    topic: 'deploy_task',
    description: 'Consumes deploy tasks and executes deployment operations.',
  },
  {
    id: 'architecture-decision-agent',
    name: 'Architecture Decision Agent',
    owner: 'api',
    description: 'Runs architecture detection and deployment strategy decisions in API layer.',
  },
  {
    id: 'secrets-manager-agent',
    name: 'Secrets Manager Agent',
    owner: 'api',
    description: 'Validates and manages secure credential contracts in API layer.',
  },
  {
    id: 'documentation-reader-agent',
    name: 'Documentation Reader Agent',
    owner: 'api',
    description: 'Reads and extracts documentation instructions for execution plans.',
  },
  {
    id: 'integrations-agent',
    name: 'Integrations Agent',
    owner: 'api',
    description: 'Builds dynamic runtime integrations from live documentation and integration metadata.',
  },
  {
    id: 'project-download-agent',
    name: 'Project Download Agent',
    owner: 'api',
    description: 'Downloads source repositories and prepares local analysis context.',
  },
  {
    id: 'master-agent',
    name: 'Master Agent',
    owner: 'hybrid',
    description: 'Coordinates API orchestration agents and worker-executed task agents.',
  },
];

export function listWorkerAgents(): WorkerAgentDescriptor[] {
  return WORKER_AGENT_REGISTRY;
}

export function getWorkerAgent(agentId: WorkerAgentId): WorkerAgentDescriptor | undefined {
  return WORKER_AGENT_REGISTRY.find((agent) => agent.id === agentId);
}
