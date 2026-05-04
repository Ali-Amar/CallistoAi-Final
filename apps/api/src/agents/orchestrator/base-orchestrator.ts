/**
 * Base Orchestrator for CallistoAI Agent System
 * 
 * Uses LangGraph StateGraph for workflow orchestration
 * Integrates with GraphRAG for knowledge retrieval and storage
 * Provides LLM-powered decision making with memory
 */

import { StateGraph, END, START, Annotation } from "@langchain/langgraph";
import { BaseMessage, HumanMessage, AIMessage } from "@langchain/core/messages";
import { MemorySaver } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { graphRAGService } from "../../services/graphrag.service.js";
import { logger } from "../../utils/logger.js";
import { config } from "../../config/config.js";

/**
 * Base State for all orchestrators
 */
export const BaseOrchestratorState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  serviceName: Annotation<string>(),
  environment: Annotation<string>(),
  commitHash: Annotation<string | undefined>(),
  taskId: Annotation<string>(),
  decision: Annotation<string | undefined>(),
  reasoning: Annotation<string | undefined>(),
  confidence: Annotation<number | undefined>(),
  graphContext: Annotation<Record<string, any> | undefined>(),
  metadata: Annotation<Record<string, any>>({
    reducer: (x, y) => ({ ...x, ...y }),
    default: () => ({}),
  }),
});

export type OrchestratorState = typeof BaseOrchestratorState.State;

/**
 * Base Orchestrator Class
 * Extended by BuildAgent and TestAgent
 */
export abstract class BaseOrchestrator {
  protected llm: ChatOpenAI;
  protected memory: MemorySaver;
  protected graph: StateGraph<typeof BaseOrchestratorState>;
  protected workflow: any; // Compiled workflow

  constructor() {
    // Initialize LLM with OpenRouter
    this.llm = new ChatOpenAI({
      model: config.openRouter.model,
      apiKey: config.openRouter.apiKey,
      configuration: {
        baseURL: "https://openrouter.ai/api/v1",
        defaultHeaders: {
          "HTTP-Referer": config.openRouter.siteUrl,
          "X-Title": config.openRouter.siteName,
        },
      },
      temperature: 0.7,
      maxTokens: 2000,
    });

    // Initialize memory for conversation persistence
    this.memory = new MemorySaver();

    // Initialize StateGraph
    this.graph = new StateGraph(BaseOrchestratorState);

    logger.info('🎯 Base Orchestrator initialized', {
      model: config.openRouter.model,
    });
  }

  /**
   * Fetch context from GraphRAG
   */
  protected async fetchGraphContext(
    serviceName: string,
    additionalFilters?: Record<string, any>
  ): Promise<Record<string, any>> {
    try {
      logger.info('🔍 Fetching graph context', { serviceName, additionalFilters });

      // Get service node and related data
      const serviceNode = await graphRAGService.getServiceNode(serviceName);
      const recentBuilds = await graphRAGService.getRecentBuilds(serviceName, 5);
      const dependencies = await graphRAGService.getServiceDependencies(serviceName);

      const context = {
        serviceExists: !!serviceNode,
        serviceData: serviceNode || {},
        recentBuilds: recentBuilds || [],
        dependencies: dependencies || [],
        buildHistory: {
          total: recentBuilds?.length || 0,
          successful: recentBuilds?.filter((b: any) => b.properties.status === 'completed').length || 0,
          failed: recentBuilds?.filter((b: any) => b.properties.status === 'failed').length || 0,
        },
      };

      logger.info('✅ Graph context fetched', {
        serviceName,
        hasService: context.serviceExists,
        buildsFound: context.recentBuilds.length,
      });

      return context;
    } catch (error: any) {
      logger.error('❌ Error fetching graph context', {
        serviceName,
        error: error.message,
      });
      return {
        serviceExists: false,
        serviceData: {},
        recentBuilds: [],
        dependencies: [],
        buildHistory: { total: 0, successful: 0, failed: 0 },
      };
    }
  }

  /**
   * Identify missing nodes in GraphRAG using LLM analysis
   */
  protected async identifyMissingNodes(
    serviceName: string,
    graphContext: Record<string, any>,
    currentRequest: Record<string, any>
  ): Promise<string[]> {
    try {
      logger.info('🔍 Analyzing missing nodes with LLM', { serviceName });

      const prompt = `
You are analyzing the CallistoAI knowledge graph for service: ${serviceName}

Current Graph Context:
${JSON.stringify(graphContext, null, 2)}

Current Request:
${JSON.stringify(currentRequest, null, 2)}

Based on the graph context and the current request, identify what information is MISSING from the knowledge graph.
List the missing nodes that should be added to improve future decision-making.

Examples of missing nodes:
- Service node doesn't exist
- No build history available
- Missing dependency information
- No environment configuration
- No test results stored
- Missing error patterns
- No performance metrics

Respond with a JSON array of missing node descriptions:
["missing_node_1", "missing_node_2", ...]

If nothing is missing, respond with: []
`;

      const response = await this.llm.invoke([new HumanMessage(prompt)]);
      const content = response.content.toString();

      // Parse LLM response
      const jsonMatch = content.match(/\[(.*?)\]/s);
      if (jsonMatch) {
        const missingNodes = JSON.parse(`[${jsonMatch[1]}]`);
        logger.info('✅ Missing nodes identified', {
          serviceName,
          count: missingNodes.length,
          nodes: missingNodes,
        });
        return missingNodes;
      }

      return [];
    } catch (error: any) {
      logger.error('❌ Error identifying missing nodes', {
        serviceName,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Store decision in GraphRAG for future learning
   */
  protected async storeDecisionInGraph(
    taskId: string,
    serviceName: string,
    decision: string,
    reasoning: string,
    confidence: number,
    metadata: Record<string, any>
  ): Promise<void> {
    try {
      logger.info('💾 Storing decision in GraphRAG', { taskId, serviceName, decision });

      // Create decision node
      const decisionNode = await graphRAGService.addDecisionNode(
        taskId,
        decision,
        reasoning,
        confidence,
        metadata
      );

      // Link decision to service
      await graphRAGService.createEdge(
        decisionNode.id,
        `service:${serviceName}`,
        'triggered_by',
        { taskId, timestamp: new Date().toISOString() }
      );

      logger.info('✅ Decision stored in graph', { taskId, serviceName });
    } catch (error: any) {
      logger.error('❌ Error storing decision', {
        taskId,
        serviceName,
        error: error.message,
      });
    }
  }

  /**
   * Build the workflow graph (to be implemented by subclasses)
   */
  protected abstract buildGraph(): void;

  /**
   * Compile the workflow
   */
  protected compileWorkflow(): void {
    this.buildGraph();
    this.workflow = this.graph.compile({
      checkpointer: this.memory,
    });
    logger.info('✅ Workflow compiled successfully');
  }

  /**
   * Run the orchestrator workflow
   */
  async run(
    initialState: Partial<OrchestratorState>,
    config?: { configurable?: { thread_id: string } }
  ): Promise<OrchestratorState> {
    try {
      if (!this.workflow) {
        this.compileWorkflow();
      }

      logger.info('🚀 Starting orchestrator workflow', {
        serviceName: initialState.serviceName,
        taskId: initialState.taskId,
      });

      const threadConfig = config || {
        configurable: { thread_id: initialState.taskId || `thread-${Date.now()}` },
      };

      const result = await this.workflow.invoke(initialState, threadConfig);

      logger.info('✅ Orchestrator workflow completed', {
        serviceName: initialState.serviceName,
        taskId: initialState.taskId,
        decision: result.decision,
        confidence: result.confidence,
      });

      return result;
    } catch (error: any) {
      logger.error('❌ Orchestrator workflow failed', {
        serviceName: initialState.serviceName,
        taskId: initialState.taskId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get conversation history from memory
   */
  async getHistory(threadId: string): Promise<BaseMessage[]> {
    try {
      const checkpoint = await this.memory.get({ configurable: { thread_id: threadId } });
      
      // The checkpoint structure contains channel values
      if (checkpoint && checkpoint.channel_values) {
        const channelValues = checkpoint.channel_values as any;
        return channelValues.messages || [];
      }
      
      return [];
    } catch (error: any) {
      logger.error('Error retrieving conversation history', {
        threadId,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Clear conversation memory
   */
  async clearMemory(threadId: string): Promise<void> {
    try {
      // MemorySaver doesn't have a direct clear method
      // We can create a new empty checkpoint
      const emptyCheckpoint = {
        v: 1,
        id: `${threadId}-${Date.now()}`,
        ts: new Date().toISOString(),
        channel_values: {
          messages: [],
          metadata: {},
        },
        channel_versions: {},
        versions_seen: {},
      };
      
      await this.memory.put(
        { configurable: { thread_id: threadId } },
        emptyCheckpoint as any,
        {} as any
      );
      
      logger.info('Memory cleared', { threadId });
    } catch (error: any) {
      logger.error('Error clearing memory', { threadId, error: error.message });
    }
  }
}
