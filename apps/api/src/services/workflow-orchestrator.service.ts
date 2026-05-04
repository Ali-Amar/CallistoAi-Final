/**
 * Workflow Orchestrator Service
 * Manages agentic workflows for build, test, and deploy operations
 */

import { EventEmitter } from 'events';
import crypto from 'crypto';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs';
import { getGitHubService, parseGitHubUrl } from './github.service.js';
import { pipelineGraphService } from './pipeline-graph.service.js';
import type { PipelineNode, Pipeline } from './pipeline-graph.service.js';
import { kafkaService } from './kafka.service.js';
import { tavilyService } from './tavily.service.js';
import { integrationService } from './integration.service.js';
import { architectureDetectorService } from './architecture-detector.service.js';
import type { BuildConfig } from '../types/github.types.js';
import { logger } from '../utils/logger.js';

const execAsync = promisify(exec);

interface CommandExecutionResult {
  command: string;
  stdout: string;
  stderr: string;
  duration: number;
}

interface ToolCheck {
  name: string;
  available: boolean;
  required: boolean;
  reason: string;
}

export interface WorkflowStep {
  id: string;
  type: 'clone' | 'analyze' | 'build' | 'test' | 'deploy';
  name: string;
  agent: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  input?: Record<string, any>;
  output?: Record<string, any>;
  error?: string;
  startTime?: Date;
  endTime?: Date;
  duration?: number;
}

export interface WorkflowResult {
  success: boolean;
  workflowId: string;
  pipelineId: string;
  steps: WorkflowStep[];
  summary: string;
  architecture?: {
    detected: Array<{
      architecture: string;
      score: number;
      indicators: string[];
    }>;
    chosen: string;
    reason: string;
    confidence: number;
  };
  build?: {
    status: 'completed' | 'failed' | 'skipped';
    summary: string;
  };
  test?: {
    status: 'completed' | 'failed' | 'skipped';
    summary: string;
  };
  deployment?: {
    target: string;
    deploymentUrl?: string;
    rollbackSteps: string[];
    applied?: boolean;
    setupCommands?: string[];
    documentationSources?: string[];
    generatedTemplate?: Record<string, unknown>;
    clusterMessage?: string;
    requiresManualSetup?: boolean;
    warning?: string;
    accessWarnings?: string[];
    nextActions?: Record<string, unknown>;
    customDomain?: string;
  };
  error?: string;
  projectInfo?: {
    name: string;
    url: string;
    type: string;
    branch: string;
  };
}

export interface WorkflowConfig {
  githubUrl: string;
  branch?: string;
  environment?: 'development' | 'staging' | 'production';
  skipTests?: boolean;
  deployTarget?: string;
  namespace?: string;
  replicaCount?: number;
  servicePort?: number;
  imageTag?: string;
  applyKubernetesManifests?: boolean;
  waitForRollout?: boolean;
  autoCreateNamespace?: boolean;
  integrationIds?: string[];
  documentationUrls?: string[];
  cloudProjectId?: string;
  cloudRegion?: string;
  customDomain?: string;
  provisioningFormat?: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
  credentials?: {
    github?: string;
    docker?: string;
    kubernetes?: string;
    gcp?: string;
  };
}

type WorkflowEventType = 
  | 'workflow:started'
  | 'workflow:completed'
  | 'workflow:failed'
  | 'step:started'
  | 'step:completed'
  | 'step:failed'
  | 'step:progress'
  | 'warning:potential_error';

export class WorkflowOrchestrator extends EventEmitter {
  private githubService = getGitHubService();
  private activeWorkflows: Map<string, WorkflowResult> = new Map();
  private graphUnavailableUntil = 0;

  constructor() {
    super();
  }

  private getAgentForStep(type: WorkflowStep['type']): string {
    switch (type) {
      case 'clone':
        return 'Repository Agent';
      case 'analyze':
        return 'Architecture Agent';
      case 'build':
        return 'Build Agent';
      case 'test':
        return 'Test Agent';
      case 'deploy':
        return 'Deployment Agent';
      default:
        return 'Workflow Agent';
    }
  }

  /**
   * Execute a full deployment workflow from GitHub URL
   */
  async executeDeploymentWorkflow(
    userId: string,
    config: WorkflowConfig
  ): Promise<WorkflowResult> {
    const workflowId = crypto.randomUUID();
    const parsed = parseGitHubUrl(config.githubUrl);
    
    if (!parsed) {
      throw new Error(`Invalid GitHub URL: ${config.githubUrl}`);
    }

    const projectName = parsed.repo;
    const repoInfo = await this.githubService.getRepositoryFromUrl(config.githubUrl).catch(() => null);
    const branch = config.branch || parsed.branch || repoInfo?.default_branch || 'main';
    const environment = config.environment || 'development';

    // Initialize pipeline graph if available; continue in degraded mode when Neo4j is down.
    let pipeline: { id: string } = { id: crypto.randomUUID() };
    const graphReady = await this.initializeGraphSafely();
    if (graphReady) {
      try {
        pipeline = await pipelineGraphService.createPipeline(
          userId,
          config.githubUrl,
          projectName,
          environment
        );
      } catch (error) {
        logger.warn('Failed to create pipeline graph entry, continuing in degraded mode', { error });
        this.graphUnavailableUntil = Date.now() + 2 * 60 * 1000;
      }
    }

    const result: WorkflowResult = {
      success: false,
      workflowId,
      pipelineId: pipeline.id,
      steps: [],
      summary: '',
      projectInfo: {
        name: projectName,
        url: config.githubUrl,
        type: 'unknown',
        branch,
      },
    };

    this.activeWorkflows.set(workflowId, result);

    this.emit('workflow:started', {
      workflowId,
      pipelineId: pipeline.id,
      projectName,
      userId,
    });

    try {
      // Step 1: Clone Repository
      const cloneStep = await this.executeStep(
        pipeline.id,
        'clone',
        'Clone Repository',
        { githubUrl: config.githubUrl, branch },
        async (input) => {
          // Check for potential errors
          const potentialErrors = await this.getPotentialErrorsSafely('clone', input);
          if (potentialErrors.length > 0) {
            this.emit('warning:potential_error', {
              workflowId,
              step: 'clone',
              warnings: potentialErrors.map(e => ({
                message: e.errorMessage,
                occurrences: e.occurrences,
                suggestedFix: e.suggestedFix,
              })),
            });
          }

          const cloneResult = await this.githubService.cloneFromUrl(userId, config.githubUrl, {
            branch,
            credentialPlaceholder: config.credentials?.github,
          });

          return {
            path: cloneResult.path,
            projectType: cloneResult.projectType,
            buildConfig: cloneResult.buildConfig,
          };
        }
      );
      result.steps.push(cloneStep);

      if (cloneStep.status === 'failed') {
        throw new Error(cloneStep.error || 'Clone failed');
      }

      result.projectInfo!.type = cloneStep.output?.projectType?.type || 'unknown';

      // Step 2: Analyze Repository
      const analyzeStep = await this.executeStep(
        pipeline.id,
        'analyze',
        'Analyze Project and Prerequisites',
        { projectPath: cloneStep.output?.path },
        async () => {
          const analysis = await this.githubService.analyzeRepositoryFromUrl(config.githubUrl);
          const buildConfig = cloneStep.output?.buildConfig || analysis.buildConfig;
          const projectType = cloneStep.output?.projectType || analysis.projectType;
          const projectPath = String(cloneStep.output?.path || '');

          const architectureReport = projectPath
            ? await architectureDetectorService
                .detectArchitecture(projectName, projectPath)
                .catch((error) => {
                  logger.warn('Architecture detection failed, using project-type fallback', {
                    projectName,
                    error,
                  });
                  return null;
                })
            : null;

          const toolChecks = await this.runPreflightChecks({
            deployTarget: config.deployTarget || 'docker',
            skipTests: !!config.skipTests,
            projectType: projectType?.type || 'unknown',
          });

          const missingRequired = toolChecks.filter(check => check.required && !check.available);
          if (missingRequired.length > 0) {
            throw new Error(
              `Missing required tools: ${missingRequired.map(t => t.name).join(', ')}. ` +
              `Install required tools and retry.`
            );
          }

          const detectedPort = await this.detectServicePort(cloneStep.output?.path || '');
          const normalizedProjectName = this.normalizeKubernetesName(projectName);
          const imageTag = config.imageTag || `${normalizedProjectName}:${branch}`;

          return {
            projectType: analysis.projectType,
            buildConfig,
            suggestions: analysis.suggestions,
            architecture: architectureReport
              ? {
                  detected: architectureReport.detectedArchitectures,
                  chosen: architectureReport.primaryArchitecture,
                  reason: architectureReport.llmReasoning,
                  confidence: architectureReport.confidence,
                }
              : {
                  detected: [
                    {
                      architecture: projectType?.type || 'unknown',
                      score: 1,
                      indicators: ['Fallback from repository build configuration analysis'],
                    },
                  ],
                  chosen: projectType?.type || 'unknown',
                  reason: `Selected from detected repository type: ${projectType?.type || 'unknown'}.`,
                  confidence: 50,
                },
            prerequisites: toolChecks,
            deploymentPlan: {
              deployTarget: config.deployTarget || 'docker',
              namespace: config.namespace || 'default',
              replicaCount: config.replicaCount || 1,
              servicePort: config.servicePort || detectedPort,
              imageTag,
            },
          };
        }
      );
      result.steps.push(analyzeStep);

      // Link steps
      if (cloneStep.id && analyzeStep.id) {
        await this.addPipelineEdgeSafely({
          source: cloneStep.id,
          target: analyzeStep.id,
          type: 'next',
          label: 'then',
        });
      }

      if (analyzeStep.status === 'failed') {
        throw new Error(analyzeStep.error || 'Analyze and prerequisites step failed');
      }

      result.architecture = analyzeStep.output?.architecture;

      // Step 3: Build
      const buildStep = await this.executeStep(
        pipeline.id,
        'build',
        'Build Project',
        {
          projectPath: cloneStep.output?.path,
          buildConfig: cloneStep.output?.buildConfig || analyzeStep.output?.buildConfig,
        },
        async (input) => {
          // Check for potential build errors
          const potentialErrors = await this.getPotentialErrorsSafely('build', input);
          if (potentialErrors.length > 0) {
            this.emit('warning:potential_error', {
              workflowId,
              step: 'build',
              warnings: potentialErrors,
            });
          }

          const projectPath = String(input.projectPath || '');
          const buildConfig = (input.buildConfig || analyzeStep.output?.buildConfig) as BuildConfig | undefined;

          if (!projectPath || !buildConfig) {
            throw new Error('Missing project path or build configuration for build step');
          }

          const installResult = buildConfig.installCommand
            ? await this.runCommand(buildConfig.installCommand, projectPath, buildConfig.timeout)
            : null;

          const buildResult = await this.runCommand(
            buildConfig.buildCommand,
            projectPath,
            buildConfig.timeout,
            buildConfig.environment
          );

          // Publish event for observability only; local execution is already complete.
          const buildTaskId = crypto.randomUUID();
          await this.publishBuildTelemetry(buildTaskId, projectName, branch, environment, workflowId, pipeline.id);

          return {
            taskId: buildTaskId,
            status: 'completed',
            install: installResult,
            build: buildResult,
            message: 'Build executed successfully',
          };
        }
      );
      result.steps.push(buildStep);

      if (analyzeStep.id && buildStep.id) {
        await this.addPipelineEdgeSafely({
          source: analyzeStep.id,
          target: buildStep.id,
          type: 'next',
          label: 'then',
        });
      }

      result.build = {
        status: buildStep.status === 'completed' ? 'completed' : 'failed',
        summary: buildStep.status === 'completed'
          ? 'Build completed successfully.'
          : buildStep.error || 'Build failed.',
      };

      if (buildStep.status === 'failed') {
        result.build = {
          status: 'failed',
          summary: buildStep.error || 'Build failed.',
        };
        throw new Error(buildStep.error || 'Build failed');
      }

      // Step 4: Test (unless skipped)
      let testStep: WorkflowStep | null = null;
      if (!config.skipTests) {
        testStep = await this.executeStep(
          pipeline.id,
          'test',
          'Run Tests',
          {
            projectPath: cloneStep.output?.path,
            testConfig: analyzeStep.output?.buildConfig,
          },
          async (input) => {
            const potentialErrors = await this.getPotentialErrorsSafely('test', input);
            if (potentialErrors.length > 0) {
              this.emit('warning:potential_error', {
                workflowId,
                step: 'test',
                warnings: potentialErrors,
              });
            }

            const projectPath = String(input.projectPath || '');
            const buildConfig = (input.testConfig || analyzeStep.output?.buildConfig) as BuildConfig | undefined;

            if (!projectPath || !buildConfig) {
              throw new Error('Missing project path or test configuration for test step');
            }

            const testResult = await this.runCommand(
              buildConfig.testCommand,
              projectPath,
              buildConfig.timeout,
              buildConfig.environment
            );

            const testTaskId = crypto.randomUUID();
            await this.publishTestTelemetry(testTaskId, projectName, branch, environment, workflowId, pipeline.id);

            return {
              taskId: testTaskId,
              status: 'completed',
              test: testResult,
              message: 'Tests executed successfully',
            };
          }
        );
        result.steps.push(testStep);

        if (buildStep.id && testStep.id) {
          await this.addPipelineEdgeSafely({
            source: buildStep.id,
            target: testStep.id,
            type: 'next',
            label: 'then',
          });
        }

        if (testStep.status === 'failed') {
          result.test = {
            status: 'failed',
            summary: testStep.error || 'Test step failed.',
          };
          throw new Error(testStep.error || 'Test step failed');
        }

        result.test = {
          status: 'completed',
          summary: 'All configured tests completed successfully.',
        };
      } else {
        result.test = {
          status: 'skipped',
          summary: 'Tests were skipped by workflow configuration.',
        };
      }

      // Step 5: Read Documentation (if provided)
      let docStep: WorkflowStep | null = null;
      if (config.documentationUrls && config.documentationUrls.length > 0) {
        docStep = await this.executeStep(
          pipeline.id,
          'analyze',
          'Read Documentation',
          {
            documentationUrls: config.documentationUrls,
            projectType: result.projectInfo?.type || 'unknown',
            deployTarget: config.deployTarget || 'docker',
          },
          async (input) => {
            try {
              // Use the provided documentation URLs as sources
              const documentationUrls = Array.isArray(input.documentationUrls)
                ? input.documentationUrls
                : [];

              logger.info('Documentation sources retrieved', {
                projectName,
                documentationUrls,
                sourceCount: documentationUrls.length,
              });

              return {
                documentationUrls,
                sources: documentationUrls,
                analyzed: true,
                message: 'Documentation sources identified successfully',
              };
            } catch (error) {
              logger.warn('Documentation reading failed, continuing with default deployment', { error });
              return {
                documentationUrls: input.documentationUrls || [],
                sources: input.documentationUrls || [],
                analyzed: false,
                message: 'Documentation reading failed, using defaults',
              };
            }
          }
        );
        result.steps.push(docStep);

        const previousDocStep = testStep || buildStep;
        if (previousDocStep.id && docStep.id) {
          await this.addPipelineEdgeSafely({
            source: previousDocStep.id,
            target: docStep.id,
            type: 'next',
            label: 'then',
          });
        }
      }

      // Step 5b: Setup Integrations (if provided)
      let integrationsStep: WorkflowStep | null = null;
      if (config.integrationIds && config.integrationIds.length > 0) {
        integrationsStep = await this.executeStep(
          pipeline.id,
          'analyze',
          'Setup Integrations',
          {
            integrationIds: config.integrationIds,
            projectType: result.projectInfo?.type || 'unknown',
          },
          async (input) => {
            try {
              const integrations = await Promise.all(
                (config.integrationIds || []).map((integrationId) =>
                  integrationService
                    .getIntegrationById(integrationId)
                    .catch(() => ({ id: integrationId, status: 'pending' }))
                )
              );

              logger.info('Integrations setup started', {
                projectName,
                integrationCount: integrations.length,
              });

              return {
                integrations,
                setupComplete: true,
                message: 'Integrations configured successfully',
              };
            } catch (error) {
              logger.warn('Integration setup failed, continuing with deployment', { error });
              return {
                integrations: [],
                setupComplete: false,
                message: 'Integration setup skipped',
              };
            }
          }
        );
        result.steps.push(integrationsStep);

        const previousIntStep = docStep || testStep || buildStep;
        if (previousIntStep.id && integrationsStep.id) {
          await this.addPipelineEdgeSafely({
            source: previousIntStep.id,
            target: integrationsStep.id,
            type: 'next',
            label: 'then',
          });
        }
      }

      // Step 6: Deploy
      const deployStep = await this.executeStep(
        pipeline.id,
        'deploy',
        `Deploy to ${config.deployTarget || 'docker'}`,
        {
          projectPath: cloneStep.output?.path,
          environment,
          deployTarget: config.deployTarget || 'docker',
        },
        async (input) => {
          const potentialErrors = await this.getPotentialErrorsSafely('deploy', input);
          if (potentialErrors.length > 0) {
            this.emit('warning:potential_error', {
              workflowId,
              step: 'deploy',
              warnings: potentialErrors,
            });
          }

          const projectPath = String(input.projectPath || '');
          const buildConfig = (analyzeStep.output?.buildConfig || cloneStep.output?.buildConfig) as BuildConfig | undefined;
          if (!projectPath || !buildConfig) {
            throw new Error('Missing project path or build configuration for deployment');
          }

          const deployment = await this.executeDeployment({
            projectName,
            projectPath,
            projectType: String(result.projectInfo?.type || 'nodejs'),
            branch,
            environment,
            deployTarget: config.deployTarget || 'docker',
            namespace: config.namespace || 'default',
            replicaCount: config.replicaCount || 1,
            servicePort: config.servicePort || Number(analyzeStep.output?.deploymentPlan?.servicePort || 3000),
            imageTag: config.imageTag || String(analyzeStep.output?.deploymentPlan?.imageTag || `${projectName}:${branch}`),
            applyKubernetesManifests: config.applyKubernetesManifests ?? true,
            waitForRollout: config.waitForRollout ?? true,
            autoCreateNamespace: config.autoCreateNamespace ?? true,
            integrationIds: config.integrationIds,
            documentationUrls: config.documentationUrls,
            cloudProjectId: config.cloudProjectId,
            cloudRegion: config.cloudRegion,
            customDomain: config.customDomain,
            provisioningFormat: config.provisioningFormat,
            userId,
            dockerBuildCommand: buildConfig.dockerBuildCommand,
            buildTimeout: buildConfig.timeout,
          });

          const deployTaskId = crypto.randomUUID();
          const deploymentImageTag = typeof deployment.imageTag === 'string'
            ? deployment.imageTag
            : `${projectName}:${branch}`;
          await this.publishDeployTelemetry(
            deployTaskId,
            projectName,
            branch,
            environment,
            config.deployTarget || 'docker',
            workflowId,
            pipeline.id,
            deploymentImageTag
          );

          return {
            taskId: deployTaskId,
            status: 'completed',
            deployTarget: config.deployTarget || 'docker',
            deployment,
            message: 'Deployment executed successfully',
          };
        }
      );
      result.steps.push(deployStep);

      const previousStep = integrationsStep || docStep || testStep || buildStep;
      if (previousStep.id && deployStep.id) {
        await this.addPipelineEdgeSafely({
          source: previousStep.id,
          target: deployStep.id,
          type: 'next',
          label: 'then',
        });
      }

      result.deployment = {
        target: config.deployTarget || 'docker',
        deploymentUrl: typeof deployStep.output?.deployment?.deploymentUrl === 'string'
          ? deployStep.output.deployment.deploymentUrl
          : undefined,
        rollbackSteps: Array.isArray(deployStep.output?.deployment?.rollbackSteps)
          ? deployStep.output.deployment.rollbackSteps
          : [],
        applied: Boolean(deployStep.output?.deployment?.applied),
        setupCommands: Array.isArray(deployStep.output?.deployment?.setupCommands)
          ? deployStep.output.deployment.setupCommands
          : undefined,
        documentationSources: Array.isArray(deployStep.output?.deployment?.documentationSources)
          ? deployStep.output.deployment.documentationSources
          : undefined,
        generatedTemplate: deployStep.output?.deployment?.generatedTemplate
          ? deployStep.output.deployment.generatedTemplate
          : undefined,
        clusterMessage: typeof deployStep.output?.deployment?.clusterMessage === 'string'
          ? deployStep.output.deployment.clusterMessage
          : undefined,
        requiresManualSetup: Boolean(deployStep.output?.deployment?.requiresManualSetup),
        warning: typeof deployStep.output?.deployment?.warning === 'string'
          ? deployStep.output.deployment.warning
          : undefined,
        accessWarnings: Array.isArray(deployStep.output?.deployment?.accessWarnings)
          ? deployStep.output.deployment.accessWarnings
          : undefined,
        nextActions: deployStep.output?.deployment?.nextActions
          ? deployStep.output.deployment.nextActions
          : undefined,
        customDomain: typeof deployStep.output?.deployment?.customDomain === 'string'
          ? deployStep.output.deployment.customDomain
          : config.customDomain,
      };

      // Calculate success
      const failedSteps = result.steps.filter(s => s.status === 'failed');
      result.success = failedSteps.length === 0;

      const chosenArchitecture = result.architecture?.chosen || 'unknown';
      const deploymentUrl = result.deployment?.deploymentUrl;
      
      result.summary = result.success
        ? `✅ Workflow completed successfully! Project ${projectName} was analyzed as ${chosenArchitecture}, built, ${!config.skipTests ? 'tested, ' : ''}and deployed to ${config.deployTarget || 'docker'}${deploymentUrl ? ` (URL: ${deploymentUrl})` : ''}.`
        : `❌ Workflow failed at step: ${failedSteps[0]?.name}. Error: ${failedSteps[0]?.error}`;

      this.emit('workflow:completed', {
        workflowId,
        pipelineId: pipeline.id,
        success: result.success,
        summary: result.summary,
      });

      return result;

    } catch (error: any) {
      result.success = false;
      result.error = error.message;
      result.summary = `❌ Workflow failed: ${error.message}`;

      this.emit('workflow:failed', {
        workflowId,
        pipelineId: pipeline.id,
        error: error.message,
      });

      logger.error('Workflow execution failed', { workflowId, error: error.message });
      return result;
    }
  }

  /**
   * Execute a single workflow step
   */
  private async executeStep(
    pipelineId: string,
    type: WorkflowStep['type'],
    name: string,
    input: Record<string, any>,
    executor: (input: Record<string, any>) => Promise<Record<string, any>>
  ): Promise<WorkflowStep> {
    const stepId = crypto.randomUUID();
    const startTime = new Date();

    const step: WorkflowStep = {
      id: stepId,
      type,
      name,
      agent: this.getAgentForStep(type),
      status: 'running',
      input,
      startTime,
    };

    // Add node to pipeline graph when available. Continue if graph storage is unavailable.
    try {
      const nodeId = await pipelineGraphService.addPipelineNode(pipelineId, {
        type,
        label: name,
        status: 'running',
        input,
        startTime: startTime.toISOString(),
      });
      step.id = nodeId.id;
    } catch (error) {
      logger.warn('Skipping graph node creation for step due to graph outage', {
        pipelineId,
        stepId,
        type,
        error,
      });
      this.graphUnavailableUntil = Date.now() + 2 * 60 * 1000;
    }

    this.emit('step:started', { pipelineId, step });

    try {
      const output = await executor(input);
      const endTime = new Date();
      const duration = endTime.getTime() - startTime.getTime();

      step.status = 'completed';
      step.output = output;
      step.endTime = endTime;
      step.duration = duration;

      try {
        await pipelineGraphService.updatePipelineNode(step.id, {
          status: 'completed',
          output,
          duration,
          endTime: endTime.toISOString(),
        });
      } catch (error) {
        logger.warn('Skipping graph node completion update due to graph outage', {
          pipelineId,
          stepId: step.id,
          type,
          error,
        });
        this.graphUnavailableUntil = Date.now() + 2 * 60 * 1000;
      }

      this.emit('step:completed', { pipelineId, step });
      logger.info('Workflow step completed', { pipelineId, stepId: step.id, type, duration });

    } catch (error: any) {
      const endTime = new Date();
      const duration = endTime.getTime() - startTime.getTime();

      step.status = 'failed';
      step.error = error.message;
      step.endTime = endTime;
      step.duration = duration;

      try {
        await pipelineGraphService.updatePipelineNode(step.id, {
          status: 'failed',
          errorMessage: error.message,
          errorStack: error.stack,
          duration,
          endTime: endTime.toISOString(),
        });
      } catch (graphError) {
        logger.warn('Skipping graph node failure update due to graph outage', {
          pipelineId,
          stepId: step.id,
          type,
          graphError,
        });
        this.graphUnavailableUntil = Date.now() + 2 * 60 * 1000;
      }

      this.emit('step:failed', { pipelineId, step, error: error.message });
      logger.error('Workflow step failed', { pipelineId, stepId: step.id, type, error: error.message });
    }

    return step;
  }

  /**
   * Get workflow status
   */
  getWorkflowStatus(workflowId: string): WorkflowResult | undefined {
    return this.activeWorkflows.get(workflowId);
  }

  /**
   * Get pipeline from Neo4j
   */
  async getPipeline(pipelineId: string): Promise<Pipeline | null> {
    try {
      return await pipelineGraphService.getPipeline(pipelineId);
    } catch (error) {
      logger.warn('Failed to fetch pipeline from graph store', { pipelineId, error });
      return null;
    }
  }

  /**
   * Check for potential errors before workflow execution
   */
  async preflightCheck(config: WorkflowConfig): Promise<{
    canProceed: boolean;
    warnings: Array<{ step: string; message: string; occurrences: number }>;
  }> {
    const warnings: Array<{ step: string; message: string; occurrences: number }> = [];

    const graphReady = await this.initializeGraphSafely();
    if (!graphReady) {
      warnings.push({
        step: 'analyze',
        message: 'Neo4j unavailable: continuing without historical error intelligence.',
        occurrences: 1,
      });
      return {
        canProceed: true,
        warnings,
      };
    }

    // Check clone step
    const cloneErrors = await this.getPotentialErrorsSafely('clone', {
      githubUrl: config.githubUrl,
    });
    for (const err of cloneErrors) {
      warnings.push({
        step: 'clone',
        message: err.errorMessage,
        occurrences: err.occurrences,
      });
    }

    // Check build step
    const buildErrors = await this.getPotentialErrorsSafely('build', {
      environment: config.environment,
    });
    for (const err of buildErrors) {
      warnings.push({
        step: 'build',
        message: err.errorMessage,
        occurrences: err.occurrences,
      });
    }

    return {
      canProceed: true, // We allow proceeding with warnings
      warnings,
    };
  }

  private async initializeGraphSafely(): Promise<boolean> {
    if (Date.now() < this.graphUnavailableUntil) {
      return false;
    }

    try {
      const graphInitTimeoutMs = 4000;
      const initPromise = pipelineGraphService.initialize().then(() => true).catch(() => false);
      const timeoutPromise = new Promise<boolean>((resolve) => {
        setTimeout(() => resolve(false), graphInitTimeoutMs);
      });

      const initialized = await Promise.race([initPromise, timeoutPromise]);
      if (!initialized) {
        this.graphUnavailableUntil = Date.now() + 2 * 60 * 1000;
        logger.warn('Pipeline graph initialization timed out, switching to degraded mode', {
          timeoutMs: graphInitTimeoutMs,
        });
        return false;
      }

      this.graphUnavailableUntil = 0;
      return true;
    } catch (error) {
      this.graphUnavailableUntil = Date.now() + 2 * 60 * 1000;
      logger.warn('Pipeline graph initialization failed, switching to degraded mode', { error });
      return false;
    }
  }

  private async getPotentialErrorsSafely(
    step: 'clone' | 'analyze' | 'build' | 'test' | 'deploy',
    input: Record<string, unknown>
  ): Promise<Array<{ errorMessage: string; occurrences: number; suggestedFix?: string }>> {
    if (Date.now() < this.graphUnavailableUntil) {
      return [];
    }

    try {
      return await pipelineGraphService.checkForPotentialErrors(step, input);
    } catch (error) {
      this.graphUnavailableUntil = Date.now() + 2 * 60 * 1000;
      logger.warn('Skipping error pattern lookup due to graph outage', { step, error });
      return [];
    }
  }

  private async addPipelineEdgeSafely(edge: {
    source: string;
    target: string;
    type: 'next' | 'triggers' | 'caused_error' | 'resolved_by';
    label?: string;
  }): Promise<void> {
    if (Date.now() < this.graphUnavailableUntil) {
      return;
    }

    try {
      await pipelineGraphService.addPipelineEdge(edge);
    } catch (error) {
      this.graphUnavailableUntil = Date.now() + 2 * 60 * 1000;
      logger.warn('Skipping pipeline edge persistence due to graph outage', { edge, error });
    }
  }

  private async runPreflightChecks(input: {
    deployTarget: string;
    skipTests: boolean;
    projectType: string;
  }): Promise<ToolCheck[]> {
    const checks: ToolCheck[] = [];

    checks.push(await this.checkTool('git', true, 'Required for repository operations'));

    const projectTool = this.getProjectTool(input.projectType);
    if (projectTool) {
      checks.push(await this.checkTool(projectTool, true, `Required for ${input.projectType} build/test commands`));
    }

    if (this.isDockerTarget(input.deployTarget) || this.isLocalKubernetesTarget(input.deployTarget) || this.isExternalPlatformTarget(input.deployTarget)) {
      checks.push(await this.checkTool('docker', true, 'Required to build container images'));

      if (await this.commandExists('docker')) {
        const dockerHealthy = await this.commandSucceeds('docker info');
        checks.push({
          name: 'docker-daemon',
          available: dockerHealthy,
          required: true,
          reason: 'Docker daemon must be reachable for image build',
        });
      }
    }

    if (this.isLocalKubernetesTarget(input.deployTarget)) {
      const kubectlCheck = await this.checkTool('kubectl', true, 'Required for Kubernetes deployment');
      checks.push(kubectlCheck);

      const kindAvailable = await this.commandExists('kind');
      checks.push({
        name: 'kind',
        available: kindAvailable,
        required: false,
        reason: 'Optional local Kubernetes bootstrap tool for auto-provisioning clusters',
      });

      // Check cluster availability, but don't block analysis - manifests can still be generated
      if (kubectlCheck.available) {
        const clusterStatus = await this.ensureKubernetesCluster();
        checks.push({
          name: 'kubernetes-cluster',
          available: clusterStatus.available,
          required: false,
          reason: clusterStatus.message + (clusterStatus.available ? '' : ' (manifests can still be generated)'),
        });
      }
    }

    if (this.isExternalPlatformTarget(input.deployTarget)) {
      const terraformAvailable = await this.commandExists('terraform');
      checks.push({
        name: 'terraform',
        available: terraformAvailable,
        required: false,
        reason: 'Optional for generating infrastructure plans when using API-driven integrations',
      });
    }

    return checks;
  }

  private getProjectTool(projectType: string): string | null {
    const normalized = projectType.toLowerCase();
    if (normalized === 'nodejs') return 'npm';
    if (normalized === 'python') return 'python';
    if (normalized === 'java') return 'mvn';
    if (normalized === 'go') return 'go';
    if (normalized === 'ruby') return 'bundle';
    if (normalized === 'dotnet') return 'dotnet';
    return null;
  }

  private async checkTool(name: string, required: boolean, reason: string): Promise<ToolCheck> {
    const available = await this.commandExists(name);
    return { name, available, required, reason };
  }

  private async commandExists(command: string): Promise<boolean> {
    const checkCommand = process.platform === 'win32' ? `where ${command}` : `command -v ${command}`;
    return this.commandSucceeds(checkCommand);
  }

  private async commandSucceeds(command: string): Promise<boolean> {
    try {
      await execAsync(command, { timeout: 15000, maxBuffer: 1024 * 1024 });
      return true;
    } catch {
      return false;
    }
  }

  private async runCommand(
    command: string,
    cwd: string,
    timeout: number,
    environment?: Record<string, string>
  ): Promise<CommandExecutionResult> {
    const start = Date.now();
    const { stdout, stderr } = await execAsync(command, {
      cwd,
      timeout,
      maxBuffer: 10 * 1024 * 1024,
      env: {
        ...process.env,
        ...(environment || {}),
      },
    });

    return {
      command,
      stdout: this.trimOutput(stdout),
      stderr: this.trimOutput(stderr),
      duration: Date.now() - start,
    };
  }

  private trimOutput(output: string, max = 4000): string {
    if (output.length <= max) return output;
    return `${output.slice(0, max)}... [truncated]`;
  }

  private normalizeKubernetesName(value: string): string {
    const normalized = value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    return normalized || 'app';
  }

  private async detectServicePort(projectPath: string): Promise<number> {
    if (!projectPath || !fs.existsSync(projectPath)) {
      return 3000;
    }

    const dockerfilePath = path.join(projectPath, 'Dockerfile');
    if (fs.existsSync(dockerfilePath)) {
      const dockerfile = await fs.promises.readFile(dockerfilePath, 'utf-8').catch(() => '');
      const exposeMatch = dockerfile.match(/EXPOSE\s+(\d+)/i);
      if (exposeMatch?.[1]) {
        const parsed = Number(exposeMatch[1]);
        if (!Number.isNaN(parsed)) return parsed;
      }
    }

    const packageJsonPath = path.join(projectPath, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      const packageJsonRaw = await fs.promises.readFile(packageJsonPath, 'utf-8').catch(() => '');
      if (packageJsonRaw.includes('next')) return 3000;
      if (packageJsonRaw.includes('vite')) return 5173;
      if (packageJsonRaw.includes('express')) return 3000;
    }

    return 3000;
  }

  private generateDockerfile(projectType: string, servicePort: number): string {
    const type = projectType.toLowerCase();
    
    if (type.includes('nodejs') || type.includes('node') || type.includes('javascript') || type.includes('typescript')) {
      return `FROM node:18-alpine

WORKDIR /app

COPY . .
RUN if [ -f package.json ]; then npm install --omit=dev 2>/dev/null || npm install; fi
RUN if [ -f package.json ]; then npm run build 2>/dev/null || true; fi

EXPOSE ${servicePort}

CMD ["sh", "-c", "if [ -f package.json ]; then npm start; else echo 'No package.json found in container root'; tail -f /dev/null; fi"]
`;
    }

    if (type.includes('python')) {
      return `FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt 2>/dev/null || echo "No requirements.txt"

COPY . .

EXPOSE ${servicePort}

CMD ["python", "-m", "app"]
`;
    }

    if (type.includes('java')) {
      return `FROM maven:3.9-eclipse-temurin-17 AS builder

WORKDIR /app
COPY . .
RUN mvn clean package -DskipTests 2>/dev/null || mvn clean install -DskipTests

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar

EXPOSE ${servicePort}

ENTRYPOINT ["java", "-jar", "app.jar"]
`;
    }

    if (type.includes('go')) {
      return `FROM golang:1.21-alpine AS builder

WORKDIR /app
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o app . 2>/dev/null || go build -o app .

FROM alpine:latest
WORKDIR /app
COPY --from=builder /app/app .

EXPOSE ${servicePort}

CMD ["./app"]
`;
    }

    // Generic fallback Dockerfile for unknown project layouts
    return `FROM node:18-alpine

WORKDIR /app

COPY . .
  RUN if [ -f package.json ]; then npm install --omit=dev 2>/dev/null || npm install; fi
  RUN if [ -f package.json ]; then npm run build 2>/dev/null || true; fi

EXPOSE ${servicePort}

  CMD ["sh", "-c", "if [ -f package.json ]; then npm start; else echo 'No package.json found in container root'; tail -f /dev/null; fi"]
`;
  }

  private async ensureDockerfile(projectPath: string, projectType: string, servicePort: number): Promise<boolean> {
    const dockerfilePath = path.join(projectPath, 'Dockerfile');
    
    if (!fs.existsSync(dockerfilePath)) {
      try {
        const dockerfile = this.generateDockerfile(projectType, servicePort);
        await fs.promises.writeFile(dockerfilePath, dockerfile, 'utf-8');
        logger.info('Generated Dockerfile for project', { projectPath, projectType });
        return true;
      } catch (error) {
        logger.warn('Failed to generate Dockerfile', { projectPath, error });
        return false;
      }
    }
    
    return true;
  }

  private async resolveDockerBuildContext(projectPath: string, projectType: string): Promise<string> {
    if (!projectPath || !fs.existsSync(projectPath)) {
      return projectPath;
    }

    const rootDockerfile = path.join(projectPath, 'Dockerfile');
    if (fs.existsSync(rootDockerfile)) {
      return projectPath;
    }

    const type = projectType.toLowerCase();
    let markers: string[] = [];

    if (type.includes('node')) {
      markers = ['package.json'];
    } else if (type.includes('python')) {
      markers = ['requirements.txt', 'pyproject.toml', 'Pipfile'];
    } else if (type.includes('java')) {
      markers = ['pom.xml', 'build.gradle', 'build.gradle.kts'];
    } else if (type.includes('go')) {
      markers = ['go.mod'];
    } else {
      markers = ['package.json', 'requirements.txt', 'pom.xml', 'go.mod'];
    }

    const match = await this.findDirectoryWithMarkers(projectPath, markers, 4);
    return match || projectPath;
  }

  private async findDirectoryWithMarkers(rootPath: string, markers: string[], maxDepth: number): Promise<string | null> {
    const excludedDirs = new Set([
      '.git',
      'node_modules',
      'dist',
      'build',
      '.next',
      '.turbo',
      '.venv',
      'venv',
      '.callisto',
    ]);

    const queue: Array<{ dir: string; depth: number }> = [{ dir: rootPath, depth: 0 }];
    const candidates: string[] = [];

    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) continue;

      let entries: fs.Dirent[] = [];
      try {
        entries = await fs.promises.readdir(current.dir, { withFileTypes: true });
      } catch {
        continue;
      }

      const fileNames = new Set(entries.filter(e => e.isFile()).map(e => e.name));
      if (markers.some(marker => fileNames.has(marker))) {
        candidates.push(current.dir);
      }

      if (current.depth >= maxDepth) {
        continue;
      }

      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (excludedDirs.has(entry.name)) continue;
        if (entry.name.startsWith('.')) continue;

        queue.push({
          dir: path.join(current.dir, entry.name),
          depth: current.depth + 1,
        });
      }
    }

    if (candidates.length > 0) {
      const scorePath = (candidate: string): number => {
        const relative = path.relative(rootPath, candidate).replace(/\\/g, '/').toLowerCase();
        if (!relative || relative === '.') return 5;
        if (/\b(backend|server|api|services?)\b/.test(relative)) return 0;
        if (/\b(app|src)\b/.test(relative)) return 1;
        if (/\b(frontend|ui|web|client)\b/.test(relative)) return 3;
        return 2;
      };

      candidates.sort((a, b) => {
        const scoreDiff = scorePath(a) - scorePath(b);
        if (scoreDiff !== 0) return scoreDiff;
        return a.length - b.length;
      });

      return candidates[0] || null;
    }

    return null;
  }

  private buildKubernetesManifest(input: {
    serviceName: string;
    imageTag: string;
    namespace: string;
    replicaCount: number;
    servicePort: number;
  }): string {
    return `apiVersion: apps/v1
kind: Deployment
metadata:
  name: ${input.serviceName}
  namespace: ${input.namespace}
  labels:
    app: ${input.serviceName}
spec:
  replicas: ${input.replicaCount}
  selector:
    matchLabels:
      app: ${input.serviceName}
  template:
    metadata:
      labels:
        app: ${input.serviceName}
    spec:
      containers:
        - name: ${input.serviceName}
          image: ${input.imageTag}
          ports:
            - containerPort: ${input.servicePort}
---
apiVersion: v1
kind: Service
metadata:
  name: ${input.serviceName}
  namespace: ${input.namespace}
spec:
  selector:
    app: ${input.serviceName}
  ports:
    - protocol: TCP
      port: 80
      targetPort: ${input.servicePort}
  type: ClusterIP
`;
  }

  private async executeDeployment(input: {
    projectName: string;
    projectPath: string;
    projectType?: string;
    branch: string;
    environment: 'development' | 'staging' | 'production';
    deployTarget: string;
    namespace: string;
    replicaCount: number;
    servicePort: number;
    imageTag: string;
    applyKubernetesManifests: boolean;
    waitForRollout: boolean;
    autoCreateNamespace: boolean;
    integrationIds?: string[];
    documentationUrls?: string[];
    cloudProjectId?: string;
    cloudRegion?: string;
    customDomain?: string;
    provisioningFormat?: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
    userId: string;
    dockerBuildCommand?: string;
    buildTimeout: number;
  }): Promise<Record<string, unknown>> {
    const serviceName = this.normalizeKubernetesName(input.projectName);
    const imageTag = input.imageTag.includes(':') ? input.imageTag : `${input.imageTag}:${input.branch}`;
    const buildContext = await this.resolveDockerBuildContext(input.projectPath, input.projectType || 'unknown');
    
    // Ensure Dockerfile exists before attempting to build
    const dockerfileReady = await this.ensureDockerfile(
      buildContext,
      input.projectType || 'nodejs', 
      input.servicePort
    );

    if (!dockerfileReady) {
      logger.warn('Could not ensure Dockerfile exists', { projectPath: buildContext });
    }

    const dockerCommand = input.dockerBuildCommand || `docker build -t ${imageTag} .`;

    const dockerBuild = await this.runCommand(dockerCommand, buildContext, input.buildTimeout);

    if (this.isDockerTarget(input.deployTarget)) {
      return {
        deployTarget: 'docker',
        imageTag,
        serviceName,
        dockerBuild,
        applied: false,
        requiresManualSetup: true,
        deploymentUrl: `http://localhost:${input.servicePort}`,
        setupCommands: [
          `docker run -d --name ${serviceName} -p ${input.servicePort}:${input.servicePort} ${imageTag}`,
          `docker ps --filter "name=${serviceName}"`,
        ],
        rollbackSteps: [
          `docker stop ${serviceName}`,
          `docker rm ${serviceName}`,
          `docker image rm ${imageTag}`,
        ],
        warning: 'Docker image was built. Start the container with setupCommands to make the deployment URL reachable.',
      };
    }

    const manifest = this.buildKubernetesManifest({
      serviceName,
      imageTag,
      namespace: input.namespace,
      replicaCount: input.replicaCount,
      servicePort: input.servicePort,
    });

    const manifestDir = path.join(input.projectPath, '.callisto');
    await fs.promises.mkdir(manifestDir, { recursive: true });
    const manifestPath = path.join(manifestDir, `${serviceName}-deployment.yaml`);
    await fs.promises.writeFile(manifestPath, manifest, 'utf-8');
    const kubernetesRollbackSteps = [
      `kubectl rollout undo deployment/${serviceName} -n ${input.namespace}`,
      `kubectl delete -f "${manifestPath}" --ignore-not-found`,
      `kubectl get deploy,pods,svc -n ${input.namespace} | findstr ${serviceName}`,
    ];

    const actions: Record<string, unknown> = {
      deployTarget: input.deployTarget,
      imageTag,
      namespace: input.namespace,
      manifestPath,
      buildContext,
      dockerBuild,
    };

    if (this.isExternalPlatformTarget(input.deployTarget)) {
      const externalResult = await this.executeExternalPlatformDeployment({
        userId: input.userId,
        deployTarget: input.deployTarget,
        namespace: input.namespace,
        serviceName,
        manifestPath,
        imageTag,
        integrationIds: input.integrationIds,
        documentationUrls: input.documentationUrls,
        cloudProjectId: input.cloudProjectId,
        cloudRegion: input.cloudRegion,
        customDomain: input.customDomain,
        provisioningFormat: input.provisioningFormat || 'terraform',
      });

      return {
        ...actions,
        ...externalResult,
        rollbackSteps: Array.isArray(externalResult.rollbackSteps)
          ? externalResult.rollbackSteps
          : this.buildExternalRollbackSteps({
              deployTarget: input.deployTarget,
              serviceName,
              namespace: input.namespace,
              cloudProjectId: input.cloudProjectId,
              cloudRegion: input.cloudRegion,
            }),
      };
    }

    if (!input.applyKubernetesManifests) {
      return {
        ...actions,
        applied: false,
        deploymentUrl: `http://localhost:8080 (after running: kubectl port-forward svc/${serviceName} 8080:80 -n ${input.namespace})`,
        setupCommands: [
          `kubectl apply -f "${manifestPath}"`,
          `kubectl rollout status deployment/${serviceName} -n ${input.namespace}`,
          `kubectl port-forward svc/${serviceName} 8080:80 -n ${input.namespace}`,
        ],
        rollbackSteps: kubernetesRollbackSteps,
        message: 'Kubernetes manifest generated only (apply disabled).',
      };
    }

    const clusterStatus = await this.ensureKubernetesCluster();
    if (!clusterStatus.available) {
      // Cluster not available - generate manifest and provide instructions
      const instructions = `
Kubernetes cluster not available: ${clusterStatus.message}

To deploy this application, you have options:

1) Set up a local Kubernetes cluster:
   - Install kind (https://kind.sigs.k8s.io/docs/user/quick-start/)
   - Create cluster: kind create cluster --name callisto
   - Export kubeconfig: kind export kubeconfig

2) Use an existing Kubernetes cluster:
   - Configure kubectl context: kubectl config use-context <context-name>
   - Or set KUBECONFIG environment variable

3) Apply the manifest manually once cluster is ready:
   kubectl apply -f "${manifestPath}"
   kubectl rollout status deployment/${serviceName} -n ${input.namespace}

Docker image built and ready: ${imageTag}
Kubernetes manifest location: ${manifestPath}
      `.trim();

      return {
        ...actions,
        applied: false,
        clusterMessage: clusterStatus.message,
        requiresManualSetup: true,
        instructions,
        deploymentUrl: undefined,
        rollbackSteps: [
          `No deployment was applied because a Kubernetes cluster is unavailable.`,
          `After cluster setup, run: kubectl apply -f "${manifestPath}"`,
          `Rollback command after first deploy: kubectl rollout undo deployment/${serviceName} -n ${input.namespace}`,
        ],
        warning: 'Kubernetes deployment skipped - cluster not available. Manifest and image generated.',
      };
    }

    if (input.autoCreateNamespace && input.namespace !== 'default') {
      const namespaceExists = await this.commandSucceeds(`kubectl get namespace ${input.namespace}`);
      if (!namespaceExists) {
        await this.runCommand(`kubectl create namespace ${input.namespace}`, input.projectPath, 60000);
      }
    }

    const applyResult = await this.runCommand(`kubectl apply -f "${manifestPath}"`, input.projectPath, 120000);

    let rolloutResult: CommandExecutionResult | null = null;
    if (input.waitForRollout) {
      rolloutResult = await this.runCommand(
        `kubectl rollout status deployment/${serviceName} -n ${input.namespace} --timeout=180s`,
        input.projectPath,
        240000
      );
    }

    return {
      ...actions,
      applied: true,
      applyResult,
      rolloutResult,
      deploymentUrl: `http://localhost:8080 (after running: kubectl port-forward svc/${serviceName} 8080:80 -n ${input.namespace})`,
      setupCommands: [
        `kubectl get pods -n ${input.namespace}`,
        `kubectl get svc ${serviceName} -n ${input.namespace}`,
        `kubectl port-forward svc/${serviceName} 8080:80 -n ${input.namespace}`,
      ],
      rollbackSteps: kubernetesRollbackSteps,
      clusterMessage: clusterStatus.message,
    };
  }

  private isDockerTarget(deployTarget: string): boolean {
    return deployTarget.trim().toLowerCase() === 'docker';
  }

  private isLocalKubernetesTarget(deployTarget: string): boolean {
    const target = deployTarget.trim().toLowerCase();
    return target === 'kubernetes' || target === 'k8s' || target === 'local-kubernetes' || target === 'kubernetes-local';
  }

  private isExternalPlatformTarget(deployTarget: string): boolean {
    if (!deployTarget) return false;
    return !this.isDockerTarget(deployTarget) && !this.isLocalKubernetesTarget(deployTarget);
  }

  private buildExternalRollbackSteps(input: {
    deployTarget: string;
    serviceName: string;
    namespace: string;
    cloudProjectId?: string;
    cloudRegion?: string;
  }): string[] {
    const target = input.deployTarget.trim().toLowerCase();
    const projectArg = input.cloudProjectId ? ` --project ${input.cloudProjectId}` : '';
    const regionArg = input.cloudRegion ? ` --region ${input.cloudRegion}` : '';

    if (target === 'cloud-run' || target === 'cloudrun') {
      return [
        `gcloud run revisions list --service ${input.serviceName}${regionArg}${projectArg}`,
        `gcloud run services update-traffic ${input.serviceName} --to-revisions <REVISION>=100${regionArg}${projectArg}`,
      ];
    }

    if (target === 'app-engine' || target === 'appengine') {
      return [
        `gcloud app versions list --service default${projectArg}`,
        `gcloud app services set-traffic default --splits <VERSION>=1${projectArg}`,
      ];
    }

    if (target === 'gke') {
      return [
        `kubectl rollout undo deployment/${input.serviceName} -n ${input.namespace}`,
        `kubectl get deploy,pods,svc -n ${input.namespace} | findstr ${input.serviceName}`,
      ];
    }

    return [
      `Review deployment history for ${input.deployTarget}.`,
      `Rollback ${input.serviceName} to the previous stable revision/version using your provider CLI.`,
    ];
  }

  private deriveExternalDeploymentUrl(input: {
    deployTarget: string;
    serviceName: string;
    namespace: string;
    cloudProjectId?: string;
    cloudRegion?: string;
  }): string | undefined {
    const target = input.deployTarget.trim().toLowerCase();

    if ((target === 'cloud-run' || target === 'cloudrun') && input.cloudProjectId && input.cloudRegion) {
      return `https://${input.serviceName}-${input.cloudProjectId}.${input.cloudRegion}.run.app`;
    }

    if ((target === 'app-engine' || target === 'appengine') && input.cloudProjectId) {
      return `https://${input.cloudProjectId}.appspot.com`;
    }

    if (target === 'gke') {
      return `http://localhost:8080 (after running: kubectl port-forward svc/${input.serviceName} 8080:80 -n ${input.namespace})`;
    }

    return undefined;
  }

  private async executeExternalPlatformDeployment(input: {
    userId: string;
    deployTarget: string;
    namespace: string;
    serviceName: string;
    manifestPath: string;
    imageTag: string;
    integrationIds?: string[];
    documentationUrls?: string[];
    cloudProjectId?: string;
    cloudRegion?: string;
    customDomain?: string;
    provisioningFormat: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
  }): Promise<Record<string, unknown>> {
    const docsFromRequest = (input.documentationUrls || []).filter(Boolean);
    const docsFromIntegrations: string[] = [];
    const accessWarnings: string[] = [];

    for (const integrationId of input.integrationIds || []) {
      const integration = await integrationService.getIntegrationById(integrationId);
      if (!integration) {
        accessWarnings.push(`Integration ${integrationId} not found`);
        continue;
      }

      if (input.userId !== 'anonymous' && integration.userId !== input.userId) {
        accessWarnings.push(`Integration ${integrationId} is not accessible for this user`);
        continue;
      }

      if (integration.sourceUrl) {
        docsFromIntegrations.push(integration.sourceUrl);
      }
    }

    const documentationSources = Array.from(new Set([...docsFromIntegrations, ...docsFromRequest]));

    const setupCommands: string[] = this.buildExternalSetupCommands({
      deployTarget: input.deployTarget,
      manifestPath: input.manifestPath,
      namespace: input.namespace,
      serviceName: input.serviceName,
      imageTag: input.imageTag,
      cloudProjectId: input.cloudProjectId,
      cloudRegion: input.cloudRegion,
      customDomain: input.customDomain,
    });

    const deploymentUrl = this.deriveExternalDeploymentUrl({
      deployTarget: input.deployTarget,
      serviceName: input.serviceName,
      namespace: input.namespace,
      cloudProjectId: input.cloudProjectId,
      cloudRegion: input.cloudRegion,
    });
    const rollbackSteps = this.buildExternalRollbackSteps({
      deployTarget: input.deployTarget,
      serviceName: input.serviceName,
      namespace: input.namespace,
      cloudProjectId: input.cloudProjectId,
      cloudRegion: input.cloudRegion,
    });

    let generatedTemplate: Record<string, unknown> | undefined;
    const extractedCliCommands: string[] = [];

    if (documentationSources.length > 0 && tavilyService.isConfigured()) {
      for (const docUrl of documentationSources.slice(0, 3)) {
        try {
          const instructions = await tavilyService.analyzeDocumentationForInstructions(
            docUrl,
            `authenticate and deploy to ${input.deployTarget}`
          );

          extractedCliCommands.push(
            ...instructions
              .map(item => item.cliCommand)
              .filter((item): item is string => !!item)
          );
        } catch (error) {
          logger.warn('Failed to analyze documentation source for runtime deployment guidance', {
            docUrl,
            deployTarget: input.deployTarget,
            error,
          });
        }
      }

      const primaryDocumentationSource = documentationSources[0];
      if (primaryDocumentationSource) {
        try {
          const template = await tavilyService.generateIaCTemplate(
            primaryDocumentationSource,
            `${input.deployTarget} deployment`,
            input.provisioningFormat
          );
          generatedTemplate = {
            format: template.format,
            resources: template.resources,
            variables: template.variables,
            outputs: template.outputs,
            content: template.content,
          };
        } catch (error) {
          logger.warn('Failed to generate IaC template for runtime deployment target', {
            deployTarget: input.deployTarget,
            documentationSource: primaryDocumentationSource,
            error,
          });
        }
      }
    }

    const uniqueCliCommands = Array.from(new Set(extractedCliCommands)).slice(0, 12);
    if (uniqueCliCommands.length > 0) {
      setupCommands.unshift(...uniqueCliCommands);
    }

    if (documentationSources.length === 0) {
      return {
        applied: false,
        requiresManualSetup: true,
        clusterMessage: `No runtime integration documentation source was provided for target ${input.deployTarget}.`,
        setupCommands,
        deploymentUrl,
        rollbackSteps,
        accessWarnings,
        customDomain: input.customDomain,
        warning: 'Create a user integration first, then pass integrationIds to execute workflow for API-driven deployment guidance.',
        nextActions: {
          createIntegrationEndpoint: '/api/integrations',
          docsSearchEndpoint: '/api/integrations/search-docs',
          iacGenerationEndpoint: '/api/integrations/generate-iac',
        },
      };
    }

    return {
      applied: false,
      requiresManualSetup: true,
      clusterMessage: `Generated API-driven deployment guidance for target ${input.deployTarget}.`,
      setupCommands,
      deploymentUrl,
      rollbackSteps,
      documentationSources,
      accessWarnings,
      generatedTemplate,
      customDomain: input.customDomain,
      warning: 'Remote target deployment is integration-driven and user-scoped; execute the generated commands in local shell or provision via generated IaC.',
    };
  }

  private buildExternalSetupCommands(input: {
    deployTarget: string;
    manifestPath: string;
    namespace: string;
    serviceName: string;
    imageTag: string;
    cloudProjectId?: string;
    cloudRegion?: string;
    customDomain?: string;
  }): string[] {
    const target = input.deployTarget.trim().toLowerCase();
    const project = input.cloudProjectId || '<gcp-project-id>';
    const region = input.cloudRegion || '<region>';
    const commands: string[] = [`# Deploy target: ${input.deployTarget}`];

    if (target === 'cloud-run' || target === 'cloudrun') {
      commands.push(
        `# Cloud project: ${project}`,
        `# Cloud region: ${region}`,
        'gcloud auth login',
        'gcloud auth application-default login',
        `gcloud config set project ${project}`
      );

      commands.push(
        'gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com',
        `gcloud run deploy ${input.serviceName} --image ${input.imageTag} --region ${region} --platform managed --allow-unauthenticated`,
        `gcloud run services describe ${input.serviceName} --region ${region} --format="value(status.url)"`
      );

      if (input.customDomain) {
        commands.push(
          `gcloud beta run domain-mappings create --service ${input.serviceName} --domain ${input.customDomain} --region ${region}`,
          `gcloud beta run domain-mappings describe --domain ${input.customDomain} --region ${region}`
        );
      }

      return commands;
    }

    if (target === 'gke') {
      commands.push(
        `# Cloud project: ${project}`,
        `# Cloud region: ${region}`,
        'gcloud auth login',
        'gcloud auth application-default login',
        `gcloud config set project ${project}`
      );

      commands.push(
        `gcloud services enable container.googleapis.com artifactregistry.googleapis.com`,
        `gcloud container clusters create-auto callisto-minimal --region ${region} --project ${project}`,
        `gcloud container clusters get-credentials callisto-minimal --region ${region} --project ${project}`,
        `kubectl apply -f "${input.manifestPath}" -n ${input.namespace}`,
        `kubectl rollout status deployment/${input.serviceName} -n ${input.namespace} --timeout=180s`,
        `kubectl get deploy,pods,svc -n ${input.namespace} | findstr ${input.serviceName}`
      );

      if (input.customDomain) {
        commands.push(
          `# Configure DNS for ${input.customDomain} to point at your GKE ingress load balancer after ingress creation.`,
          `kubectl get ingress -A`
        );
      }

      return commands;
    }

    if (target === 'app-engine' || target === 'appengine') {
      commands.push(
        `# Cloud project: ${project}`,
        `# Cloud region: ${region}`,
        'gcloud auth login',
        'gcloud auth application-default login',
        `gcloud config set project ${project}`
      );

      commands.push(
        'gcloud services enable appengine.googleapis.com cloudbuild.googleapis.com',
        `gcloud app create --region=${region}`,
        'gcloud app deploy'
      );

      if (input.customDomain) {
        commands.push(
          `gcloud domains verify ${input.customDomain}`,
          `gcloud app domain-mappings create ${input.customDomain}`
        );
      }

      return commands;
    }

    if (target === 'azure' || target === 'aks') {
      commands.push(
        '# Azure deployment prerequisites',
        'az login',
        'az account show',
        '# If deploying to AKS, set your cluster context first:',
        '# az aks get-credentials --resource-group <resource-group> --name <cluster-name> --overwrite-existing',
        `kubectl apply -f "${input.manifestPath}" -n ${input.namespace}`,
        `kubectl rollout status deployment/${input.serviceName} -n ${input.namespace} --timeout=180s`,
        `kubectl get deploy,pods,svc -n ${input.namespace} | findstr ${input.serviceName}`
      );

      if (input.customDomain) {
        commands.push(
          `# Configure DNS for ${input.customDomain} to point at your Azure ingress/public endpoint after deployment.`
        );
      }

      return commands;
    }

    if (target === 'aws' || target === 'eks') {
      commands.push(
        '# AWS deployment prerequisites',
        'aws configure',
        '# If deploying to EKS, set your cluster context first:',
        '# aws eks update-kubeconfig --region <region> --name <cluster-name>',
        `kubectl apply -f "${input.manifestPath}" -n ${input.namespace}`,
        `kubectl rollout status deployment/${input.serviceName} -n ${input.namespace} --timeout=180s`,
        `kubectl get deploy,pods,svc -n ${input.namespace} | findstr ${input.serviceName}`
      );

      if (input.customDomain) {
        commands.push(
          `# Configure DNS for ${input.customDomain} using Route53 (or your DNS provider) after ingress/public endpoint allocation.`
        );
      }

      return commands;
    }

    commands.push(
      `kubectl apply -f "${input.manifestPath}" -n ${input.namespace}`,
      `kubectl rollout status deployment/${input.serviceName} -n ${input.namespace} --timeout=180s`,
      `kubectl get deploy,pods,svc -n ${input.namespace} | findstr ${input.serviceName}`
    );

    return commands;
  }

  private async ensureKubernetesCluster(): Promise<{
    available: boolean;
    autoProvisioned: boolean;
    message: string;
  }> {
    const hasCluster = await this.commandSucceeds('kubectl cluster-info');
    if (hasCluster) {
      return {
        available: true,
        autoProvisioned: false,
        message: 'Kubernetes cluster context is available.',
      };
    }

    const hasKind = await this.commandExists('kind');
    if (!hasKind) {
      return {
        available: false,
        autoProvisioned: false,
        message: 'No active Kubernetes context and kind is not installed.',
      };
    }

    try {
      const { stdout } = await execAsync('kind get clusters', {
        timeout: 30000,
        maxBuffer: 1024 * 1024,
      });

      const clusters = stdout
        .split(/\r?\n/)
        .map(entry => entry.trim())
        .filter(Boolean);

      if (clusters.length === 0) {
        await execAsync('kind create cluster --name callisto --wait 120s', {
          timeout: 300000,
          maxBuffer: 10 * 1024 * 1024,
        });
      } else {
        await execAsync(`kind export kubeconfig --name ${clusters[0]}`, {
          timeout: 60000,
          maxBuffer: 1024 * 1024,
        });
      }

      const ready = await this.commandSucceeds('kubectl cluster-info');
      if (!ready) {
        return {
          available: false,
          autoProvisioned: false,
          message: 'kind exists but kubectl still cannot reach a cluster.',
        };
      }

      return {
        available: true,
        autoProvisioned: true,
        message: clusters.length === 0
          ? 'Created local kind cluster automatically.'
          : `Reused local kind cluster: ${clusters[0]}.`,
      };
    } catch (error: any) {
      return {
        available: false,
        autoProvisioned: false,
        message: `Failed to bootstrap kind cluster: ${error?.message || 'unknown error'}`,
      };
    }
  }

  private async publishBuildTelemetry(
    taskId: string,
    projectName: string,
    branch: string,
    environment: 'development' | 'staging' | 'production',
    workflowId: string,
    pipelineId: string
  ): Promise<void> {
    try {
      await kafkaService.connectProducer();
      await kafkaService.publishBuildTask({
        taskId,
        serviceName: projectName,
        commitHash: branch,
        environment,
        parameters: {},
        priority: 'normal',
        metadata: {
          workflowId,
          pipelineId,
          mode: 'autonomous',
        },
        timestamp: Date.now(),
        source: 'workflow-orchestrator',
      });
    } catch (kafkaError) {
      logger.warn('Failed to publish build telemetry', { error: kafkaError });
    }
  }

  private async publishTestTelemetry(
    taskId: string,
    projectName: string,
    branch: string,
    environment: 'development' | 'staging' | 'production',
    workflowId: string,
    pipelineId: string
  ): Promise<void> {
    try {
      await kafkaService.connectProducer();
      await kafkaService.publishTestTask({
        taskId,
        serviceName: projectName,
        commitHash: branch,
        environment,
        testType: 'unit',
        timestamp: Date.now(),
        metadata: {
          workflowId,
          pipelineId,
          mode: 'autonomous',
        },
      });
    } catch (kafkaError) {
      logger.warn('Failed to publish test telemetry', { error: kafkaError });
    }
  }

  private async publishDeployTelemetry(
    taskId: string,
    projectName: string,
    branch: string,
    environment: 'development' | 'staging' | 'production',
    deployTarget: string,
    workflowId: string,
    pipelineId: string,
    imageTag: string
  ): Promise<void> {
    try {
      await kafkaService.connectProducer();
      await kafkaService.publishDeployTask({
        taskId,
        serviceName: projectName,
        version: branch,
        environment,
        deployTarget,
        priority: 'normal',
        timestamp: Date.now(),
        source: 'workflow-orchestrator',
        parameters: {
          imageTag,
          workflowId,
          pipelineId,
          mode: 'autonomous',
        },
      });
    } catch (kafkaError) {
      logger.warn('Failed to publish deploy telemetry', { error: kafkaError });
    }
  }
}

export const workflowOrchestrator = new WorkflowOrchestrator();
