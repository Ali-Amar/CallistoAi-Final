/**
 * Deploy MCP Tools
 * MCP tools for deployment orchestration and management
 */

import { z } from 'zod';

export const deployTools = {
  analyze_for_deployment: {
    name: 'analyze_for_deployment',
    description: 'Analyze a project to determine an optimal deployment strategy and integration-driven deployment target.',
    inputSchema: z.object({
      repositoryUrl: z.string().describe('GitHub repository URL'),
      branch: z.string().default('main').describe('Branch to analyze'),
      deployTarget: z.string().optional().describe('Optional deployment target hint (for example: kubernetes, docker, onprem, edge, custom)'),
      integrationIds: z.array(z.string()).optional().describe('Runtime integration IDs to use for analysis context'),
      documentationUrls: z.array(z.string().url()).optional().describe('Optional deployment documentation URLs for guidance context'),
    }),
  },

  create_deployment: {
    name: 'create_deployment',
    description: 'Create a new deployment for a project. Publishes a deployment task to the deploy queue.',
    inputSchema: z.object({
      projectId: z.string().describe('Project identifier (e.g., owner/repo)'),
      repositoryUrl: z.string().describe('GitHub repository URL'),
      branch: z.string().default('main').describe('Branch to deploy'),
      commitHash: z.string().optional().describe('Specific commit to deploy'),
      strategy: z.enum(['monolith', 'microservices']).describe('Deployment strategy'),
      deployTarget: z.string().describe('Target deployment runtime (for example: kubernetes, docker, onprem, edge, custom)'),
      environment: z.enum(['development', 'staging', 'production']).describe('Target environment'),
      integrationIds: z.array(z.string()).optional().describe('Runtime integration IDs to use for deployment access/instructions'),
      documentationUrls: z.array(z.string().url()).optional().describe('Optional deployment documentation URLs used for runtime guidance'),
      provisioningFormat: z.enum(['terraform', 'pulumi', 'cloudformation', 'bicep', 'yaml']).optional().describe('Preferred infrastructure template format for generated guidance'),
      services: z.array(z.object({
        name: z.string(),
        port: z.number().default(8080),
        replicas: z.number().default(1),
        resources: z.object({
          cpu: z.string().default('100m'),
          memory: z.string().default('256Mi'),
        }).optional(),
      })).optional().describe('Service configurations for microservices'),
    }),
  },

  get_deployment_status: {
    name: 'get_deployment_status',
    description: 'Get the current status of a deployment including stage progress.',
    inputSchema: z.object({
      deploymentId: z.string().describe('Deployment ID'),
    }),
  },

  list_deployments: {
    name: 'list_deployments',
    description: 'List deployments for a project with optional filtering.',
    inputSchema: z.object({
      projectId: z.string().describe('Project identifier'),
      environment: z.enum(['development', 'staging', 'production']).optional().describe('Filter by environment'),
      status: z.enum(['pending', 'running', 'success', 'failed']).optional().describe('Filter by status'),
      limit: z.number().default(10).describe('Number of results to return'),
    }),
  },

  rollback_deployment: {
    name: 'rollback_deployment',
    description: 'Rollback a deployment to a previous version.',
    inputSchema: z.object({
      deploymentId: z.string().describe('Current deployment ID to rollback'),
      targetVersion: z.string().optional().describe('Target version/revision to rollback to'),
      reason: z.string().describe('Reason for rollback'),
    }),
  },

  cancel_deployment: {
    name: 'cancel_deployment',
    description: 'Cancel an in-progress deployment.',
    inputSchema: z.object({
      deploymentId: z.string().describe('Deployment ID to cancel'),
    }),
  },

  generate_kubernetes_manifests: {
    name: 'generate_kubernetes_manifests',
    description: 'Generate Kubernetes deployment manifests for a project.',
    inputSchema: z.object({
      projectId: z.string().describe('Project identifier'),
      services: z.array(z.object({
        name: z.string(),
        image: z.string(),
        port: z.number().default(8080),
        replicas: z.number().default(1),
        resources: z.object({
          cpu: z.string().default('100m'),
          memory: z.string().default('256Mi'),
          cpuLimit: z.string().default('500m'),
          memoryLimit: z.string().default('512Mi'),
        }).optional(),
        healthCheck: z.object({
          path: z.string().default('/health'),
          port: z.number().optional(),
          initialDelaySeconds: z.number().default(10),
          periodSeconds: z.number().default(10),
        }).optional(),
        envVars: z.record(z.string()).optional(),
      })).describe('Service configurations'),
      namespace: z.string().default('default').describe('Kubernetes namespace'),
      includeIngress: z.boolean().default(false).describe('Generate Ingress resource'),
      includeHPA: z.boolean().default(false).describe('Generate HorizontalPodAutoscaler'),
    }),
  },

  deploy_to_target: {
    name: 'deploy_to_target',
    description: 'Deploy a service to a runtime-defined target using user integrations and API-driven instructions.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      image: z.string().optional().describe('Optional container image URL'),
      deployTarget: z.string().describe('Deployment target identifier (for example: kubernetes, docker, onprem, edge, custom)'),
      environment: z.enum(['development', 'staging', 'production']).default('development').describe('Target environment'),
      version: z.string().default('latest').describe('Version tag or identifier for deployment artifact'),
      port: z.number().default(8080).describe('Container port'),
      memory: z.string().default('512Mi').describe('Memory allocation'),
      cpu: z.string().default('1').describe('CPU allocation'),
      minInstances: z.number().default(0).describe('Minimum instances'),
      maxInstances: z.number().default(10).describe('Maximum instances'),
      concurrency: z.number().default(80).describe('Max concurrent requests per instance'),
      envVars: z.record(z.string()).optional().describe('Environment variables'),
      allowUnauthenticated: z.boolean().default(false).describe('Allow public access where supported'),
      integrationIds: z.array(z.string()).optional().describe('Runtime integration IDs for target auth/access'),
      documentationUrls: z.array(z.string().url()).optional().describe('Optional deployment documentation URLs used for guidance'),
      provisioningFormat: z.enum(['terraform', 'pulumi', 'cloudformation', 'bicep', 'yaml']).optional().describe('Preferred infrastructure template format for generated guidance'),
      manifests: z.array(z.string()).optional().describe('Optional manifest content for manifest-driven targets'),
      namespace: z.string().default('default').describe('Target namespace'),
      waitForRollout: z.boolean().default(true).describe('Wait for deployment rollout when supported'),
    }),
  },

  get_deployment_logs: {
    name: 'get_deployment_logs',
    description: 'Get logs from a deployed service.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      deployTarget: z.string().describe('Deployment target identifier'),
      lines: z.number().default(100).describe('Number of log lines'),
      filter: z.string().optional().describe('Log filter expression'),
    }),
  },

  get_deployment_metrics: {
    name: 'get_deployment_metrics',
    description: 'Get metrics for a deployed service including CPU, memory, and request counts.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      deployTarget: z.string().describe('Deployment target identifier'),
      timeRange: z.enum(['1h', '6h', '24h', '7d']).default('24h').describe('Time range'),
    }),
  },

  check_deployment_health: {
    name: 'check_deployment_health',
    description: 'Check the health status of a deployed service.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      endpoint: z.string().describe('Service endpoint URL'),
      healthPath: z.string().default('/health').describe('Health check path'),
    }),
  },

  scale_deployment: {
    name: 'scale_deployment',
    description: 'Scale a deployment up or down.',
    inputSchema: z.object({
      serviceName: z.string().describe('Service name'),
      deployTarget: z.string().describe('Deployment target identifier'),
      minInstances: z.number().optional().describe('Minimum instances'),
      maxInstances: z.number().optional().describe('Maximum instances'),
      replicas: z.number().optional().describe('Target replicas where supported'),
    }),
  },

  get_deployment_history: {
    name: 'get_deployment_history',
    description: 'Get deployment history for a project.',
    inputSchema: z.object({
      projectId: z.string().describe('Project identifier'),
      environment: z.enum(['development', 'staging', 'production']).optional().describe('Filter by environment'),
      limit: z.number().default(10).describe('Number of results'),
    }),
  },

  compare_deployments: {
    name: 'compare_deployments',
    description: 'Compare two deployments to see configuration and version differences.',
    inputSchema: z.object({
      deploymentId1: z.string().describe('First deployment ID'),
      deploymentId2: z.string().describe('Second deployment ID'),
    }),
  },

  store_deployment_result: {
    name: 'store_deployment_result',
    description: 'Store deployment result in the knowledge graph for learning and analysis.',
    inputSchema: z.object({
      deploymentId: z.string().describe('Deployment ID'),
      projectId: z.string().describe('Project ID'),
      strategy: z.enum(['monolith', 'microservices']).describe('Deployment strategy'),
      deployTarget: z.string().describe('Deployment target identifier'),
      environment: z.enum(['development', 'staging', 'production']).describe('Environment'),
      status: z.enum(['success', 'failed', 'rolled_back']).describe('Final status'),
      services: z.array(z.object({
        serviceName: z.string(),
        status: z.string(),
        imageUrl: z.string(),
        endpoint: z.string().optional(),
      })).describe('Service deployment results'),
      endpoints: z.array(z.object({
        serviceName: z.string(),
        url: z.string(),
      })).describe('Deployment endpoints'),
      duration: z.number().describe('Total deployment duration in ms'),
    }),
  },
};

export type DeployToolName = keyof typeof deployTools;
