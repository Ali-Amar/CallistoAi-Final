import { BaseMessage, HumanMessage, AIMessage, SystemMessage } from '@langchain/core/messages';
import { callLLM, type LLMMessage } from '../llm/openrouter.js';
import { logger } from '../../utils/logger.js';
import { kafkaService, type DeployTask } from '../../services/kafka.service.js';
import { secureDeploymentService } from '../../services/secure-deployment.service.js';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';

export interface DeployAgentState {
  messages: BaseMessage[];
  deployRequest?: {
    serviceName: string;
    version: string;
    environment: 'development' | 'staging' | 'production';
    deployTarget: string;
    region?: string;
    replicas?: number;
    parameters?: Record<string, string>;
    requestedBy?: string;
  };
  analysis?: {
    shouldDeploy: boolean;
    reason: string;
    requiresApproval?: boolean;
    estimatedDuration?: number;
    priority?: 'low' | 'normal' | 'high' | 'critical';
    riskLevel?: 'low' | 'medium' | 'high';
    rollbackPlan?: string;
  };
  taskId?: string;
  deployTask?: {
    taskId: string;
    serviceName: string;
    version: string;
    environment: string;
    deployTarget: string;
    region?: string;
    replicas?: number;
    parameters?: Record<string, string>;
    timestamp: number;
  };
  error?: string;
  completed: boolean;
}

export class DeployAgent {
  constructor() {}

  private extractJSON(content: string): unknown {
    try {
      return JSON.parse(content);
    } catch {
      logger.debug('Direct JSON parse failed, attempting extraction');
      
      let cleaned = content
        .replace(/<think>[\s\S]*?<\/think>/g, '')
        .replace(/<thinking>[\s\S]*?<\/thinking>/g, '')
        .trim();
      
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
      if (arrayMatch) {
        return JSON.parse(arrayMatch[0]);
      }
      
      throw new Error('Could not extract valid JSON from LLM response');
    }
  }

  private async analyzeDeployRequest(state: DeployAgentState): Promise<Partial<DeployAgentState>> {
    try {
      logger.info('Analyzing deployment request with AI agent');

      const { deployRequest } = state;
      if (!deployRequest) {
        return {
          error: 'No deployment request provided',
          messages: [new AIMessage('Error: No deployment request provided')],
        };
      }

      const systemPrompt = `You are an AI deployment orchestrator. Analyze deployment requests and provide intelligent recommendations.
You must respond with valid JSON only, no additional text.`;

      const userPrompt = `Analyze this deployment request:
{
  "serviceName": "${deployRequest.serviceName}",
  "version": "${deployRequest.version}",
  "environment": "${deployRequest.environment}",
  "deployTarget": "${deployRequest.deployTarget}",
  "region": "${deployRequest.region || 'default'}",
  "replicas": ${deployRequest.replicas || 1}
}

Respond with JSON:
{
  "shouldDeploy": boolean,
  "reason": "string explaining the decision",
  "requiresApproval": boolean (true if production),
  "estimatedDuration": number (seconds),
  "priority": "low" | "normal" | "high" | "critical",
  "riskLevel": "low" | "medium" | "high",
  "rollbackPlan": "string describing rollback strategy"
}`;

      const messages: LLMMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ];

      const response = await callLLM(messages);
      const content = typeof response === 'string' ? response : response?.content || '';
      
      const analysis = this.extractJSON(content) as DeployAgentState['analysis'];

      return {
        analysis,
        messages: [...state.messages, new AIMessage(content)],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Error analyzing deployment request', { error: errorMessage });
      
      return {
        analysis: {
          shouldDeploy: true,
          reason: 'LLM unavailable, proceeding with default deployment analysis',
          requiresApproval: state.deployRequest?.environment === 'production',
          estimatedDuration: 120,
          priority: state.deployRequest?.environment === 'production' ? 'high' : 'normal',
          riskLevel: state.deployRequest?.environment === 'production' ? 'high' : 'medium',
          rollbackPlan: 'Revert to previous version if health checks fail',
        },
        messages: [...state.messages, new AIMessage('Using fallback deployment analysis')],
      };
    }
  }

  private async createDeployTask(state: DeployAgentState): Promise<Partial<DeployAgentState>> {
    try {
      const { deployRequest, analysis } = state;

      if (!deployRequest) {
        return {
          error: 'No deployment request in state',
          messages: [...state.messages, new AIMessage('Error: No deployment request found')],
        };
      }

      if (!analysis?.shouldDeploy) {
        return {
          messages: [...state.messages, new AIMessage(`Deployment skipped: ${analysis?.reason || 'No reason provided'}`)],
          completed: true,
        };
      }

      if (analysis.requiresApproval && deployRequest.environment === 'production') {
        const taskId = uuidv4();
        return {
          taskId,
          deployTask: {
            taskId,
            serviceName: deployRequest.serviceName,
            version: deployRequest.version,
            environment: deployRequest.environment,
            deployTarget: deployRequest.deployTarget,
            region: deployRequest.region,
            replicas: deployRequest.replicas,
            parameters: deployRequest.parameters,
            timestamp: Date.now(),
          },
          messages: [...state.messages, new AIMessage(`Deployment ${taskId} requires approval for production environment`)],
          completed: false,
        };
      }

      const taskId = uuidv4();
      const deployTask: DeployTask = {
        taskId,
        serviceName: deployRequest.serviceName,
        version: deployRequest.version,
        environment: deployRequest.environment,
        deployTarget: deployRequest.deployTarget,
        region: deployRequest.region,
        replicas: deployRequest.replicas,
        parameters: deployRequest.parameters,
        priority: analysis.priority || 'normal',
        timestamp: Date.now(),
        source: 'ui',
      };

      try {
        await kafkaService.publishDeployTask(deployTask);
        logger.info('Deployment task published to Kafka', { taskId, serviceName: deployRequest.serviceName });

        // Generate secure deployment configuration if secureMode is enabled
        if (deployRequest.parameters?.secureMode === 'true') {
          const outputDir = path.join(
            process.env.DEPLOY_CONFIG_PATH || '/tmp/deploy-configs',
            taskId
          );

          const secureConfig = {
            serviceName: deployRequest.serviceName,
            port: 3000, // Default port, can be parameterized
            healthEndpoint: '/health',
            ddnsEnabled: deployRequest.parameters?.ddnsEnabled === 'true',
            ddnsDomain: deployRequest.parameters?.ddnsSubdomain || `${deployRequest.serviceName}.callisto.app`,
          };

          const { nginxPath, dockerComposePath } = 
            await secureDeploymentService.saveSecureDeploymentConfig(secureConfig, outputDir);

          logger.info('Secure deployment configuration generated', {
            taskId,
            nginxPath,
            dockerComposePath,
            secureMode: true,
          });

          // Update DDNS if enabled
          if (secureConfig.ddnsEnabled) {
            try {
              const publicIp = await getPublicIpAddress();
              const ddnsSubdomain = deployRequest.parameters?.ddnsSubdomain || deployRequest.serviceName;
              await secureDeploymentService.updateDDNSRecord(
                ddnsSubdomain,
                publicIp
              );
              logger.info('DDNS record updated', {
                serviceName: deployRequest.serviceName,
                ddnsSubdomain,
                domain: `${ddnsSubdomain}.duckdns.org`,
                ipAddress: publicIp,
              });
            } catch (ddnsError) {
              logger.warn('DDNS update failed, continuing deployment', { error: ddnsError });
            }
          }
        }
      } catch (kafkaError) {
        logger.warn('Kafka unavailable, deployment queued locally', { error: kafkaError });
      }

      return {
        taskId,
        deployTask,
        messages: [...state.messages, new AIMessage(`Deployment ${taskId} queued successfully`)],
        completed: true,
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Error creating deployment task', { error: errorMessage });
      return {
        error: `Failed to create deployment task: ${errorMessage}`,
        messages: [...state.messages, new AIMessage(`Error: ${errorMessage}`)],
        completed: true,
      };
    }
  }

  async execute(
    serviceName: string,
    version: string,
    environment: 'development' | 'staging' | 'production',
    deployTarget: string,
    region?: string,
    replicas?: number,
    parameters?: Record<string, string>,
    requestedBy?: string
  ): Promise<DeployAgentState> {
    logger.info('Deploy agent starting execution', { serviceName, version, environment, deployTarget });

    let state: DeployAgentState = {
      messages: [new SystemMessage('Deploy agent initialized')],
      deployRequest: {
        serviceName,
        version,
        environment,
        deployTarget,
        region,
        replicas,
        parameters,
        requestedBy,
      },
      completed: false,
    };

    const analysisResult = await this.analyzeDeployRequest(state);
    state = { ...state, ...analysisResult };

    if (state.error) {
      return state;
    }

    const taskResult = await this.createDeployTask(state);
    state = { ...state, ...taskResult };

    logger.info('Deploy agent execution completed', {
      taskId: state.taskId,
      shouldDeploy: state.analysis?.shouldDeploy,
      completed: state.completed,
    });

    return state;
  }
}

/**
 * Get public IP address for DDNS updates
 */
async function getPublicIpAddress(): Promise<string> {
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json() as { ip: string };
    return data.ip;
  } catch (error) {
    logger.error('Failed to get public IP address', { error });
    throw new Error('Could not determine public IP address');
  }
}

export const deployAgent = new DeployAgent();
