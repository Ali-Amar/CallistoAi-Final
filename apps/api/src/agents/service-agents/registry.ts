import fs from 'fs';
import path from 'path';
import { getGitHubService } from '../../services/github.service.js';
import { workflowOrchestrator } from '../../services/workflow-orchestrator.service.js';
import { tavilyService, type CloudProviderInstruction, type IaCTemplate } from '../../services/tavily.service.js';
import { projectDownloadService } from '../../services/project-download.service.js';
import { architectureDetectorService, type ArchitectureReport } from '../../services/architecture-detector.service.js';
import { integrationService } from '../../services/integration.service.js';
import { neo4jService } from '../../services/neo4j.service.js';
import { buildAgent } from '../orchestrator/build-agent.js';
import { testAgent } from '../orchestrator/test-agent.js';
import { deployAgent } from '../orchestrator/deploy-agent.js';
import { callLLM } from '../llm/openrouter.js';
import { logger } from '../../utils/logger.js';
import {
  CredentialType,
  REQUIRED_FIELDS,
  generatePlaceholder,
  validateCredentialData,
} from '../../types/credential.types.js';
import type {
  ServiceAgentDescriptor,
  ServiceAgentExecutionRequest,
  ServiceAgentExecutionResult,
  ServiceAgentId,
} from './types.js';

interface DocumentationSearchPrompt {
  id: string;
  title: string;
  query: string;
  targetAction: string;
  requiredHandlers: string[];
}

type IacFormat = 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';

const DOCUMENTATION_READER_TEST_PROMPTS: DocumentationSearchPrompt[] = [
  {
    id: 'login-auth-flow',
    title: 'Login and Authentication Flow',
    query: 'GCP login authentication flow with OAuth and service account token setup for API access',
    targetAction: 'authentication',
    requiredHandlers: ['login-handler', 'auth-token-handler'],
  },
  {
    id: 'cli-connection-flow',
    title: 'CLI Connection Workflow',
    query: 'gcloud CLI connection workflow auth login set project and verify account setup',
    targetAction: 'cli-connection',
    requiredHandlers: ['cli-connection-handler', 'project-context-handler'],
  },
  {
    id: 'iac-acceptor-gcp-handlers',
    title: 'IaC Acceptor + GCP Runtime Handlers',
    query: 'GCP IaC acceptor workflow with Cloud Run setup handler, Cloud Storage handler, and GKE setup handler APIs and commands',
    targetAction: 'iac',
    requiredHandlers: ['iac-acceptor-handler', 'cloud-run-setup-handler', 'cloud-storage-handler', 'gke-setup-handler'],
  },
];

async function resolveProjectPath(projectId: string): Promise<string | null> {
  try {
    const records = await neo4jService.executeQuery<any>(
      `MATCH (p:DownloadedProject {id: $projectId}) RETURN p.localPath as localPath`,
      { projectId }
    );

    if (records.length > 0 && records[0]?.localPath) {
      return records[0].localPath as string;
    }
  } catch (error) {
    logger.warn('Failed to resolve project path for IaC generation', { projectId, error });
  }

  return null;
}

function deriveIacContext(report: ArchitectureReport | null): { resourceType: string; docUrl: string } {
  const deployTarget = report?.deploymentStrategy?.deployTarget?.toLowerCase() || '';
  const architecture = report?.primaryArchitecture || 'monolithic';

  if (deployTarget.includes('cloud run')) {
    return { resourceType: 'GCP Cloud Run Service', docUrl: 'https://cloud.google.com/run/docs' };
  }

  if (deployTarget.includes('kubernetes') || architecture === 'microservices' || architecture === 'service_mesh') {
    return { resourceType: 'Kubernetes Deployment', docUrl: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/' };
  }

  if (deployTarget.includes('lambda') || architecture === 'serverless') {
    return { resourceType: 'AWS Lambda Function', docUrl: 'https://docs.aws.amazon.com/lambda/latest/dg/welcome.html' };
  }

  if (deployTarget.includes('azure')) {
    return { resourceType: 'Azure Container App', docUrl: 'https://learn.microsoft.com/en-us/azure/container-apps/' };
  }

  return {
    resourceType: 'Compute Instance',
    docUrl: 'https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/instance',
  };
}

function buildVariablesTf(variables: Record<string, any>): string {
  const keys = Object.keys(variables || {});
  if (keys.length === 0) {
    return '# No variables detected in generated template\n';
  }

  const blocks = keys.map((key) => {
    const variable = variables[key] || {};
    const type = typeof variable.type === 'string' ? variable.type : 'string';
    const description = typeof variable.description === 'string' ? variable.description : '';
    const hasDefault = Object.prototype.hasOwnProperty.call(variable, 'default');
    const defaultValue = hasDefault
      ? (typeof variable.default === 'string' ? `"${variable.default}"` : JSON.stringify(variable.default))
      : null;

    return [
      `variable "${key}" {`,
      `  type = ${type}`,
      description ? `  description = "${description}"` : '',
      defaultValue !== null ? `  default = ${defaultValue}` : '',
      '}',
    ].filter(Boolean).join('\n');
  });

  return `${blocks.join('\n\n')}\n`;
}

function buildOutputsTf(outputs: Record<string, string>): string {
  const keys = Object.keys(outputs || {});
  if (keys.length === 0) {
    return '# No outputs detected in generated template\n';
  }

  const blocks = keys.map((key) => {
    const value = outputs[key] || '""';
    return [
      `output "${key}" {`,
      `  value = ${value}`,
      '}',
    ].join('\n');
  });

  return `${blocks.join('\n\n')}\n`;
}

function buildTfvarsExample(variables: Record<string, any>): string {
  const keys = Object.keys(variables || {});
  if (keys.length === 0) {
    return '# No variables required\n';
  }

  return `${keys.map((key) => {
    const variable = variables[key] || {};
    const value = Object.prototype.hasOwnProperty.call(variable, 'default') ? variable.default : '<fill-me>';
    if (typeof value === 'string') {
      return `${key} = "${value}"`;
    }
    return `${key} = ${JSON.stringify(value)}`;
  }).join('\n')}\n`;
}

const SERVICE_AGENTS: ServiceAgentDescriptor[] = [
  {
    id: 'build-agent',
    name: 'Build Agent',
    category: 'execution',
    service: 'agents/orchestrator/build-agent',
    description: 'Triggers intelligent build execution and queue orchestration.',
    mcpToolName: 'execute_service_agent',
    workerTopic: 'build_task',
    inputSchema: {
      serviceName: 'string (required) - service or project name',
      commitHash: 'string (optional) - commit hash or branch, default HEAD',
      environment: 'development | staging | production (optional)',
      parameters: 'object (optional) - build parameters map',
      requestedBy: 'string (optional)',
    },
    defaultInput: {
      serviceName: 'api',
      commitHash: 'main',
      environment: 'development',
    },
    examples: [
      'Trigger build for api on main branch in development',
    ],
  },
  {
    id: 'test-agent',
    name: 'Test Agent',
    category: 'execution',
    service: 'agents/orchestrator/test-agent',
    description: 'Runs test workflows and publishes test tasks for workers.',
    mcpToolName: 'execute_service_agent',
    workerTopic: 'test_task',
    inputSchema: {
      serviceName: 'string (required) - service or project name',
      testType: 'unit | integration | e2e | performance | security (optional)',
      commitHash: 'string (optional) - commit hash or branch, default HEAD',
      environment: 'development | staging | production (optional)',
      testSuite: 'string (optional)',
      parameters: 'object (optional) - test parameters map',
      requestedBy: 'string (optional)',
    },
    defaultInput: {
      serviceName: 'api',
      testType: 'unit',
      environment: 'development',
    },
    examples: [
      'Run unit tests for api in development',
    ],
  },
  {
    id: 'deploy-agent',
    name: 'Deploy Agent',
    category: 'execution',
    service: 'agents/orchestrator/deploy-agent',
    description: 'Executes deployment analysis and submits deploy tasks for workers.',
    mcpToolName: 'execute_service_agent',
    workerTopic: 'deploy_task',
    inputSchema: {
      serviceName: 'string (required) - service or project name',
      version: 'string (optional) - version or tag, default latest',
      environment: 'development | staging | production (optional)',
      deployTarget: 'string (optional) - cloud-run/gke/docker/kubernetes/custom',
      region: 'string (optional)',
      replicas: 'number (optional)',
      parameters: 'object (optional)',
      requestedBy: 'string (optional)',
    },
    defaultInput: {
      serviceName: 'api',
      version: 'latest',
      environment: 'development',
      deployTarget: 'docker',
    },
    examples: [
      'Deploy api latest to docker in development',
    ],
  },
  {
    id: 'architecture-decision-agent',
    name: 'Architecture Decision Agent',
    category: 'analysis',
    service: 'services/architecture-detector.service',
    description: 'Detects architecture and recommends deployment strategy decisions.',
    mcpToolName: 'execute_service_agent',
    inputSchema: {
      githubUrl: 'string (optional) - repository URL for remote analysis',
      localPath: 'string (optional) - local path for deep architecture detection',
      projectId: 'string (optional) - custom project identifier',
      environment: 'development | staging | production (optional)',
    },
    defaultInput: {
      githubUrl: 'https://github.com/Ibrahim77890/CallistoAI',
      environment: 'development',
    },
    examples: [
      'Analyze architecture decisions for a GitHub repository',
    ],
  },
  {
    id: 'iac-generator-agent',
    name: 'IaC Generator Agent',
    category: 'analysis',
    service: 'services/tavily.service + integrations.routes',
    description: 'Generates Terraform, Pulumi, or CloudFormation files into the downloaded project based on architecture analysis.',
    mcpToolName: 'execute_service_agent',
    inputSchema: {
      projectId: 'string (required) - downloaded project identifier',
      localPath: 'string (optional) - direct project path override',
      format: 'terraform | pulumi | cloudformation | bicep | yaml (optional, default terraform)',
      docUrl: 'string (optional) - documentation source URL override',
      resourceType: 'string (optional) - target infrastructure resource type override',
      outputDir: 'string (optional) - custom output directory',
    },
    defaultInput: {
      format: 'terraform',
    },
    examples: [
      'Generate Terraform IaC files for a downloaded project and write them into infra/terraform',
    ],
  },
  {
    id: 'secrets-manager-agent',
    name: 'Secrets Manager Agent',
    category: 'security',
    service: 'types/credential.types',
    description: 'Validates secret schema, required fields, and placeholder strategy for secure storage.',
    mcpToolName: 'execute_service_agent',
    inputSchema: {
      credentialType: 'string (optional) - github/aws/azure/gcp/docker/custom',
      credentialName: 'string (optional) - label used for placeholder generation',
      credentialData: 'object (optional) - key/value data for validation checks',
    },
    defaultInput: {
      credentialType: 'github',
      credentialName: 'primary_ci',
      credentialData: {
        token: '***',
      },
    },
    examples: [
      'Validate required fields for a GitHub token secret',
    ],
  },
  {
    id: 'documentation-reader-agent',
    name: 'Documentation Reader Agent',
    category: 'analysis',
    service: 'services/tavily.service',
    description: 'Tavily + OpenRouter documentation intelligence for login, CLI connection, IaC acceptor, Cloud Run, Cloud Storage, and GKE handlers.',
    mcpToolName: 'execute_service_agent',
    inputSchema: {
      docUrl: 'string (optional) - seed documentation URL',
      provider: 'string (optional) - gcp/aws/azure/custom provider hint',
      targetAction: 'string (optional) - deploy/test/build/setup',
      useDefaultPrompts: 'boolean (optional, default true) - run built-in login/CLI/IaC prompts',
      prompts: 'string[] (optional) - additional search prompts',
    },
    defaultInput: {
      docUrl: 'https://cloud.google.com/docs',
      provider: 'gcp',
      targetAction: 'setup',
      useDefaultPrompts: true,
      prompts: [
        'Find current GCP Cloud Run service deployment API prerequisites',
      ],
    },
    examples: [
      'Run Documentation Reader with prompts for login, CLI connection, and IaC acceptor handlers',
    ],
  },
  {
    id: 'integrations-agent',
    name: 'Integrations Agent',
    category: 'orchestration',
    service: 'services/integration.service',
    description: 'Creates dynamic runtime integrations by combining documentation intelligence with persisted integration metadata.',
    mcpToolName: 'execute_service_agent',
    inputSchema: {
      userId: 'string (optional) - integration owner id',
      integrationName: 'string (required) - integration display name',
      sourceUrl: 'string (required) - documentation or provider source URL',
      provider: 'string (optional) - gcp/aws/azure/custom provider hint',
      integrationType: 'documentation | api | cli | iac (optional)',
      targetAction: 'string (optional) - setup/deploy/authentication/cli-connection',
      useDocumentationReader: 'boolean (optional, default true) - bootstrap from docs analysis',
      prompts: 'string[] (optional) - custom prompts for documentation reader',
    },
    defaultInput: {
      userId: 'service-agent-user',
      integrationName: 'dynamic-gcp-runtime-integration',
      sourceUrl: 'https://cloud.google.com/docs',
      provider: 'gcp',
      integrationType: 'documentation',
      targetAction: 'setup',
      useDocumentationReader: true,
    },
    examples: [
      'Create a dynamic integration that uses documentation intelligence instead of hardcoded n8n mappings',
    ],
  },
  {
    id: 'project-download-agent',
    name: 'Project Download Agent',
    category: 'execution',
    service: 'services/project-download.service',
    description: 'Downloads source repositories and triggers architecture/code-graph preparation.',
    mcpToolName: 'execute_service_agent',
    inputSchema: {
      repoUrl: 'string (required) - repository URL',
      branch: 'string (optional)',
      platform: 'github | gitlab | azure_devops | bitbucket | generic_git (optional)',
      credentials: 'object (optional)',
      projectId: 'string (optional)',
    },
    defaultInput: {
      repoUrl: 'https://github.com/Ibrahim77890/CallistoAI',
      branch: 'main',
      platform: 'github',
    },
    examples: [
      'Download a repository and prepare it for workflow execution',
    ],
  },
  {
    id: 'master-agent',
    name: 'Master Agent',
    category: 'orchestration',
    service: 'services/workflow-orchestrator.service',
    description: 'Manager/orchestrator agent that coordinates architecture, build, test, deploy, and download agents.',
    mcpToolName: 'execute_service_agent',
    inputSchema: {
      githubUrl: 'string (optional) - repository URL for architecture/workflow',
      repoUrl: 'string (optional) - repository URL for download',
      serviceName: 'string (optional) - target service for build/test/deploy',
      commitHash: 'string (optional)',
      environment: 'development | staging | production (optional)',
      testType: 'unit | integration | e2e | performance | security (optional)',
      version: 'string (optional)',
      deployTarget: 'string (optional)',
      runArchitecture: 'boolean (optional, default true)',
      runBuild: 'boolean (optional, default true)',
      runTest: 'boolean (optional, default true)',
      runDeploy: 'boolean (optional, default false)',
      runProjectDownload: 'boolean (optional, default false)',
    },
    defaultInput: {
      githubUrl: 'https://github.com/Ibrahim77890/CallistoAI',
      repoUrl: 'https://github.com/Ibrahim77890/CallistoAI',
      serviceName: 'api',
      commitHash: 'main',
      environment: 'development',
      testType: 'unit',
      version: 'latest',
      deployTarget: 'docker',
      runArchitecture: true,
      runBuild: true,
      runTest: true,
      runDeploy: false,
      runProjectDownload: false,
    },
    examples: [
      'Run a full coordinated pipeline orchestration from one request',
    ],
  },
];

function isServiceAgentId(value: string): value is ServiceAgentId {
  return SERVICE_AGENTS.some((agent) => agent.id === value);
}

function normalizeEnvironment(input: unknown): 'development' | 'staging' | 'production' {
  const value = typeof input === 'string' ? input.toLowerCase().trim() : '';
  if (value === 'production' || value === 'prod') return 'production';
  if (value === 'staging' || value === 'stage') return 'staging';
  return 'development';
}

function normalizeTestType(input: unknown): 'unit' | 'integration' | 'e2e' | 'performance' | 'security' {
  const value = typeof input === 'string' ? input.toLowerCase().trim() : 'unit';
  if (value === 'integration' || value === 'e2e' || value === 'performance' || value === 'security') {
    return value;
  }
  return 'unit';
}

function normalizeCredentialType(input: unknown): CredentialType {
  const value = typeof input === 'string' ? input.toLowerCase().trim() : CredentialType.CUSTOM;
  const values = Object.values(CredentialType);
  if (values.includes(value as CredentialType)) {
    return value as CredentialType;
  }
  return CredentialType.CUSTOM;
}

function normalizeIntegrationType(input: unknown): 'documentation' | 'api' | 'cli' | 'iac' {
  const value = typeof input === 'string' ? input.toLowerCase().trim() : 'documentation';
  if (value === 'api' || value === 'cli' || value === 'iac') {
    return value;
  }
  return 'documentation';
}

function inferProviderFromUrl(input: string): string {
  const value = input.toLowerCase();
  if (value.includes('cloud.google.com') || value.includes('googleapis.com') || value.includes('gcp')) {
    return 'gcp';
  }
  if (value.includes('aws.amazon.com') || value.includes('docs.aws') || value.includes('amazonaws.com') || value.includes('aws')) {
    return 'aws';
  }
  if (value.includes('azure.microsoft.com') || value.includes('learn.microsoft.com') || value.includes('azure')) {
    return 'azure';
  }
  return 'custom';
}

function getString(input: unknown, fallback: string): string {
  if (typeof input === 'string' && input.trim().length > 0) {
    return input.trim();
  }
  return fallback;
}

export class ServiceAgentRegistry {
  listAgents(): ServiceAgentDescriptor[] {
    return SERVICE_AGENTS;
  }

  async execute(request: ServiceAgentExecutionRequest): Promise<ServiceAgentExecutionResult> {
    const startedAt = new Date().toISOString();

    if (!isServiceAgentId(request.agentId)) {
      return {
        success: false,
        agentId: request.agentId,
        summary: 'Unknown service agent',
        error: `Unknown service agent: ${request.agentId}`,
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    try {
      switch (request.agentId) {
        case 'build-agent':
          return await this.executeBuildAgent(request.input, startedAt);
        case 'test-agent':
          return await this.executeTestAgent(request.input, startedAt);
        case 'deploy-agent':
          return await this.executeDeployAgent(request.input, startedAt);
        case 'architecture-decision-agent':
          return await this.executeArchitectureDecisionAgent(request.input, startedAt);
          case 'iac-generator-agent':
            return await this.executeIacGeneratorAgent(request.input, startedAt);
        case 'secrets-manager-agent':
          return await this.executeSecretsManagerAgent(request.input, startedAt);
        case 'documentation-reader-agent':
          return await this.executeDocumentationReaderAgent(request.input, startedAt);
        case 'integrations-agent':
          return await this.executeIntegrationsAgent(request.input, startedAt);
        case 'project-download-agent':
          return await this.executeProjectDownloadAgent(request.input, startedAt);
        case 'master-agent':
          return await this.executeMasterAgent(request.input, startedAt);
        default:
          return {
            success: false,
            agentId: request.agentId,
            summary: 'Unhandled service agent',
            error: `Unhandled service agent: ${request.agentId}`,
            startedAt,
            completedAt: new Date().toISOString(),
          };
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Service agent execution failed', {
        agentId: request.agentId,
        error: message,
      });

      return {
        success: false,
        agentId: request.agentId,
        summary: 'Service agent execution failed',
        error: message,
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }
  }

  private async executeBuildAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const serviceName = getString(input.serviceName, '');
    if (!serviceName) {
      return {
        success: false,
        agentId: 'build-agent',
        summary: 'serviceName is required',
        error: 'Input validation failed: serviceName is required',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const commitHash = getString(input.commitHash, 'HEAD');
    const environment = normalizeEnvironment(input.environment);
    const parameters = input.parameters && typeof input.parameters === 'object'
      ? (input.parameters as Record<string, string>)
      : undefined;
    const requestedBy = typeof input.requestedBy === 'string' ? input.requestedBy : 'service-agent';

    const result = await buildAgent.execute({
      serviceName,
      commitHash,
      environment,
      parameters,
      requestedBy,
    });

    const success = !result.error;
    const shouldBuild = result.analysis?.shouldBuild !== false;

    return {
      success,
      agentId: 'build-agent',
      summary: success
        ? (shouldBuild ? `Build queued for ${serviceName}` : `Build skipped for ${serviceName}`)
        : 'Build agent failed',
      data: {
        taskId: result.taskId,
        analysis: result.analysis,
        buildTask: result.buildTask,
        messages: result.messages.map((msg) => msg.content),
      },
      error: result.error,
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private async executeTestAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const serviceName = getString(input.serviceName, '');
    if (!serviceName) {
      return {
        success: false,
        agentId: 'test-agent',
        summary: 'serviceName is required',
        error: 'Input validation failed: serviceName is required',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const testType = normalizeTestType(input.testType);
    const environment = normalizeEnvironment(input.environment);
    const commitHash = typeof input.commitHash === 'string' ? input.commitHash : undefined;
    const testSuite = typeof input.testSuite === 'string' ? input.testSuite : undefined;
    const parameters = input.parameters && typeof input.parameters === 'object'
      ? (input.parameters as Record<string, string>)
      : undefined;
    const requestedBy = typeof input.requestedBy === 'string' ? input.requestedBy : 'service-agent';

    const result = await testAgent.execute(
      serviceName,
      testType,
      environment,
      commitHash,
      testSuite,
      parameters,
      requestedBy
    );

    return {
      success: !result.error,
      agentId: 'test-agent',
      summary: result.error
        ? 'Test agent failed'
        : (result.analysis?.shouldExecute === false ? `Tests skipped for ${serviceName}` : `Tests queued for ${serviceName}`),
      data: {
        taskId: result.taskId,
        analysis: result.analysis,
        testTask: result.testTask,
        messages: result.messages.map((msg) => msg.content),
      },
      error: result.error,
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private async executeDeployAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const serviceName = getString(input.serviceName, '');
    if (!serviceName) {
      return {
        success: false,
        agentId: 'deploy-agent',
        summary: 'serviceName is required',
        error: 'Input validation failed: serviceName is required',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const version = getString(input.version, 'latest');
    const environment = normalizeEnvironment(input.environment);
    const deployTarget = getString(input.deployTarget, 'docker');
    const region = typeof input.region === 'string' ? input.region : undefined;
    const replicas = typeof input.replicas === 'number' ? input.replicas : undefined;
    const parameters = input.parameters && typeof input.parameters === 'object'
      ? (input.parameters as Record<string, string>)
      : undefined;
    const requestedBy = typeof input.requestedBy === 'string' ? input.requestedBy : 'service-agent';

    const result = await deployAgent.execute(
      serviceName,
      version,
      environment,
      deployTarget,
      region,
      replicas,
      parameters,
      requestedBy
    );

    return {
      success: !result.error,
      agentId: 'deploy-agent',
      summary: result.error
        ? 'Deploy agent failed'
        : (result.analysis?.shouldDeploy === false ? `Deployment skipped for ${serviceName}` : `Deployment queued for ${serviceName}`),
      data: {
        taskId: result.taskId,
        analysis: result.analysis,
        deployTask: result.deployTask,
        messages: result.messages.map((msg) => msg.content),
      },
      error: result.error,
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private async executeArchitectureDecisionAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const localPath = typeof input.localPath === 'string' ? input.localPath.trim() : '';
    const githubUrl = typeof input.githubUrl === 'string' ? input.githubUrl.trim() : '';

    if (!localPath && !githubUrl) {
      return {
        success: false,
        agentId: 'architecture-decision-agent',
        summary: 'githubUrl or localPath is required',
        error: 'Input validation failed: githubUrl or localPath is required',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const environment = normalizeEnvironment(input.environment);
    const projectId = getString(
      input.projectId,
      localPath ? path.basename(localPath) : 'remote-repository'
    );

    if (localPath) {
      if (!fs.existsSync(localPath)) {
        return {
          success: false,
          agentId: 'architecture-decision-agent',
          summary: 'localPath does not exist',
          error: `Input validation failed: localPath does not exist (${localPath})`,
          startedAt,
          completedAt: new Date().toISOString(),
        };
      }

      const report = await architectureDetectorService.detectArchitecture(projectId, localPath);
      return {
        success: true,
        agentId: 'architecture-decision-agent',
        summary: `Detected ${report.primaryArchitecture} architecture (confidence ${Math.round(report.confidence * 100)}%)`,
        data: {
          source: 'local-path',
          environment,
          report,
          deploymentStrategy: report.deploymentStrategy,
        },
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const githubService = getGitHubService();
    const [repository, analysis, preflight] = await Promise.all([
      githubService.getRepositoryFromUrl(githubUrl),
      githubService.analyzeRepositoryFromUrl(githubUrl),
      workflowOrchestrator.preflightCheck({ githubUrl, environment }),
    ]);

    return {
      success: true,
      agentId: 'architecture-decision-agent',
      summary: `Repository ${repository.full_name} analyzed as ${analysis.projectType.type}`,
      data: {
        source: 'github-url',
        environment,
        repository: {
          name: repository.name,
          fullName: repository.full_name,
          defaultBranch: repository.default_branch,
          language: repository.language,
          private: repository.private,
        },
        analysis,
        preflight,
      },
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private async executeIacGeneratorAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const projectId = typeof input.projectId === 'string' ? input.projectId.trim() : '';
    const localPath = typeof input.localPath === 'string' ? input.localPath.trim() : '';
    const format = (typeof input.format === 'string' ? input.format : 'terraform') as IacFormat;

    if (!projectId && !localPath) {
      return {
        success: false,
        agentId: 'iac-generator-agent',
        summary: 'projectId or localPath is required',
        error: 'Input validation failed: projectId or localPath is required',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const projectPath = localPath || await resolveProjectPath(projectId);
    if (!projectPath || !fs.existsSync(projectPath)) {
      return {
        success: false,
        agentId: 'iac-generator-agent',
        summary: 'Project path not found',
        error: `Project path not found for IaC generation (${projectId || localPath})`,
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const existingReport = projectId ? await architectureDetectorService.getReport(projectId).catch(() => null) : null;
    const report = existingReport || await architectureDetectorService.detectArchitecture(projectId || path.basename(projectPath), projectPath);
    const derived = deriveIacContext(report);
    const docUrl = typeof input.docUrl === 'string' && input.docUrl.trim() ? input.docUrl.trim() : derived.docUrl;
    const resourceType = typeof input.resourceType === 'string' && input.resourceType.trim()
      ? input.resourceType.trim()
      : derived.resourceType;
    const outputDir = typeof input.outputDir === 'string' && input.outputDir.trim()
      ? input.outputDir.trim()
      : path.join(projectPath, 'infra', format);

    const template: IaCTemplate = await tavilyService.generateIaCTemplate(docUrl, resourceType, format);

    await fs.promises.mkdir(outputDir, { recursive: true });

    const files: Record<string, string> = {
      'main.tf': template.content,
      'variables.tf': buildVariablesTf(template.variables),
      'outputs.tf': buildOutputsTf(template.outputs),
      'terraform.tfvars.example': buildTfvarsExample(template.variables),
    };

    const writtenFiles: string[] = [];
    for (const [name, content] of Object.entries(files)) {
      const filePath = path.join(outputDir, name);
      await fs.promises.writeFile(filePath, content, 'utf-8');
      writtenFiles.push(filePath);
    }

    return {
      success: true,
      agentId: 'iac-generator-agent',
      summary: `Generated ${format} IaC files in ${outputDir}`,
      data: {
        projectId: projectId || path.basename(projectPath),
        projectPath,
        architecture: {
          primaryArchitecture: report.primaryArchitecture,
          deployTarget: report.deploymentStrategy.deployTarget,
        },
        templateContext: {
          docUrl,
          resourceType,
          format,
          provider: template.provider,
        },
        output: {
          directory: outputDir,
          files: writtenFiles,
        },
        template,
      },
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private async executeSecretsManagerAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const credentialType = normalizeCredentialType(input.credentialType);
    const credentialName = getString(input.credentialName, 'default_secret');
    const requiredFields = REQUIRED_FIELDS[credentialType] || [];
    const placeholder = generatePlaceholder(credentialType, credentialName);

    const credentialData = input.credentialData && typeof input.credentialData === 'object'
      ? Object.fromEntries(
          Object.entries(input.credentialData as Record<string, unknown>)
            .map(([key, value]) => [key, typeof value === 'string' ? value : String(value ?? '')])
        )
      : undefined;

    const validation = credentialData
      ? validateCredentialData(credentialType, credentialData)
      : { valid: false, missingFields: requiredFields };

    return {
      success: true,
      agentId: 'secrets-manager-agent',
      summary: credentialData
        ? (validation.valid
          ? `Credential payload valid for type ${credentialType}`
          : `Credential payload missing fields: ${validation.missingFields.join(', ')}`)
        : `Secret schema generated for type ${credentialType}`,
      data: {
        credentialType,
        credentialName,
        placeholder,
        requiredFields,
        validation,
        secureHandling: {
          llmAccess: 'placeholders only',
          recommendation: 'Store values in credential or secret vault routes, not in plain-text config',
        },
      },
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private async executeDocumentationReaderAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const docUrl = getString(input.docUrl, '');
    const targetAction = getString(input.targetAction, 'setup');
    const provider = getString(input.provider, docUrl ? inferProviderFromUrl(docUrl) : 'gcp');
    const useDefaultPrompts = input.useDefaultPrompts !== false;
    const customPromptTexts = Array.isArray(input.prompts)
      ? input.prompts.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      : [];

    const customPrompts: DocumentationSearchPrompt[] = customPromptTexts.map((prompt, index) => ({
      id: `custom-${index + 1}`,
      title: `Custom Prompt ${index + 1}`,
      query: prompt.trim(),
      targetAction,
      requiredHandlers: [],
    }));

    const promptPlan = [
      ...(useDefaultPrompts ? DOCUMENTATION_READER_TEST_PROMPTS : []),
      ...customPrompts,
    ];

    if (promptPlan.length === 0) {
      promptPlan.push({
        id: 'single-target-action',
        title: 'Target Action Prompt',
        query: `${provider} ${targetAction} setup API and CLI instructions`,
        targetAction,
        requiredHandlers: [],
      });
    }

    if (tavilyService.isConfigured()) {
      const scenarioResults: Array<Record<string, unknown>> = [];
      const collectedInstructions: CloudProviderInstruction[] = [];

      // Execute all Tavily searches in parallel to avoid timeout
      const searchPromises = promptPlan.map(async (prompt) => {
        try {
          const searchResult = await tavilyService.searchCloudDocs(provider, prompt.query);
          const primaryDocUrl = docUrl || searchResult.results[0]?.url || '';

          if (!primaryDocUrl) {
            return {
              promptId: prompt.id,
              title: prompt.title,
              targetAction: prompt.targetAction,
              success: false,
              error: 'No usable documentation URL found in search results',
              sources: searchResult.results.slice(0, 3).map((result) => ({
                title: result.title,
                url: result.url,
                score: result.score,
              })),
              instructions: [] as CloudProviderInstruction[],
            };
          }

          const instructions = await tavilyService.analyzeDocumentationForInstructions(primaryDocUrl, prompt.targetAction);

          return {
            promptId: prompt.id,
            title: prompt.title,
            query: prompt.query,
            targetAction: prompt.targetAction,
            requiredHandlers: prompt.requiredHandlers,
            success: true,
            docUrl: primaryDocUrl,
            answer: searchResult.answer,
            instructionCount: instructions.length,
            sources: searchResult.results.slice(0, 5).map((result) => ({
              title: result.title,
              url: result.url,
              score: result.score,
            })),
            instructions,
          };
        } catch (error: unknown) {
          return {
            promptId: prompt.id,
            title: prompt.title,
            query: prompt.query,
            targetAction: prompt.targetAction,
            requiredHandlers: prompt.requiredHandlers,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown Tavily error',
            instructions: [] as CloudProviderInstruction[],
          };
        }
      });

      // Wait for all searches in parallel
      const results = await Promise.all(searchPromises);

      // Process results
      for (const result of results) {
        scenarioResults.push({
          promptId: result.promptId,
          title: result.title,
          targetAction: result.targetAction,
          success: result.success,
          error: result.error,
          query: result.query,
          requiredHandlers: result.requiredHandlers,
          docUrl: result.docUrl,
          answer: result.answer,
          instructionCount: result.instructionCount,
          sources: result.sources,
        });

        if (result.instructions && result.instructions.length > 0) {
          collectedInstructions.push(...result.instructions);
        }
      }

      const dedupedInstructions = collectedInstructions.filter((instruction, index, all) => {
        const key = `${instruction.action}|${instruction.service}|${instruction.cliCommand || ''}|${instruction.apiEndpoint || ''}`;
        return all.findIndex((candidate) => (
          `${candidate.action}|${candidate.service}|${candidate.cliCommand || ''}|${candidate.apiEndpoint || ''}` === key
        )) === index;
      });

      const handlerBlueprint = this.buildDocumentationHandlerBlueprint(dedupedInstructions);

      const scenarioDigest = scenarioResults.map((scenario) => ({
        promptId: scenario.promptId,
        title: scenario.title,
        targetAction: scenario.targetAction,
        success: scenario.success,
        instructionCount: scenario.instructionCount,
        topSources: Array.isArray(scenario.sources)
          ? (scenario.sources as Array<Record<string, unknown>>).slice(0, 2)
          : [],
      }));

      let openRouterSynthesis: Record<string, unknown> = {
        success: false,
        engine: 'openrouter',
        error: 'OpenRouter synthesis was not executed',
      };

      try {
        const llmResponse = await callLLM(
          [
            {
              role: 'system',
              content: 'You are a cloud integration architect. Produce strict JSON only with keys: summary, loginHandler, cliConnectionHandler, iacAcceptorHandler, cloudRunSetupHandler, cloudStorageHandler, gkeSetupHandler, dynamicIntegrationPlan.',
            },
            {
              role: 'user',
              content: `Provider: ${provider}\nTargetAction: ${targetAction}\nScenarios: ${JSON.stringify(scenarioDigest)}\nInstructions: ${JSON.stringify(dedupedInstructions.slice(0, 24))}\nBlueprint: ${JSON.stringify(handlerBlueprint)}`,
            },
          ],
          {
            temperature: 0.2,
            maxTokens: 1400,
          }
        );

        const cleanedContent = llmResponse.content
          .trim()
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/\s*```$/i, '');

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(cleanedContent) as Record<string, unknown>;
        } catch {
          parsed = { summary: llmResponse.content };
        }

        openRouterSynthesis = {
          success: true,
          engine: 'openrouter',
          usage: llmResponse.usage,
          result: parsed,
        };
      } catch (error: unknown) {
        openRouterSynthesis = {
          success: false,
          engine: 'openrouter',
          error: error instanceof Error ? error.message : 'OpenRouter synthesis failed',
        };
      }

      const successfulScenarios = scenarioResults.filter((scenario) => scenario.success === true).length;

      return {
        success: true,
        agentId: 'documentation-reader-agent',
        summary: `Documentation Reader ran ${scenarioResults.length} prompt scenario(s), ${successfulScenarios} succeeded, ${dedupedInstructions.length} instruction candidates collected`,
        data: {
          provider,
          docUrl: docUrl || null,
          targetAction,
          source: 'tavily+openrouter',
          prompts: promptPlan,
          scenarios: scenarioResults,
          instructions: dedupedInstructions,
          handlerBlueprint,
          openRouterSynthesis,
        },
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    if (!docUrl) {
      return {
        success: false,
        agentId: 'documentation-reader-agent',
        summary: 'docUrl is required when Tavily is unavailable',
        error: 'Input validation failed: provide docUrl or configure TAVILY_API_KEY',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const response = await fetch(docUrl, {
      headers: {
        'User-Agent': 'CallistoAI-Documentation-Reader/1.0',
      },
    });

    if (!response.ok) {
      return {
        success: false,
        agentId: 'documentation-reader-agent',
        summary: 'Documentation fetch failed',
        error: `Failed to fetch documentation URL: HTTP ${response.status}`,
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const html = await response.text();
    const plainText = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    let openRouterSynthesis: Record<string, unknown> = {
      success: false,
      engine: 'openrouter',
      error: 'Fallback fetch completed without LLM synthesis',
    };

    try {
      const llmResponse = await callLLM(
        [
          {
            role: 'system',
            content: 'Summarize the documentation snippet into practical login, CLI connection, IaC acceptor, Cloud Run, Cloud Storage, and GKE setup handler notes.',
          },
          {
            role: 'user',
            content: plainText.slice(0, 5000),
          },
        ],
        {
          temperature: 0.2,
          maxTokens: 800,
        }
      );

      openRouterSynthesis = {
        success: true,
        engine: 'openrouter',
        usage: llmResponse.usage,
        result: llmResponse.content,
      };
    } catch (error: unknown) {
      openRouterSynthesis = {
        success: false,
        engine: 'openrouter',
        error: error instanceof Error ? error.message : 'OpenRouter synthesis failed',
      };
    }

    return {
      success: true,
      agentId: 'documentation-reader-agent',
      summary: 'Documentation fetched with fallback parser',
      data: {
        provider,
        docUrl,
        targetAction,
        source: 'fallback-fetch',
        snippet: plainText.slice(0, 1500),
        prompts: promptPlan,
        openRouterSynthesis,
        note: 'Set TAVILY_API_KEY for web-search enrichment and deeper instruction extraction.',
      },
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private buildDocumentationHandlerBlueprint(
    instructions: CloudProviderInstruction[]
  ): Record<string, unknown> {
    const collectUnique = (values: Array<string | undefined>): string[] => (
      Array.from(new Set(values.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)))
    );

    const collectHandler = (pattern: RegExp) => {
      const matches = instructions.filter((instruction) => {
        const searchable = `${instruction.action} ${instruction.service} ${instruction.description} ${instruction.cliCommand || ''} ${instruction.apiEndpoint || ''}`.toLowerCase();
        return pattern.test(searchable);
      });

      return {
        instructionCount: matches.length,
        apiEndpoints: collectUnique(matches.map((instruction) => instruction.apiEndpoint)).slice(0, 10),
        cliCommands: collectUnique(matches.map((instruction) => instruction.cliCommand)).slice(0, 10),
      };
    };

    return {
      loginHandler: collectHandler(/login|auth|oauth|token/i),
      cliConnectionHandler: collectHandler(/cli|connect|gcloud|terminal|shell/i),
      iacAcceptorHandler: collectHandler(/iac|terraform|pulumi|infrastructure|provision/i),
      cloudRunSetupHandler: collectHandler(/cloud\s*run|run\.googleapis\.com/i),
      cloudStorageHandler: collectHandler(/cloud\s*storage|storage.googleapis.com|gsutil|bucket/i),
      gkeSetupHandler: collectHandler(/gke|kubernetes|container\.googleapis\.com|kubectl/i),
    };
  }

  private async executeIntegrationsAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const integrationName = getString(input.integrationName, getString(input.name, 'dynamic-runtime-integration'));
    const sourceUrl = getString(input.sourceUrl, getString(input.docUrl, ''));
    const targetAction = getString(input.targetAction, 'setup');
    const userId = getString(input.userId, 'service-agent-user');
    const provider = getString(input.provider, sourceUrl ? inferProviderFromUrl(sourceUrl) : 'custom');
    const integrationType = normalizeIntegrationType(input.integrationType);
    const useDocumentationReader = input.useDocumentationReader !== false;
    const prompts = Array.isArray(input.prompts)
      ? input.prompts.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      : [];

    if (!sourceUrl) {
      return {
        success: false,
        agentId: 'integrations-agent',
        summary: 'sourceUrl is required',
        error: 'Input validation failed: sourceUrl is required',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    let documentationReaderResult: ServiceAgentExecutionResult | undefined;
    if (useDocumentationReader) {
      documentationReaderResult = await this.executeDocumentationReaderAgent(
        {
          docUrl: sourceUrl,
          provider,
          targetAction,
          useDefaultPrompts: true,
          prompts,
        },
        new Date().toISOString()
      );
    }

    const integration = await integrationService.createIntegration({
      userId,
      name: integrationName,
      provider,
      type: integrationType,
      sourceUrl,
      description: getString(
        input.description,
        'Dynamic integration created by Integrations Agent from runtime documentation intelligence'
      ),
      config: {
        createdBy: 'integrations-agent',
        dynamicConnection: true,
        targetAction,
        useDocumentationReader,
        documentationReaderSummary: documentationReaderResult?.summary,
      },
    });

    return {
      success: true,
      agentId: 'integrations-agent',
      summary: `Integration ${integration.name} created with ${useDocumentationReader ? 'documentation intelligence' : 'manual'} bootstrap`,
      data: {
        integration,
        runtimeMode: 'dynamic',
        n8nAlternative: true,
        documentationReader: documentationReaderResult
          ? {
              success: documentationReaderResult.success,
              summary: documentationReaderResult.summary,
              error: documentationReaderResult.error,
              data: documentationReaderResult.data,
            }
          : {
              success: true,
              summary: 'Documentation reader was skipped by input setting',
            },
      },
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private async executeProjectDownloadAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const repoUrl = getString(input.repoUrl, '');
    if (!repoUrl) {
      return {
        success: false,
        agentId: 'project-download-agent',
        summary: 'repoUrl is required',
        error: 'Input validation failed: repoUrl is required',
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const branch = typeof input.branch === 'string' && input.branch.trim().length > 0
      ? input.branch.trim()
      : undefined;

    const platform = typeof input.platform === 'string' && input.platform.trim().length > 0
      ? input.platform.trim().toLowerCase()
      : undefined;

    const result = await projectDownloadService.downloadProject({
      repoUrl,
      branch,
      platform: platform as 'github' | 'gitlab' | 'azure_devops' | 'bitbucket' | 'generic_git' | undefined,
      credentials: input.credentials && typeof input.credentials === 'object'
        ? input.credentials as Record<string, string>
        : undefined,
      projectId: typeof input.projectId === 'string' ? input.projectId : undefined,
    });

    return {
      success: true,
      agentId: 'project-download-agent',
      summary: result.message,
      data: {
        ...result,
      },
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }

  private async executeMasterAgent(
    input: Record<string, unknown>,
    startedAt: string
  ): Promise<ServiceAgentExecutionResult> {
    const serviceName = typeof input.serviceName === 'string' ? input.serviceName.trim() : '';
    const githubUrl = typeof input.githubUrl === 'string' ? input.githubUrl.trim() : '';
    const repoUrl = typeof input.repoUrl === 'string' ? input.repoUrl.trim() : '';

    const environment = normalizeEnvironment(input.environment);
    const commitHash = getString(input.commitHash, 'HEAD');
    const version = getString(input.version, 'latest');
    const deployTarget = getString(input.deployTarget, 'docker');
    const testType = normalizeTestType(input.testType);

    const runArchitecture = input.runArchitecture !== false;
    const runBuild = input.runBuild !== false;
    const runTest = input.runTest !== false;
    const runDeploy = input.runDeploy === true;
    const runProjectDownload = input.runProjectDownload === true;

    const steps: Array<{ agentId: ServiceAgentId; success: boolean; summary: string; error?: string; data?: Record<string, unknown> }> = [];

    if (runArchitecture && (githubUrl || (typeof input.localPath === 'string' && input.localPath.trim().length > 0))) {
      const result = await this.executeArchitectureDecisionAgent(
        {
          githubUrl,
          localPath: input.localPath,
          projectId: input.projectId,
          environment,
        },
        new Date().toISOString()
      );
      steps.push({
        agentId: result.agentId,
        success: result.success,
        summary: result.summary,
        error: result.error,
        data: result.data,
      });
    }

    if (runProjectDownload && repoUrl) {
      const result = await this.executeProjectDownloadAgent(
        {
          repoUrl,
          branch: input.branch,
          platform: input.platform,
          credentials: input.credentials,
          projectId: input.projectId,
        },
        new Date().toISOString()
      );
      steps.push({
        agentId: result.agentId,
        success: result.success,
        summary: result.summary,
        error: result.error,
        data: result.data,
      });
    }

    if (runBuild && serviceName) {
      const result = await this.executeBuildAgent(
        {
          serviceName,
          commitHash,
          environment,
          parameters: input.parameters,
          requestedBy: input.requestedBy,
        },
        new Date().toISOString()
      );
      steps.push({
        agentId: result.agentId,
        success: result.success,
        summary: result.summary,
        error: result.error,
        data: result.data,
      });
    }

    if (runTest && serviceName) {
      const result = await this.executeTestAgent(
        {
          serviceName,
          testType,
          commitHash,
          environment,
          testSuite: input.testSuite,
          parameters: input.parameters,
          requestedBy: input.requestedBy,
        },
        new Date().toISOString()
      );
      steps.push({
        agentId: result.agentId,
        success: result.success,
        summary: result.summary,
        error: result.error,
        data: result.data,
      });
    }

    if (runDeploy && serviceName) {
      const result = await this.executeDeployAgent(
        {
          serviceName,
          version,
          environment,
          deployTarget,
          region: input.region,
          replicas: input.replicas,
          parameters: input.parameters,
          requestedBy: input.requestedBy,
        },
        new Date().toISOString()
      );
      steps.push({
        agentId: result.agentId,
        success: result.success,
        summary: result.summary,
        error: result.error,
        data: result.data,
      });
    }

    const successfulSteps = steps.filter((step) => step.success).length;
    const failedSteps = steps.length - successfulSteps;

    return {
      success: failedSteps === 0,
      agentId: 'master-agent',
      summary: `Master agent completed ${successfulSteps}/${steps.length} steps`,
      error: failedSteps > 0 ? `${failedSteps} step(s) failed` : undefined,
      data: {
        environment,
        requested: {
          runArchitecture,
          runBuild,
          runTest,
          runDeploy,
          runProjectDownload,
        },
        inputs: {
          serviceName,
          githubUrl,
          repoUrl,
          commitHash,
          version,
          deployTarget,
          testType,
        },
        steps,
      },
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }
}

export const serviceAgentRegistry = new ServiceAgentRegistry();
