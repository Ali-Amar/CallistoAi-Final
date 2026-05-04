/**
 * Workflow MCP Tools
 * MCP tools for agentic workflow orchestration
 */

import { z } from 'zod';

export const workflowTools = {
  execute_workflow: {
    name: 'execute_workflow',
    description: 'Execute a complete deployment workflow from a GitHub URL. Includes clone, analyze, build, test, and deploy steps.',
    inputSchema: z.object({
      githubUrl: z.string().describe('GitHub repository URL (e.g., https://github.com/owner/repo)'),
      branch: z.string().default('main').describe('Branch to build and deploy'),
      environment: z.enum(['development', 'staging', 'production']).default('development').describe('Target environment'),
      deployTarget: z.string().default('docker').describe('Deployment target (runtime integration target or local target such as docker/kubernetes)'),
      skipTests: z.boolean().default(false).describe('Skip running tests'),
      namespace: z.string().default('default').describe('Kubernetes namespace when deployTarget is kubernetes'),
      replicaCount: z.number().default(1).describe('Desired deployment replicas'),
      servicePort: z.number().default(3000).describe('Container service port for generated deployment manifests'),
      imageTag: z.string().optional().describe('Optional image tag override (example: myorg/app:latest)'),
      applyKubernetesManifests: z.boolean().default(true).describe('Apply generated Kubernetes manifests automatically'),
      waitForRollout: z.boolean().default(true).describe('Wait for deployment rollout to finish'),
      autoCreateNamespace: z.boolean().default(true).describe('Create namespace if missing when deploying to Kubernetes'),
      integrationIds: z.array(z.string()).optional().describe('User-owned integration IDs to use for runtime deployment guidance'),
      documentationUrls: z.array(z.string()).optional().describe('Optional documentation URLs to enrich setup and IaC generation'),
      cloudProjectId: z.string().optional().describe('Optional cloud project/account identifier (for example: GCP project ID)'),
      cloudRegion: z.string().optional().describe('Optional cloud region to scope deployment guidance (for example: us-central1)'),
      provisioningFormat: z.enum(['terraform', 'pulumi', 'cloudformation', 'bicep', 'yaml']).default('terraform').describe('Preferred IaC format for generated provisioning artifacts'),
      credentials: z.object({
        github: z.string().optional().describe('GitHub credential placeholder'),
        docker: z.string().optional().describe('Docker registry credential placeholder'),
        kubernetes: z.string().optional().describe('Kubernetes credential placeholder'),
      }).optional().describe('Credential placeholders for private access'),
    }),
  },

  get_workflow_status: {
    name: 'get_workflow_status',
    description: 'Get the current status of a workflow execution.',
    inputSchema: z.object({
      workflowId: z.string().describe('Workflow execution ID'),
    }),
  },

  get_pipeline: {
    name: 'get_pipeline',
    description: 'Get a pipeline with all its nodes, edges, and status.',
    inputSchema: z.object({
      pipelineId: z.string().describe('Pipeline ID'),
    }),
  },

  list_pipelines: {
    name: 'list_pipelines',
    description: 'List recent pipeline executions.',
    inputSchema: z.object({
      limit: z.number().default(20).describe('Number of pipelines to return'),
      status: z.enum(['pending', 'running', 'completed', 'failed']).optional().describe('Filter by status'),
    }),
  },

  preflight_check: {
    name: 'preflight_check',
    description: 'Check for potential issues before executing a workflow based on historical error patterns.',
    inputSchema: z.object({
      githubUrl: z.string().describe('GitHub repository URL'),
      environment: z.enum(['development', 'staging', 'production']).optional().describe('Target environment'),
    }),
  },

  get_error_patterns: {
    name: 'get_error_patterns',
    description: 'Get common error patterns from previous workflow executions to help avoid issues.',
    inputSchema: z.object({
      limit: z.number().default(10).describe('Number of patterns to return'),
      nodeType: z.enum(['clone', 'analyze', 'build', 'test', 'deploy']).optional().describe('Filter by step type'),
    }),
  },

  add_error_resolution: {
    name: 'add_error_resolution',
    description: 'Add a resolution or suggested fix to an error pattern.',
    inputSchema: z.object({
      patternId: z.string().describe('Error pattern ID'),
      resolution: z.string().describe('Description of how to resolve the error'),
      suggestedFix: z.string().optional().describe('Suggested code or configuration fix'),
    }),
  },

  retry_step: {
    name: 'retry_step',
    description: 'Retry a failed pipeline step.',
    inputSchema: z.object({
      pipelineId: z.string().describe('Pipeline ID'),
      stepId: z.string().describe('Step/node ID to retry'),
    }),
  },

  cancel_workflow: {
    name: 'cancel_workflow',
    description: 'Cancel a running workflow.',
    inputSchema: z.object({
      workflowId: z.string().describe('Workflow ID to cancel'),
    }),
  },
};

export type WorkflowToolName = keyof typeof workflowTools;
