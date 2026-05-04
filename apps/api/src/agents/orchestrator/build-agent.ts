import { BaseMessage, HumanMessage, AIMessage, SystemMessage } from "@langchain/core/messages";
import { callLLM, type LLMMessage } from '../llm/openrouter.js';
import { logger } from '../../utils/logger.js';
import { kafkaService, type BuildTask } from '../../services/kafka.service.js';
import { redisService } from '../../services/redis.service.js';
import { getMCPClient } from '../../services/mcp.service.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Agent State for Build Orchestration
 */
export interface BuildAgentState {
  messages: BaseMessage[];
  buildRequest?: {
    serviceName: string;
    commitHash: string;
    environment: string;
    parameters?: Record<string, string>;
    requestedBy?: string;
  };
  analysis?: {
    shouldBuild: boolean;
    reason: string;
    cacheHit?: boolean;
    estimatedDuration?: number;
    priority?: 'low' | 'normal' | 'high';
  };
  taskId?: string;
  buildTask?: BuildTask;
  error?: string;
  completed: boolean;
}

/**
 * Build Agent using a simplified workflow approach
 * This agent analyzes build requests and decides whether to trigger builds
 * 
 * Note: This is a simplified version that works without LangGraph due to type compatibility issues.
 * The workflow is implemented as a sequential state machine with manual state management.
 */
export class BuildAgent {
  constructor() {
    // Workflow is implemented in the execute method
  }

  /**
   * Extract JSON from LLM response that might contain extra text or thinking tags
   */
  private extractJSON(content: string): any {
    try {
      // Try parsing directly first
      return JSON.parse(content);
    } catch (e) {
      // If direct parse fails, try to extract JSON from the content
      logger.debug('Direct JSON parse failed, attempting extraction');
      
      // Remove thinking tags and extract JSON
      let cleaned = content
        .replace(/<think>[\s\S]*?<\/think>/g, '') // Remove <think>...</think>
        .replace(/<thinking>[\s\S]*?<\/thinking>/g, '') // Remove <thinking>...</thinking>
        .trim();
      
      // Try to find JSON object in the cleaned content
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      // If still no match, try finding JSON array
      const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
      if (arrayMatch) {
        return JSON.parse(arrayMatch[0]);
      }
      
      throw new Error('Could not extract valid JSON from LLM response');
    }
  }

  /**
   * Node: Analyze the build request using LLM with MCP tool context
   */
  private async analyzeRequest(state: BuildAgentState): Promise<Partial<BuildAgentState>> {
    try {
      logger.info('Analyzing build request with AI agent + MCP tools');

      const { buildRequest } = state;
      if (!buildRequest) {
        return {
          error: "No build request provided",
          messages: [new AIMessage("Error: No build request provided")],
        };
      }

      // Initialize MCP client and gather additional context
      const mcpClient = getMCPClient();
      
      // Check build cache
      const cacheStatus = await mcpClient.checkBuildCache(
        buildRequest.serviceName,
        buildRequest.commitHash
      );
      
      // Query dependency graph
      const dependencies = await mcpClient.queryDependencies(buildRequest.serviceName);
      
      // Get service metadata
      const metadata = await mcpClient.getServiceMetadata(buildRequest.serviceName);

      const systemPrompt = `You are a CI/CD build orchestration expert with access to system information. Analyze build requests and make intelligent decisions about:
1. Whether a build should be triggered
2. Priority level (low, normal, high)
3. Estimated build duration
4. Any potential issues or concerns

Use the following context:
- Build Cache: ${cacheStatus.isCached ? 'HIT - Last build: ' + new Date(cacheStatus.lastBuildTime || 0).toISOString() : 'MISS'}
- Dependencies: ${dependencies.dependencies.length} upstream, ${dependencies.dependents.length} downstream
- Service Metadata: ${JSON.stringify(metadata)}

Respond in JSON format with:
{
  "shouldBuild": boolean,
  "reason": string,
  "priority": "low" | "normal" | "high",
  "estimatedDuration": number (in minutes),
  "concerns": string[],
  "cacheHit": boolean
}`;

      const userPrompt = `Analyze this build request:
- Service: ${buildRequest.serviceName}
- Commit/Branch: ${buildRequest.commitHash}
- Environment: ${buildRequest.environment}
- Requested by: ${buildRequest.requestedBy || 'Unknown'}
- Cache Hit: ${cacheStatus.isCached}
- Upstream Dependencies: ${dependencies.dependencies.join(', ') || 'none'}
- Downstream Services: ${dependencies.dependents.join(', ') || 'none'}
- Additional parameters: ${JSON.stringify(buildRequest.parameters || {})}

Should this build be triggered? Consider:
- Is this a valid environment?
- Cache status and whether to use cached build
- Impact on dependent services
- Are there any red flags?
- What priority should it have?`;

      const messages: LLMMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ];

      const response = await callLLM(messages, { temperature: 0.3 });
      
      // Extract JSON from response (handles thinking tags and extra text)
      logger.debug('LLM response:', { content: response.content.substring(0, 200) });
      const analysisData = this.extractJSON(response.content);

      const analysis = {
        shouldBuild: analysisData.shouldBuild && !cacheStatus.isCached,
        reason: analysisData.reason,
        priority: analysisData.priority || 'normal',
        estimatedDuration: analysisData.estimatedDuration,
        cacheHit: cacheStatus.isCached,
      };

      logger.info('Build analysis complete', { 
        analysis,
        dependencies: {
          upstream: dependencies.dependencies.length,
          downstream: dependencies.dependents.length
        }
      });

      return {
        analysis,
        messages: [
          new AIMessage(`Analysis: ${analysisData.reason}\nCache: ${cacheStatus.isCached ? 'HIT' : 'MISS'}\nDependencies: ${dependencies.dependencies.length} upstream`),
        ],
      };
    } catch (error: any) {
      logger.error('Failed to analyze request', error);
      return {
        error: `Analysis failed: ${error.message}`,
        messages: [new AIMessage(`Error during analysis: ${error.message}`)],
      };
    }
  }

  /**
   * Node: Check cache for similar builds
   */
  private async checkCache(state: BuildAgentState): Promise<Partial<BuildAgentState>> {
    try {
      logger.info('Checking cache for previous builds');

      const { buildRequest, analysis } = state;
      if (!buildRequest || !analysis) {
        return { error: "Missing build request or analysis" };
      }

      // Generate cache key based on service, commit, and environment
      const cacheKey = `${buildRequest.serviceName}:${buildRequest.commitHash}:${buildRequest.environment}`;
      
      const cachedBuild = await redisService.getCachedBuild(cacheKey);

      if (cachedBuild) {
        logger.info('Found cached build result', { cacheKey });
        
        // LLM decides if we should use cache or rebuild
        const systemPrompt = `You are analyzing whether to reuse a cached build or trigger a new one.`;
        const userPrompt = `Previous build found:
- Build Number: ${cachedBuild.buildNumber}
- Status: ${cachedBuild.status}
- Result: ${cachedBuild.result}
- Age: ${Math.floor((Date.now() - cachedBuild.timestamp) / 60000)} minutes old

Current request for same configuration. Should we:
A) Use cached build (if recent and successful)
B) Trigger new build (if old or failed)

Respond with JSON: { "useCache": boolean, "reason": string }`;

        const response = await callLLM([
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ], { temperature: 0.2 });

        logger.debug('Cache decision LLM response:', { content: response.content.substring(0, 200) });
        const cacheDecision = this.extractJSON(response.content);

        if (cacheDecision.useCache) {
          return {
            analysis: {
              ...analysis,
              shouldBuild: false,
              cacheHit: true,
              reason: `Using cached build: ${cacheDecision.reason}`,
            },
            messages: [new AIMessage(`Cache hit: ${cacheDecision.reason}`)],
          };
        }
      }

      return {
        analysis: {
          ...analysis,
          cacheHit: false,
        },
        messages: [new AIMessage('No valid cache found, proceeding with build')],
      };
    } catch (error: any) {
      logger.error('Cache check failed', error);
      // Continue with build even if cache check fails
      return {
        messages: [new AIMessage(`Cache check failed, proceeding with build`)],
      };
    }
  }

  /**
   * Node: Create build task
   */
  private async createBuildTask(state: BuildAgentState): Promise<Partial<BuildAgentState>> {
    try {
      logger.info('Creating build task');

      const { buildRequest, analysis } = state;
      if (!buildRequest || !analysis) {
        return { error: "Missing build request or analysis" };
      }

      const taskId = uuidv4();
      
      const buildTask: BuildTask = {
        taskId,
        serviceName: buildRequest.serviceName,
        commitHash: buildRequest.commitHash,
        environment: buildRequest.environment as any,
        parameters: buildRequest.parameters,
        priority: analysis.priority,
        timestamp: Date.now(),
        requestedBy: buildRequest.requestedBy,
        source: 'callisto-api-agent',
        metadata: {
          estimatedDuration: analysis.estimatedDuration,
          analysisReason: analysis.reason,
        },
      };

      // Store agent decision in Redis
      await redisService.storeAgentDecision(taskId, {
        analysis,
        buildRequest,
        timestamp: Date.now(),
      });

      logger.info(`Build task created: ${taskId}`);

      return {
        taskId,
        buildTask,
        messages: [new AIMessage(`Build task created: ${taskId}`)],
      };
    } catch (error: any) {
      logger.error('Failed to create build task', error);
      return {
        error: `Task creation failed: ${error.message}`,
        messages: [new AIMessage(`Error creating task: ${error.message}`)],
      };
    }
  }

  /**
   * Node: Publish task to Kafka
   */
  private async publishTask(state: BuildAgentState): Promise<Partial<BuildAgentState>> {
    try {
      logger.info('Publishing build task to Kafka');

      const { buildTask } = state;
      if (!buildTask) {
        return { error: "No build task to publish" };
      }

      // Check if Kafka is ready
      try {
        await kafkaService.publishBuildTask(buildTask);
        logger.info(`Build task published to Kafka: ${buildTask.taskId}`);
      } catch (kafkaError: any) {
        // If Kafka is not ready, queue the task for later
        logger.warn(`Kafka not ready, queuing task for later: ${kafkaError.message}`);
        
        // Store the task in Redis for later processing
        await redisService.set(
          `queued:task:${buildTask.taskId}`,
          JSON.stringify(buildTask),
          3600 // 1 hour TTL
        );
        
        logger.info(`Build task queued in Redis: ${buildTask.taskId}`);
        
        return {
          completed: true,
          messages: [
            new AIMessage(`Build task ${buildTask.taskId} queued (Kafka connecting)`),
          ],
        };
      }

      return {
        completed: true,
        messages: [
          new AIMessage(`Build task ${buildTask.taskId} published successfully`),
        ],
      };
    } catch (error: any) {
      logger.error('Failed to publish task', error);
      return {
        error: `Publishing failed: ${error.message}`,
        messages: [new AIMessage(`Error publishing task: ${error.message}`)],
      };
    }
  }

  /**
   * Node: Handle errors
   */
  private async handleError(state: BuildAgentState): Promise<Partial<BuildAgentState>> {
    logger.error('Build agent encountered error', { error: state.error });
    
    return {
      completed: true,
      messages: [new AIMessage(`Agent completed with error: ${state.error}`)],
    };
  }

  /**
   * Execute the agent workflow (sequential state machine)
   */
  async execute(buildRequest: {
    serviceName: string;
    commitHash: string;
    environment: string;
    parameters?: Record<string, string>;
    requestedBy?: string;
  }): Promise<BuildAgentState> {
    try {
      logger.info('Starting build agent execution', { buildRequest });

      // Initialize state
      let state: BuildAgentState = {
        messages: [new HumanMessage(`Build request for ${buildRequest.serviceName}`)],
        buildRequest,
        completed: false,
      };

      // Step 1: Analyze request
      const analyzeResult = await this.analyzeRequest(state);
      state = { ...state, ...analyzeResult };

      // Check for errors
      if (state.error) {
        const errorResult = await this.handleError(state);
        state = { ...state, ...errorResult };
        return state;
      }

      // Step 2: Check cache
      const cacheResult = await this.checkCache(state);
      state = { ...state, ...cacheResult };

      // Check if we should skip build
      if (!state.analysis?.shouldBuild) {
        state.completed = true;
        logger.info('Build skipped (cache hit or AI decision)', { analysis: state.analysis });
        return state;
      }

      // Check for errors
      if (state.error) {
        const errorResult = await this.handleError(state);
        state = { ...state, ...errorResult };
        return state;
      }

      // Step 3: Create build task
      const createResult = await this.createBuildTask(state);
      state = { ...state, ...createResult };

      // Check for errors
      if (state.error) {
        const errorResult = await this.handleError(state);
        state = { ...state, ...errorResult };
        return state;
      }

      // Step 4: Publish task
      const publishResult = await this.publishTask(state);
      state = { ...state, ...publishResult };

      logger.info('Build agent execution complete', {
        taskId: state.taskId,
        completed: state.completed,
        error: state.error,
      });

      return state;
    } catch (error: any) {
      logger.error('Agent execution failed', error);
      
      return {
        messages: [new AIMessage(`Fatal error: ${error.message}`)],
        buildRequest,
        error: `Fatal error: ${error.message}`,
        completed: true,
      };
    }
  }
}

// Singleton instance
export const buildAgent = new BuildAgent();
