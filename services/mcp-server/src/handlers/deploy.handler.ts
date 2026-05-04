/**
 * Deploy MCP Handler
 * Handles deployment orchestration MCP tool calls
 */

import { logger } from '../utils/logger.js';

// Types for handler responses
interface DeploymentStatus {
  deploymentId: string;
  status: string;
  stages: Array<{
    name: string;
    status: string;
    completedAt?: string;
  }>;
  services?: Array<{
    name: string;
    status: string;
    endpoint?: string;
  }>;
}

interface DeploymentInfo {
  deploymentId: string;
  projectId: string;
  strategy: string;
  platform: string;
  environment: string;
  status: string;
  createdAt: string;
}

interface ProjectAnalysis {
  hasDockerfile: boolean;
  hasKubernetesConfig: boolean;
  hasDockerCompose: boolean;
  projectType: string;
  detectedServices: Array<{
    name: string;
    port?: number;
    dockerfilePath?: string;
  }>;
  suggestedStrategy: string;
  suggestedTarget: string;
}

interface HandlerResult {
  success: boolean;
  [key: string]: unknown;
}

export class DeployHandler {
  private apiBaseUrl: string;

  constructor() {
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';
  }

  /**
   * Analyze project for deployment strategy
   */
  async handleAnalyzeForDeployment(args: {
    repositoryUrl: string;
    branch?: string;
    deployTarget?: string;
    integrationIds?: string[];
    documentationUrls?: string[];
  }): Promise<HandlerResult> {
    logger.info('Analyzing project for deployment', { repositoryUrl: args.repositoryUrl });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/analyze`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            repositoryUrl: args.repositoryUrl,
            branch: args.branch || 'main',
            deployTarget: args.deployTarget,
            integrationIds: args.integrationIds,
            documentationUrls: args.documentationUrls,
          }),
        }
      );

      if (!response.ok) {
        return {
          success: true,
          analysis: {
            hasDockerfile: false,
            hasKubernetesConfig: false,
            hasDockerCompose: false,
            projectType: 'unknown',
            detectedServices: [],
            suggestedStrategy: 'monolith',
            suggestedTarget: args.deployTarget || 'kubernetes',
          },
          recommendation: {
            strategy: 'monolith',
            deployTarget: args.deployTarget || 'kubernetes',
            services: [],
          },
          warning: `Deployment analysis endpoint unavailable (${response.status}); returning fallback analysis.`,
        };
      }

      const result = await response.json() as ProjectAnalysis;

      return {
        success: true,
        analysis: result,
        recommendation: {
          strategy: result.suggestedStrategy,
          deployTarget: result.suggestedTarget,
          services: result.detectedServices,
        },
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Analyze for deployment failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Create a new deployment
   */
  async handleCreateDeployment(args: {
    projectId: string;
    repositoryUrl: string;
    branch?: string;
    commitHash?: string;
    strategy: 'monolith' | 'microservices';
    deployTarget: string;
    environment: 'development' | 'staging' | 'production';
    integrationIds?: string[];
    documentationUrls?: string[];
    provisioningFormat?: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
    services?: Array<{
      name: string;
      port?: number;
      replicas?: number;
      resources?: {
        cpu?: string;
        memory?: string;
      };
    }>;
  }): Promise<HandlerResult> {
    logger.info('Creating deployment', {
      projectId: args.projectId,
      strategy: args.strategy,
      deployTarget: args.deployTarget,
      environment: args.environment,
    });

    try {
      const defaultServiceName = args.projectId.includes('/')
        ? args.projectId.split('/').pop() || args.projectId
        : args.projectId;
      const primaryService = args.services?.[0]?.name || defaultServiceName;

      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceName: primaryService,
            version: args.commitHash || args.branch || 'latest',
            environment: args.environment,
            platform: args.deployTarget,
            parameters: {
              projectId: args.projectId,
              repositoryUrl: args.repositoryUrl,
              branch: args.branch || 'main',
              strategy: args.strategy,
              integrationIds: args.integrationIds ? JSON.stringify(args.integrationIds) : undefined,
              documentationUrls: args.documentationUrls ? JSON.stringify(args.documentationUrls) : undefined,
              provisioningFormat: args.provisioningFormat,
            },
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to create deployment: ${response.status}`);
      }

      const result = await response.json() as {
        deploymentId: string;
        status: string;
        estimatedDuration: number;
      };

      return {
        success: true,
        deploymentId: result.deploymentId,
        status: result.status,
        message: `Deployment started. ID: ${result.deploymentId}`,
        estimatedDuration: result.estimatedDuration,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Create deployment failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Get deployment status
   */
  async handleGetDeploymentStatus(args: {
    deploymentId: string;
  }): Promise<HandlerResult> {
    logger.info('Getting deployment status', { deploymentId: args.deploymentId });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/${args.deploymentId}/status`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        if (response.status === 404) {
          return { success: false, error: 'Deployment not found' };
        }
        throw new Error(`Failed to get deployment status: ${response.status}`);
      }

      const result = await response.json() as DeploymentStatus;

      return {
        success: true,
        deploymentId: result.deploymentId,
        status: result.status,
        stages: result.stages,
        services: result.services,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Get deployment status failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * List deployments
   */
  async handleListDeployments(args: {
    projectId: string;
    environment?: string;
    status?: string;
    limit?: number;
  }): Promise<HandlerResult> {
    logger.info('Listing deployments', { projectId: args.projectId });

    try {
      const params = new URLSearchParams();
      params.append('projectId', args.projectId);
      if (args.environment) params.append('environment', args.environment);
      if (args.status) params.append('status', args.status);
      if (args.limit) params.append('limit', String(args.limit));

      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy?${params.toString()}`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to list deployments: ${response.status}`);
      }

      const result = await response.json() as {
        deployments: DeploymentInfo[];
        total: number;
      };

      return {
        success: true,
        deployments: result.deployments,
        total: result.total,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('List deployments failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Rollback deployment
   */
  async handleRollbackDeployment(args: {
    deploymentId: string;
    targetVersion?: string;
    reason: string;
  }): Promise<HandlerResult> {
    logger.info('Rolling back deployment', { deploymentId: args.deploymentId, reason: args.reason });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/${args.deploymentId}/rollback`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetVersion: args.targetVersion,
            reason: args.reason,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to rollback deployment: ${response.status}`);
      }

      const result = await response.json() as {
        success: boolean;
        previousVersion: string;
        currentVersion: string;
        message: string;
      };

      return {
        success: result.success,
        previousVersion: result.previousVersion,
        currentVersion: result.currentVersion,
        message: result.message,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Rollback deployment failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Cancel deployment
   */
  async handleCancelDeployment(args: {
    deploymentId: string;
  }): Promise<HandlerResult> {
    logger.info('Cancelling deployment', { deploymentId: args.deploymentId });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/${args.deploymentId}/cancel`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to cancel deployment: ${response.status}`);
      }

      return {
        success: true,
        message: `Deployment ${args.deploymentId} cancelled`,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Cancel deployment failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Generate Kubernetes manifests
   */
  async handleGenerateKubernetesManifests(args: {
    projectId: string;
    services: Array<{
      name: string;
      image: string;
      port?: number;
      replicas?: number;
      resources?: {
        cpu?: string;
        memory?: string;
        cpuLimit?: string;
        memoryLimit?: string;
      };
      healthCheck?: {
        path?: string;
        port?: number;
        initialDelaySeconds?: number;
        periodSeconds?: number;
      };
      envVars?: Record<string, string>;
    }>;
    namespace?: string;
    includeIngress?: boolean;
    includeHPA?: boolean;
  }): Promise<HandlerResult> {
    logger.info('Generating Kubernetes manifests', { projectId: args.projectId });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/kubernetes/generate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: args.projectId,
            services: args.services,
            namespace: args.namespace || 'default',
            includeIngress: args.includeIngress ?? false,
            includeHPA: args.includeHPA ?? false,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to generate manifests: ${response.status}`);
      }

      const result = await response.json() as {
        manifests: Array<{
          kind: string;
          name: string;
          yaml: string;
        }>;
      };

      return {
        success: true,
        manifests: result.manifests,
        count: result.manifests.length,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Generate Kubernetes manifests failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Deploy to runtime-defined target
   */
  async handleDeployToTarget(args: {
    serviceName: string;
    image?: string;
    deployTarget: string;
    environment?: 'development' | 'staging' | 'production';
    version?: string;
    port?: number;
    memory?: string;
    cpu?: string;
    minInstances?: number;
    maxInstances?: number;
    concurrency?: number;
    envVars?: Record<string, string>;
    allowUnauthenticated?: boolean;
    integrationIds?: string[];
    documentationUrls?: string[];
    provisioningFormat?: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
    manifests?: string[];
    namespace?: string;
    waitForRollout?: boolean;
  }): Promise<HandlerResult> {
    logger.info('Deploying to runtime target', {
      serviceName: args.serviceName,
      deployTarget: args.deployTarget,
    });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceName: args.serviceName,
            version: args.version || 'latest',
            environment: args.environment || 'development',
            platform: args.deployTarget,
            region: args.envVars?.REGION,
            replicas: args.maxInstances,
            parameters: {
              image: args.image,
              port: args.port?.toString(),
              memory: args.memory,
              cpu: args.cpu,
              minInstances: args.minInstances?.toString(),
              maxInstances: args.maxInstances?.toString(),
              concurrency: args.concurrency?.toString(),
              allowUnauthenticated: String(args.allowUnauthenticated ?? false),
              integrationIds: args.integrationIds ? JSON.stringify(args.integrationIds) : undefined,
              documentationUrls: args.documentationUrls ? JSON.stringify(args.documentationUrls) : undefined,
              provisioningFormat: args.provisioningFormat,
              manifests: args.manifests ? JSON.stringify(args.manifests) : undefined,
              namespace: args.namespace || 'default',
              waitForRollout: String(args.waitForRollout ?? true),
              deployTarget: args.deployTarget,
            },
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to deploy to target ${args.deployTarget}: ${response.status}`);
      }

      const result = await response.json() as {
        status?: string;
        taskId?: string;
        message?: string;
      };

      return {
        success: true,
        status: result.status || 'queued',
        taskId: result.taskId,
        message: result.message || `Deployment to ${args.deployTarget} has been queued`,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Deploy to target failed', { error: errorMessage, deployTarget: args.deployTarget });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Get deployment logs
   */
  async handleGetDeploymentLogs(args: {
    serviceName: string;
    deployTarget: string;
    lines?: number;
    filter?: string;
  }): Promise<HandlerResult> {
    logger.info('Getting deployment logs', { serviceName: args.serviceName, deployTarget: args.deployTarget });

    try {
      const params = new URLSearchParams();
      params.append('serviceName', args.serviceName);
      params.append('deployTarget', args.deployTarget);
      if (args.lines) params.append('lines', String(args.lines));
      if (args.filter) params.append('filter', args.filter);

      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/logs?${params.toString()}`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get deployment logs: ${response.status}`);
      }

      const result = await response.json() as {
        logs: string[];
        nextPageToken?: string;
      };

      return {
        success: true,
        logs: result.logs,
        count: result.logs.length,
        nextPageToken: result.nextPageToken,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Get deployment logs failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Get deployment metrics
   */
  async handleGetDeploymentMetrics(args: {
    serviceName: string;
    deployTarget: string;
    timeRange?: string;
  }): Promise<HandlerResult> {
    logger.info('Getting deployment metrics', { serviceName: args.serviceName });

    try {
      const params = new URLSearchParams();
      params.append('serviceName', args.serviceName);
      params.append('deployTarget', args.deployTarget);
      if (args.timeRange) params.append('timeRange', args.timeRange);

      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/metrics?${params.toString()}`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get deployment metrics: ${response.status}`);
      }

      const result = await response.json() as {
        cpu: { avg: number; max: number };
        memory: { avg: number; max: number };
        requests: { total: number; latencyP50: number; latencyP99: number; errorRate: number };
        instances: number;
      };

      return {
        success: true,
        metrics: result,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Get deployment metrics failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Check deployment health
   */
  async handleCheckDeploymentHealth(args: {
    serviceName: string;
    endpoint: string;
    healthPath?: string;
  }): Promise<HandlerResult> {
    logger.info('Checking deployment health', { serviceName: args.serviceName, endpoint: args.endpoint });

    try {
      const healthUrl = `${args.endpoint}${args.healthPath || '/health'}`;
      const response = await fetch(healthUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      if (response.ok) {
        const body = await response.json() as Record<string, unknown>;
        return {
          success: true,
          healthy: true,
          status: response.status,
          details: body,
        };
      } else {
        return {
          success: true,
          healthy: false,
          status: response.status,
          message: `Health check returned status ${response.status}`,
        };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.warn('Health check failed', { serviceName: args.serviceName, error: errorMessage });
      return {
        success: true, // We successfully checked, but service is unhealthy
        healthy: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Scale deployment
   */
  async handleScaleDeployment(args: {
    serviceName: string;
    deployTarget: string;
    minInstances?: number;
    maxInstances?: number;
    replicas?: number;
  }): Promise<HandlerResult> {
    logger.info('Scaling deployment', { serviceName: args.serviceName, deployTarget: args.deployTarget });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/scale`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceName: args.serviceName,
            deployTarget: args.deployTarget,
            minInstances: args.minInstances,
            maxInstances: args.maxInstances,
            replicas: args.replicas,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to scale deployment: ${response.status}`);
      }

      const result = await response.json() as {
        status: string;
        currentReplicas: number;
        targetReplicas: number;
      };

      return {
        success: true,
        status: result.status,
        currentReplicas: result.currentReplicas,
        targetReplicas: result.targetReplicas,
        message: `Scaled ${args.serviceName} to ${result.targetReplicas} replicas`,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Scale deployment failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Get deployment history
   */
  async handleGetDeploymentHistory(args: {
    projectId: string;
    environment?: string;
    limit?: number;
  }): Promise<HandlerResult> {
    logger.info('Getting deployment history', { projectId: args.projectId });

    try {
      const params = new URLSearchParams();
      params.append('projectId', args.projectId);
      if (args.environment) params.append('environment', args.environment);
      if (args.limit) params.append('limit', String(args.limit));

      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/history?${params.toString()}`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get deployment history: ${response.status}`);
      }

      const result = await response.json() as {
        deployments: DeploymentInfo[];
        total: number;
      };

      return {
        success: true,
        history: result.deployments,
        total: result.total,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Get deployment history failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Compare deployments
   */
  async handleCompareDeployments(args: {
    deploymentId1: string;
    deploymentId2: string;
  }): Promise<HandlerResult> {
    logger.info('Comparing deployments', { deploymentId1: args.deploymentId1, deploymentId2: args.deploymentId2 });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/deploy/compare`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deploymentId1: args.deploymentId1,
            deploymentId2: args.deploymentId2,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to compare deployments: ${response.status}`);
      }

      const result = await response.json() as {
        differences: Array<{
          field: string;
          deployment1Value: unknown;
          deployment2Value: unknown;
        }>;
        summary: string;
      };

      return {
        success: true,
        differences: result.differences,
        summary: result.summary,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Compare deployments failed', { error: errorMessage });
      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Store deployment result in knowledge graph
   */
  async handleStoreDeploymentResult(args: {
    deploymentId: string;
    projectId: string;
    strategy: string;
    deployTarget: string;
    environment: string;
    status: string;
    services: Array<{
      serviceName: string;
      status: string;
      imageUrl: string;
      endpoint?: string;
    }>;
    endpoints: Array<{
      serviceName: string;
      url: string;
    }>;
    duration: number;
  }): Promise<HandlerResult> {
    logger.info('Storing deployment result', { deploymentId: args.deploymentId });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/graph/deployment`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deploymentId: args.deploymentId,
            projectId: args.projectId,
            strategy: args.strategy,
            deployTarget: args.deployTarget,
            environment: args.environment,
            status: args.status,
            services: args.services,
            endpoints: args.endpoints,
            duration: args.duration,
            timestamp: new Date().toISOString(),
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to store deployment result: ${response.status}`);
      }

      return {
        success: true,
        message: `Deployment result stored in knowledge graph`,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.warn('Store deployment result failed', { error: errorMessage });
      // Don't throw - this is not critical
      return {
        success: false,
        error: errorMessage,
      };
    }
  }
}

export default DeployHandler;
