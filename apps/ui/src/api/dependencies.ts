import { apiClient } from './client';

export interface ServiceNode {
  id: string;
  name: string;
  type: string;
  status: 'healthy' | 'degraded' | 'down';
  version?: string;
  repository?: string;
  lastBuildTime?: string;
  metadata?: Record<string, any>;
}

export interface DependencyEdge {
  from: string;
  to: string;
  type: 'depends_on' | 'uses' | 'calls' | 'deploys_to';
  metadata?: Record<string, any>;
}

export interface DependencyGraph {
  services: ServiceNode[];
  dependencies: DependencyEdge[];
}

export interface ServiceDetails {
  service: ServiceNode;
  dependencies: string[];
  dependents: string[];
}

export interface ImpactAnalysis {
  directImpact: string[];
  transitiveImpact: string[];
  depth: number;
}

export interface InstructionNode {
  id: string;
  type: 'build' | 'test' | 'deploy' | 'rollback';
  serviceName: string;
  instructions: string;
  conditions?: Record<string, any>;
  priority?: number;
  metadata?: Record<string, any>;
}

export const dependenciesAPI = {
  /**
   * Get all services with their dependencies
   */
  async getAllDependencies(): Promise<DependencyGraph> {
    const response = await apiClient.get('/dependencies');
    return response.data.data;
  },

  /**
   * Get detailed information about a specific service
   */
  async getServiceDetails(serviceName: string): Promise<ServiceDetails> {
    const response = await apiClient.get(`/dependencies/${serviceName}`);
    return response.data.data;
  },

  /**
   * Create or update a service node
   */
  async createOrUpdateService(service: Omit<ServiceNode, 'lastBuildTime'>): Promise<ServiceNode> {
    const response = await apiClient.post('/dependencies/services', service);
    return response.data.data;
  },

  /**
   * Create a dependency relationship
   */
  async createDependency(edge: DependencyEdge): Promise<void> {
    await apiClient.post('/dependencies/relationships', edge);
  },

  /**
   * Get impact analysis for a service
   */
  async getImpactAnalysis(serviceName: string): Promise<ImpactAnalysis> {
    const response = await apiClient.get(`/dependencies/${serviceName}/impact`);
    return response.data.data;
  },

  /**
   * Get dependency depth for a service
   */
  async getDependencyDepth(serviceName: string): Promise<number> {
    const response = await apiClient.get(`/dependencies/${serviceName}/depth`);
    return response.data.data.depth;
  },

  /**
   * Find circular dependencies
   */
  async findCircularDependencies(): Promise<{ cycles: string[][]; count: number }> {
    const response = await apiClient.get('/dependencies/analysis/circular');
    return response.data.data;
  },

  /**
   * Get instructions for a service
   */
  async getInstructions(
    serviceName: string,
    type?: 'build' | 'test' | 'deploy' | 'rollback'
  ): Promise<InstructionNode[]> {
    const params = type ? { type } : {};
    const response = await apiClient.get(`/dependencies/${serviceName}/instructions`, { params });
    return response.data.data;
  },

  /**
   * Create or update an instruction
   */
  async createOrUpdateInstruction(instruction: InstructionNode): Promise<InstructionNode> {
    const response = await apiClient.post('/dependencies/instructions', instruction);
    return response.data.data;
  },
};
