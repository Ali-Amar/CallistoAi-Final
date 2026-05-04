/**
 * Build Agent - LangGraph Orchestrator for Build Operations
 * 
 * Architecture:
 * - Uses StateGraph for intelligent build decision-making
 * - Integrates with GraphRAG for historical context and learning
 * - Communicates with BuildWorker via Kafka
 * - Stores decisions and outcomes for continuous improvement
 * 
 * Workflow:
 * 1. fetch_context: Retrieve service history from GraphRAG
 * 2. analyze: LLM analyzes build necessity based on context
 * 3. decide: LLM makes final decision (trigger/skip)
 * 4. execute: Publish build task to Kafka
 * 5. report: Generate comprehensive report and store in GraphRAG
 */

import { END, START } from "@langchain/langgraph";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { BaseOrchestrator, BaseOrchestratorState, type OrchestratorState } from "./base-orchestrator.js";
import { kafkaService } from "../../services/kafka.service.js";
import { graphRAGService } from "../../services/graphrag.service.js";
import { logger } from "../../utils/logger.js";
import { v4 as uuidv4 } from "uuid";

/**
 * Build-specific state extension
 */
export const BuildAgentState = BaseOrchestratorState;

/**
 * Build Agent Orchestrator with LangGraph
 */
export class BuildAgentLangGraph extends BaseOrchestrator {
  constructor() {
    super();
    logger.info('🏗️ Initializing Build Agent with LangGraph');
  }

  /**
   * Build the StateGraph workflow
   */
  protected buildGraph(): void {
    logger.info('🔧 Building Build Agent workflow graph');

    // Define workflow nodes
    (this.graph as any).addNode("fetch_context", this.fetchContext.bind(this));
    (this.graph as any).addNode("analyze", this.analyzeBuildRequest.bind(this));
    (this.graph as any).addNode("decide", this.makeDecision.bind(this));
    (this.graph as any).addNode("execute", this.executeBuild.bind(this));
    (this.graph as any).addNode("report", this.reportResults.bind(this));

    // Define edges (workflow transitions)
    (this.graph as any).addEdge(START, "fetch_context");
    (this.graph as any).addEdge("fetch_context", "analyze");
    (this.graph as any).addEdge("analyze", "decide");
    
    // Conditional edge based on decision
    (this.graph as any).addConditionalEdges(
      "decide",
      this.routeDecision.bind(this),
      {
        execute: "execute",
        skip: "report",
        error: "report",
      }
    );
    
    (this.graph as any).addEdge("execute", "report");
    (this.graph as any).addEdge("report", END);

    logger.info('✅ Build Agent graph constructed with 5 nodes');
  }

  /**
   * Node 1: Fetch context from GraphRAG
   */
  private async fetchContext(state: OrchestratorState): Promise<Partial<OrchestratorState>> {
    logger.info('📥 [Node: fetch_context] Fetching GraphRAG context', {
      serviceName: state.serviceName,
      taskId: state.taskId,
    });

    try {
      const graphContext = await this.fetchGraphContext(state.serviceName!);
      
      // Identify missing nodes using LLM
      const missingNodes = await this.identifyMissingNodes(
        state.serviceName!,
        graphContext,
        {
          commitHash: state.commitHash,
          environment: state.environment,
          requestType: 'build',
        }
      );

      if (missingNodes.length > 0) {
        logger.warn('⚠️ Missing nodes identified in GraphRAG', {
          serviceName: state.serviceName,
          count: missingNodes.length,
          nodes: missingNodes,
        });
      }

      logger.info('✅ [Node: fetch_context] Context fetched successfully', {
        serviceExists: graphContext.serviceExists,
        recentBuilds: graphContext.recentBuilds?.length || 0,
        missingNodes: missingNodes.length,
      });

      return {
        graphContext,
        metadata: {
          ...state.metadata,
          missingNodes,
          graphFetchedAt: new Date().toISOString(),
        },
      };
    } catch (error: any) {
      logger.error('❌ [Node: fetch_context] Error fetching context', {
        error: error.message,
      });
      
      return {
        graphContext: {
          serviceExists: false,
          serviceData: {},
          recentBuilds: [],
          dependencies: [],
          buildHistory: { total: 0, successful: 0, failed: 0 },   
        },
        metadata: {
          ...state.metadata,
          contextFetchError: error.message,
        },
      };
    }
  }

  /**
   * Node 2: Analyze build request using LLM
   */
  private async analyzeBuildRequest(state: OrchestratorState): Promise<Partial<OrchestratorState>> {
    logger.info('🔍 [Node: analyze] Analyzing build request with LLM', {
      serviceName: state.serviceName,
      taskId: state.taskId,
    });

    const prompt = `You are the CallistoAI Build Agent analyzing a build request for continuous integration.

SERVICE INFORMATION:
- Name: ${state.serviceName}
- Environment: ${state.environment}
- Commit Hash: ${state.commitHash || 'latest'}
- Task ID: ${state.taskId}

GRAPHRAG CONTEXT:
- Service Exists in Graph: ${state.graphContext?.serviceExists ? 'YES' : 'NO'}
- Total Historical Builds: ${state.graphContext?.buildHistory?.total || 0}
- Successful Builds: ${state.graphContext?.buildHistory?.successful || 0}
- Failed Builds: ${state.graphContext?.buildHistory?.failed || 0}
- Success Rate: ${state.graphContext?.buildHistory?.total > 0 
    ? ((state.graphContext?.buildHistory?.successful / state.graphContext?.buildHistory?.total) * 100).toFixed(1) 
    : 'N/A'}%
- Recent Builds Count: ${state.graphContext?.recentBuilds?.length || 0}
- Dependencies: ${state.graphContext?.dependencies?.length || 0}

MISSING INFORMATION (Gaps in Knowledge Graph):
${state.metadata?.missingNodes?.length > 0 
  ? state.metadata.missingNodes.join('\n- ')
  : 'No significant gaps identified'}

RECENT CONVERSATION HISTORY:
${state.messages?.slice(-3).map(m => `${m._getType()}: ${m.content.toString().substring(0, 200)}`).join('\n') || 'No previous conversation'}

ANALYSIS TASK:
Analyze whether this build should be triggered based on:
1. Service history and reliability
2. Recent build patterns (failures, successes)
3. Missing information in the knowledge graph
4. Risk assessment for this build
5. Potential impact and priority

Provide a detailed analysis in JSON format:
{
  "serviceKnown": boolean,
  "recentActivity": "brief description of recent build activity",
  "buildPattern": "description of success/failure patterns",
  "riskLevel": "low" | "medium" | "high",
  "riskFactors": ["factor1", "factor2"],
  "knowledgeGaps": ["what information is missing from graph"],
  "recommendations": ["recommendation1", "recommendation2"],
  "estimatedDuration": "estimated build duration in minutes",
  "priority": "low" | "normal" | "high"
}

Respond ONLY with the JSON object, no additional text.`;

    try {
      const response = await this.llm.invoke([new HumanMessage(prompt)]);
      const content = response.content.toString();
      const analysis = this.parseLLMResponse(content);

      logger.info('✅ [Node: analyze] Build analysis completed', {
        serviceName: state.serviceName,
        riskLevel: analysis.riskLevel,
        priority: analysis.priority,
        serviceKnown: analysis.serviceKnown,
      });

      return {
        messages: [...(state.messages || []), new HumanMessage(prompt), response],
        metadata: {
          ...state.metadata,
          analysis,
          analyzedAt: new Date().toISOString(),
        },
      };
    } catch (error: any) {
      logger.error('❌ [Node: analyze] Error during LLM analysis', {
        error: error.message,
      });

      return {
        metadata: {
          ...state.metadata,
          analysisError: error.message,
          analysis: {
            serviceKnown: false,
            riskLevel: 'high',
            recommendations: ['Manual review required due to analysis failure'],
          },
        },
      };
    }
  }

  /**
   * Node 3: Make build decision using LLM
   */
  private async makeDecision(state: OrchestratorState): Promise<Partial<OrchestratorState>> {
    logger.info('🤔 [Node: decide] Making build decision with LLM', {
      serviceName: state.serviceName,
      taskId: state.taskId,
    });

    const analysis = state.metadata?.analysis || {};

    const prompt = `Based on the comprehensive analysis, make a FINAL DECISION on whether to trigger the build.

PREVIOUS ANALYSIS:
${JSON.stringify(analysis, null, 2)}

DECISION CRITERIA:
1. If service is new (serviceKnown: false) → TRIGGER (to establish baseline)
2. If risk is LOW and recent builds are successful → TRIGGER
3. If risk is HIGH due to recent failures → Still TRIGGER but flag for monitoring
4. If significant knowledge gaps exist → TRIGGER to gather data
5. Only SKIP if there's a critical blocker (service down, invalid config, etc.)

CONTEXT SUMMARY:
- Service: ${state.serviceName}
- Environment: ${state.environment}
- Risk Level: ${analysis.riskLevel || 'unknown'}
- Recent Success Rate: ${state.graphContext?.buildHistory?.total > 0 
    ? ((state.graphContext?.buildHistory?.successful / state.graphContext?.buildHistory?.total) * 100).toFixed(1) + '%'
    : 'No history'}

Make your decision and provide clear reasoning.

Respond in JSON format:
{
  "decision": "trigger" | "skip",
  "reasoning": "clear explanation of why this decision was made",
  "confidence": 85,
  "monitoringRequired": boolean,
  "expectedOutcome": "what you expect to happen",
  "fallbackPlan": "what to do if build fails"
}

Respond ONLY with the JSON object, no additional text.`;

    try {
      const response = await this.llm.invoke([new HumanMessage(prompt)]);
      const content = response.content.toString();
      const decision = this.parseLLMResponse(content);

      logger.info('✅ [Node: decide] Decision made', {
        serviceName: state.serviceName,
        decision: decision.decision,
        confidence: decision.confidence,
        monitoringRequired: decision.monitoringRequired,
      });

      // Store decision in GraphRAG for future learning
      await this.storeDecisionInGraph(
        state.taskId!,
        state.serviceName!,
        decision.decision,
        decision.reasoning,
        decision.confidence,
        {
          environment: state.environment,
          commitHash: state.commitHash,
          analysis: state.metadata?.analysis,
          expectedOutcome: decision.expectedOutcome,
          monitoringRequired: decision.monitoringRequired,
        }
      );

      return {
        decision: decision.decision,
        reasoning: decision.reasoning,
        confidence: decision.confidence,
        messages: [...(state.messages || []), new HumanMessage(prompt), response],
        metadata: {
          ...state.metadata,
          decisionDetails: decision,
          decisionMadeAt: new Date().toISOString(),
        },
      };
    } catch (error: any) {
      logger.error('❌ [Node: decide] Error making decision', {
        error: error.message,
      });

      // Default to trigger on error (fail-safe)
      return {
        decision: 'trigger',
        reasoning: 'Decision failed, defaulting to trigger for safety',
        confidence: 30,
        metadata: {
          ...state.metadata,
          decisionError: error.message,
        },
      };
    }
  }

  /**
   * Route decision (conditional edge function)
   */
  private routeDecision(state: OrchestratorState): string {
    const decision = state.decision?.toLowerCase();
    
    logger.info('🔀 [Router] Routing based on decision', {
      decision,
      serviceName: state.serviceName,
    });
    
    if (decision === 'trigger') {
      return 'execute';
    } else if (decision === 'skip') {
      return 'skip';
    } else {
      // Unknown decision, route to error
      return 'error';
    }
  }

  /**
   * Node 4: Execute build by publishing to Kafka
   */
  private async executeBuild(state: OrchestratorState): Promise<Partial<OrchestratorState>> {
    logger.info('🚀 [Node: execute] Executing build', {
      serviceName: state.serviceName,
      taskId: state.taskId,
      environment: state.environment,
    });

    try {
      // Prepare build task payload
      const buildTask: any = {
        taskId: state.taskId!,
        serviceName: state.serviceName!,
        commitHash: state.commitHash || 'HEAD',
        environment: state.environment || 'development',
        parameters: state.metadata?.parameters || {},
        requestedBy: state.metadata?.requestedBy || 'build-agent',
        timestamp: Date.now(),
        source: 'build-agent-langgraph',
        metadata: {
          reasoning: state.reasoning,
          confidence: state.confidence,
          analysis: state.metadata?.analysis,
        },
      };

      // Publish to Kafka build_task topic
      await kafkaService.publishBuildTask(buildTask);

      logger.info('✅ [Node: execute] Build task published to Kafka', {
        taskId: state.taskId,
        serviceName: state.serviceName,
        topic: 'build_task',
      });

      // Record build trigger in GraphRAG
      await graphRAGService.recordBuildEvent(
        state.taskId!,
        state.serviceName!,
        state.commitHash || 'HEAD',
        state.environment || 'development',
        'triggered',
        undefined,
        undefined,
        undefined
      );

      return {
        metadata: {
          ...state.metadata,
          buildTriggered: true,
          buildTriggeredAt: new Date().toISOString(),
          buildTask,
        },
      };
    } catch (error: any) {
      logger.error('❌ [Node: execute] Failed to execute build', {
        taskId: state.taskId,
        error: error.message,
        stack: error.stack,
      });

      return {
        metadata: {
          ...state.metadata,
          buildTriggered: false,
          buildError: error.message,
        },
      };
    }
  }

  /**
   * Node 5: Report results and finalize
   */
  private async reportResults(state: OrchestratorState): Promise<Partial<OrchestratorState>> {
    logger.info('📊 [Node: report] Generating final report', {
      serviceName: state.serviceName,
      decision: state.decision,
      buildTriggered: state.metadata?.buildTriggered,
    });

    const report = {
      taskId: state.taskId,
      serviceName: state.serviceName,
      environment: state.environment,
      commitHash: state.commitHash,
      
      // Decision details
      decision: state.decision,
      reasoning: state.reasoning,
      confidence: state.confidence,
      
      // Execution details
      buildTriggered: state.metadata?.buildTriggered || false,
      buildError: state.metadata?.buildError,
      
      // Analysis details
      analysis: state.metadata?.analysis,
      decisionDetails: state.metadata?.decisionDetails,
      
      // Knowledge graph insights
      missingNodes: state.metadata?.missingNodes || [],
      graphContext: {
        serviceExists: state.graphContext?.serviceExists,
        totalBuilds: state.graphContext?.buildHistory?.total,
        successRate: state.graphContext?.buildHistory?.total > 0
          ? ((state.graphContext?.buildHistory?.successful / state.graphContext?.buildHistory?.total) * 100).toFixed(1) + '%'
          : 'N/A',
      },
      
      // Timestamps
      timestamps: {
        graphFetched: state.metadata?.graphFetchedAt,
        analyzed: state.metadata?.analyzedAt,
        decisionMade: state.metadata?.decisionMadeAt,
        buildTriggered: state.metadata?.buildTriggeredAt,
        reportGenerated: new Date().toISOString(),
      },
    };

    logger.info('✅ [Node: report] Build agent workflow completed', {
      taskId: report.taskId,
      decision: report.decision,
      buildTriggered: report.buildTriggered,
      missingNodesCount: report.missingNodes.length,
    });

    return {
      metadata: {
        ...state.metadata,
        finalReport: report,
        workflowCompleted: true,
      },
    };
  }

  /**
   * Parse LLM JSON response (handles markdown code blocks)
   */
  private parseLLMResponse(content: string): any {
    try {
      // Remove markdown code blocks if present
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || content.match(/```\s*([\s\S]*?)\s*```/);
      const jsonStr = jsonMatch?.[1] ?? content;
      
      // Clean up and parse
      const cleaned = jsonStr.trim();
      return JSON.parse(cleaned);
    } catch (error) {
      logger.warn('⚠️ Failed to parse LLM response as JSON, attempting fallback', {
        contentPreview: content.substring(0, 200),
      });
      
      // Fallback: try to find JSON object in the content
      try {
        const objMatch = content.match(/\{[\s\S]*\}/);
        if (objMatch) {
          return JSON.parse(objMatch[0]);
        }
      } catch (e) {
        // Final fallback
        logger.error('❌ Complete JSON parse failure', { content });
      }
      
      return {};
    }
  }

  /**
   * High-level API: Trigger a build with agent orchestration
   */
  async triggerBuild(
    serviceName: string,
    environment: string,
    commitHash?: string,
    parameters?: Record<string, any>,
    requestedBy?: string
  ): Promise<{
    taskId: string;
    decision: string;
    reasoning: string;
    confidence: number;
    buildTriggered: boolean;
    missingNodes: string[];
    report: any;
  }> {
    const taskId = uuidv4();

    logger.info('🎯 Build Agent: triggerBuild API called', {
      serviceName,
      environment,
      commitHash,
      taskId,
      requestedBy,
    });

    const initialState: Partial<OrchestratorState> = {
      taskId,
      serviceName,
      environment,
      commitHash,
      messages: [],
      metadata: { 
        parameters,
        requestedBy: requestedBy || 'api',
      },
    };

    try {
      const result = await this.run(initialState, {
        configurable: { thread_id: taskId },
      });

      const response = {
        taskId,
        decision: result.decision || 'unknown',
        reasoning: result.reasoning || 'No reasoning provided',
        confidence: result.confidence || 0,
        buildTriggered: result.metadata?.buildTriggered || false,
        missingNodes: result.metadata?.missingNodes || [],
        report: result.metadata?.finalReport || {},
      };

      logger.info('✅ Build Agent: triggerBuild completed', response);

      return response;
    } catch (error: any) {
      logger.error('❌ Build Agent: triggerBuild failed', {
        taskId,
        serviceName,
        error: error.message,
        stack: error.stack,
      });

      throw error;
    }
  }
}

// Export singleton instance
export const buildAgentLangGraph = new BuildAgentLangGraph();
