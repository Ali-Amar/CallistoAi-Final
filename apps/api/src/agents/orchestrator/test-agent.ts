import { BaseMessage, HumanMessage, AIMessage, SystemMessage } from '@langchain/core/messages';
import { callLLM, type LLMMessage } from '../llm/openrouter.js';
import { logger } from '../../utils/logger.js';
import { kafkaService, type TestTask } from '../../services/kafka.service.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Test Agent State
 */
export interface TestAgentState {
  messages: BaseMessage[];
  testRequest?: {
    serviceName: string;
    testType: 'unit' | 'integration' | 'e2e' | 'performance' | 'security';
    commitHash?: string;
    environment: string;
    testSuite?: string;
    parameters?: Record<string, string>;
    requestedBy?: string;
  };
  analysis?: {
    shouldExecute: boolean;
    reason: string;
    cacheHit?: boolean;
    estimatedDuration?: number;
    priority?: 'low' | 'normal' | 'high';
    riskLevel?: 'low' | 'medium' | 'high';
  };
  taskId?: string;
  testTask?: {
    taskId: string;
    serviceName: string;
    testType: string;
    commitHash?: string;
    environment: string;
    testSuite?: string;
    parameters?: Record<string, string>;
    timestamp: number;
  };
  error?: string;
  completed: boolean;
}

/**
 * Test Agent - Orchestrates test execution with AI decision making
 * 
 * Note: This is a simplified version that works without LangGraph due to type compatibility issues.
 * The workflow is implemented as a sequential state machine with manual state management.
 */
export class TestAgent {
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
   * Node: Analyze test request using LLM
   */
  private async analyzeTestRequest(state: TestAgentState): Promise<Partial<TestAgentState>> {
    try {
      logger.info('Analyzing test request with AI agent');

      const { testRequest } = state;
      if (!testRequest) {
        return {
          error: 'No test request provided',
          messages: [new AIMessage('Error: No test request provided')],
        };
      }

      const systemPrompt = `You are a test orchestration expert. Analyze test requests and make intelligent decisions about:
1. Whether tests should be executed
2. Priority level (low, normal, high)
3. Risk level (low, medium, high)
4. Estimated test duration
5. Any potential issues or concerns

Respond in JSON format with:
{
  "shouldExecute": true/false,
  "reason": "explanation",
  "priority": "low/normal/high",
  "riskLevel": "low/medium/high",
  "estimatedDuration": number (in seconds),
  "recommendations": ["recommendation1", "recommendation2"]
}`;

      const userPrompt = `Analyze this test request:
Service: ${testRequest.serviceName}
Test Type: ${testRequest.testType}
Environment: ${testRequest.environment}
Commit: ${testRequest.commitHash || 'HEAD'}
Test Suite: ${testRequest.testSuite || 'all'}

Should we execute these tests? Consider:
- Test importance for ${testRequest.testType} tests
- Environment stability (${testRequest.environment})
- Recent code changes
- Resource availability`;

      const messages: LLMMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ];

      const response = await callLLM(messages);
      const analysisData = this.extractJSON(response.content);

      logger.info('Test analysis complete', { analysisData });

      return {
        analysis: {
          shouldExecute: analysisData.shouldExecute ?? true,
          reason: analysisData.reason || 'Default: execute tests',
          priority: analysisData.priority || 'normal',
          riskLevel: analysisData.riskLevel || 'medium',
          estimatedDuration: analysisData.estimatedDuration || 300,
        },
        messages: [
          ...state.messages,
          new AIMessage(`Analysis: ${analysisData.reason || 'Tests should be executed'}`),
        ],
      };
    } catch (error: any) {
      logger.error('Test analysis failed', { error: error.message });
      return {
        error: `Analysis failed: ${error.message}`,
        messages: [
          ...state.messages,
          new AIMessage(`Error analyzing test request: ${error.message}`),
        ],
      };
    }
  }

  /**
   * Node: Execute tests (publish to Kafka)
   */
  private async executeTests(state: TestAgentState): Promise<Partial<TestAgentState>> {
    try {
      logger.info('Executing tests - publishing to Kafka');

      const { testRequest } = state;
      if (!testRequest) {
        return { error: 'No test request provided' };
      }

      // Generate task ID
      const taskId = uuidv4();

      // Create test task
      const testTask: TestTask = {
        taskId,
        serviceName: testRequest.serviceName,
        testType: testRequest.testType,
        commitHash: testRequest.commitHash || 'HEAD',
        environment: testRequest.environment,
        testSuite: testRequest.testSuite || 'all',
        parameters: testRequest.parameters || {},
        requestedBy: testRequest.requestedBy,
        timestamp: Date.now(),
      };

      // Publish to Kafka test_task topic
      await kafkaService.publishTestTask(testTask);
      
      logger.info('✅ Test task published to Kafka', { 
        taskId, 
        serviceName: testRequest.serviceName,
        testType: testRequest.testType 
      });

      // Store test task in state
      return {
        taskId,
        testTask,
        messages: [
          ...state.messages,
          new AIMessage(`Test task ${taskId} queued for execution. Service: ${testRequest.serviceName}, Type: ${testRequest.testType}`),
        ],
      };
    } catch (error: any) {
      logger.error('Test execution failed', { error: error.message });
      return {
        error: `Test execution failed: ${error.message}`,
        messages: [
          ...state.messages,
          new AIMessage(`Error executing tests: ${error.message}`),
        ],
      };
    }
  }

  /**
   * Execute the complete test workflow
   */
  async execute(
    serviceName: string,
    testType: 'unit' | 'integration' | 'e2e' | 'performance' | 'security',
    environment: string = 'test',
    commitHash?: string,
    testSuite?: string,
    parameters?: Record<string, string>,
    requestedBy?: string
  ): Promise<TestAgentState> {
    const initialState: TestAgentState = {
      messages: [new HumanMessage(`Run ${testType} tests for ${serviceName}`)],
      testRequest: {
        serviceName,
        testType,
        commitHash,
        environment,
        testSuite,
        parameters,
        requestedBy,
      },
      completed: false,
    };

    try {
      // Step 1: Analyze test request
      logger.info('Step 1: Analyzing test request');
      const analysisUpdate = await this.analyzeTestRequest(initialState);
      const stateAfterAnalysis = { ...initialState, ...analysisUpdate };

      // Step 2: Execute tests based on analysis
      if (stateAfterAnalysis.analysis?.shouldExecute) {
        logger.info('Step 2: Executing tests');
        const executionUpdate = await this.executeTests(stateAfterAnalysis);
        const finalState = { ...stateAfterAnalysis, ...executionUpdate, completed: true };
        
        logger.info('Test workflow completed', {
          taskId: finalState.taskId,
          shouldExecute: finalState.analysis?.shouldExecute,
        });
        
        return finalState;
      } else {
        logger.info('Tests skipped based on analysis', {
          reason: stateAfterAnalysis.analysis?.reason,
        });
        
        return {
          ...stateAfterAnalysis,
          completed: true,
          messages: [
            ...stateAfterAnalysis.messages,
            new AIMessage(`Tests skipped: ${stateAfterAnalysis.analysis?.reason}`),
          ],
        };
      }
    } catch (error: any) {
      logger.error('Test workflow failed', { error: error.message });
      return {
        ...initialState,
        error: error.message,
        completed: true,
        messages: [
          ...initialState.messages,
          new AIMessage(`Workflow error: ${error.message}`),
        ],
      };
    }
  }

  /**
   * Analyze test results using AI
   */
  async analyzeTestResults(
    serviceName: string,
    testType: string,
    passed: number,
    failed: number,
    skipped: number,
    failedTests?: Array<{ name: string; error: string }>
  ): Promise<string> {
    const systemPrompt = `You are a test results analyzer. Provide insights on test results including:
- Overall health assessment
- Critical failures analysis
- Recommendations for fixes
- Risk assessment

Be concise and actionable.`;

    const failedTestsInfo = failedTests
      ? failedTests.map(t => `- ${t.name}: ${t.error}`).join('\n')
      : 'No failed tests';

    const userPrompt = `Analyze these test results for ${serviceName} (${testType} tests):
- Passed: ${passed}
- Failed: ${failed}
- Skipped: ${skipped}

Failed Tests:
${failedTestsInfo}

Provide analysis and recommendations.`;

    try {
      const messages: LLMMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ];

      const response = await callLLM(messages);
      return response.content;
    } catch (error: any) {
      logger.error('Test result analysis failed', { error: error.message });
      return 'Analysis unavailable';
    }
  }
}

// Export singleton instance
export const testAgent = new TestAgent();
