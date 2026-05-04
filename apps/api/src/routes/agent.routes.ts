import express, { type Request, type Response, type NextFunction } from 'express';
import { complete, streamLLM } from '../agents/llm/openrouter.js';
import { logger } from '../utils/logger.js';
import { graphRAGService } from '../services/graphrag.service.js';
import { chatMemoryService } from '../services/chat-memory.service.js';
import { chatPipelineStoreService } from '../services/chat-pipeline-store.service.js';
import { rehabilitateAgentService } from '../services/rehabilitate-agent.service.js';
import { serviceAgentRegistry } from '../agents/service-agents/registry.js';
import { guardRailsMiddleware } from '../middleware/guardRails.js';

const router = express.Router();

// Extend timeout for service agent execution (especially documentation-reader with multiple Tavily calls)
router.use('/service-agents/execute', (req: Request, res: Response, next: NextFunction) => {
  // Set response timeout to 120 seconds for long-running agents
  res.setTimeout(120 * 1000, () => {
    if (res.headersSent || res.writableEnded) {
      return;
    }

    res.status(408).json({
      success: false,
      error: 'Service agent execution timeout (120 seconds)',
    });
  });
  next();
});

/**
 * Helper function to normalize environment values
 */
function normalizeEnvironment(env: string | null): 'development' | 'staging' | 'production' | null {
  if (!env) return null;
  const lower = env.toLowerCase();
  // Strip common suffixes like beta, alpha, rc, etc.
  const cleaned = lower.replace(/(-|\s)?(beta|alpha|rc|release|candidate|test|testing|sandbox).*$/, '');
  
  if (cleaned.startsWith('prod') || cleaned === 'prod') return 'production';
  if (cleaned.startsWith('stag') || cleaned === 'stage' || cleaned === 'staging') return 'staging';
  if (cleaned.startsWith('dev') || cleaned === 'development') return 'development';
  
  // If nothing matched, try the original
  if (env === 'production') return 'production';
  if (env === 'staging') return 'staging';
  if (env === 'development') return 'development';
  
  return null;
}

/**
 * POST /api/agent/chat
 * Chat with the AI agent
 */
router.post('/chat', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { message, systemPrompt } = req.body;

    if (!message) {
      return res.status(400).json({
        error: 'Message is required',
      });
    }

    logger.info('Agent chat request', { message });

    try {
      const response = await complete(message, systemPrompt);
      return res.status(200).json({
        response,
        timestamp: new Date().toISOString(),
      });
    } catch (llmError: any) {
      // Fallback to mock response if LLM is unavailable (e.g., no API key)
      logger.warn('LLM unavailable, using fallback response', { error: llmError.message });
      
      const mockResponses: Record<string, string> = {
        'hello': 'Hello! I\'m CallistoAI, your AI-powered DevOps assistant. How can I help you today? I can assist with builds, tests, deployments, and more!',
        'build': 'To trigger a build, you can use: `callisto build trigger [projectId]`. I can help you with build management, status checking, and logs.',
        'deploy': 'For deployment, try: `callisto deploy start [projectId]`. I support multiple platforms including Cloud Run, GKE, and App Engine.',
        'test': 'To run tests: `callisto test run [projectId]`. I can help with test execution, coverage reports, and test history.',
        'help': 'I\'m here to help! You can ask me about: building, testing, deploying, pipeline automation, configuration, and system status. What would you like to know?',
        'status': 'Use `callisto status` to check system health and service availability.',
        'configure': 'Configure the CLI with: `callisto config set [key] [value]`. Current settings are stored in your local configuration.',
        'what is callisto': 'CallistoAI is an AI-powered CI/CD orchestration platform. It helps you automate builds, tests, and deployments with intelligent assistance.',
      };

      // Find matching response
      const lowerMessage = message.toLowerCase();
      let response = mockResponses['help'];
      for (const [key, value] of Object.entries(mockResponses)) {
        if (lowerMessage.includes(key)) {
          response = value;
          break;
        }
      }

      return res.status(200).json({
        response,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (error: any) {
    logger.error('Agent chat error', error);
    return next(error);
  }
});

/**
 * POST /api/agent/analyze
 * Analyze a build scenario
 */
router.post('/analyze', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { serviceName, commitHash, environment, context } = req.body;

    if (!serviceName || !commitHash || !environment) {
      return res.status(400).json({
        error: 'Missing required fields',
        required: ['serviceName', 'commitHash', 'environment'],
      });
    }

    const systemPrompt = `You are a CI/CD expert analyzing build scenarios. Provide detailed analysis and recommendations.`;
    
    const userPrompt = `Analyze this build scenario:
- Service: ${serviceName}
- Commit: ${commitHash}
- Environment: ${environment}
${context ? `- Additional context: ${context}` : ''}

Provide:
1. Risk assessment
2. Recommended build strategy
3. Potential issues to watch for
4. Optimization suggestions`;

    logger.info('Agent analysis request', { serviceName, commitHash, environment });

    const analysis = await complete(userPrompt, systemPrompt);

    return res.status(200).json({
      serviceName,
      commitHash,
      environment,
      analysis,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Agent analysis error', error);
    return next(error);
  }
});

// Parse user intent from natural language
router.post('/parse-intent', guardRailsMiddleware, async (req, res, next) => {
  try {
    const { message } = req.body;

    logger.info('🎯 /parse-intent endpoint called', { 
      message,
      hasMessage: !!message,
      messageType: typeof message,
    });

    if (!message || typeof message !== 'string') {
      logger.warn('❌ Invalid message in parse-intent request');
      return res.status(400).json({ 
        error: 'Message is required and must be a string' 
      });
    }

    const systemPrompt = `You are an AI assistant for a CI/CD platform called CallistoAI. Your job is to parse user intent from natural language and extract structured information for build requests.

Extract the following information from the user's message:
- action: The primary action (build, deploy, status, rollback, cancel, help, unknown)
- serviceName: The service/project name (e.g., "sample-service", "api", "workers", "ui")
- commitHash: Git commit hash or branch name if mentioned
- environment: Target environment (development, staging, production)
- parameters: Any additional build parameters mentioned
- confidence: Your confidence level in the parsing (0-100)

Available services in the workspace: sample-service, api, workers, ui

CRITICAL: Respond ONLY with valid JSON. Do NOT add any text before or after the JSON. ALL string values MUST be in double quotes.

Output format (copy this exactly):
{
  "action": "build",
  "serviceName": "string or null",
  "commitHash": "string or null",
  "environment": "string or null",
  "parameters": {},
  "confidence": 95,
  "reasoning": "string explanation here"
}`;

    const userPrompt = `Parse this user message and return ONLY valid JSON with all strings in quotes: "${message}"`;

    logger.info('🚀 Calling LLM for intent parsing...');

    const response = await complete(userPrompt, systemPrompt);

    logger.info('📥 LLM response received', { 
      responseLength: response.length,
      responsePreview: response.substring(0, 100),
    });

    // Try to parse the LLM response as JSON
    let parsedIntent;
    try {
      logger.info('🔍 Attempting to parse LLM response as JSON...');
      
      // Extract JSON from response (in case LLM adds extra text)
      let jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        logger.info('✅ JSON pattern found in response');
        let jsonString = jsonMatch[0];
        
        // First try parsing as-is
        try {
          parsedIntent = JSON.parse(jsonString);
          logger.info('✅ Successfully parsed intent from LLM', parsedIntent);
          
          // Normalize environment value
          if (parsedIntent.environment) {
            const normalized = normalizeEnvironment(parsedIntent.environment);
            if (normalized && normalized !== parsedIntent.environment) {
              logger.info('🔄 Normalized environment', {
                original: parsedIntent.environment,
                normalized
              });
              parsedIntent.environment = normalized;
            } else if (!normalized) {
              logger.warn('⚠️ Could not normalize environment, setting to development', {
                original: parsedIntent.environment
              });
              parsedIntent.environment = 'development';
            }
          } else {
            parsedIntent.environment = 'development';
          }
        } catch (firstParseError) {
          // Fix common JSON formatting issues from LLMs
          // Fix unquoted reasoning value: "reasoning": The user -> "reasoning": "The user"
          jsonString = jsonString.replace(/"reasoning":\s*([^"}{][^,}]*[^"}])/g, '"reasoning": "$1"');
          parsedIntent = JSON.parse(jsonString);
          logger.info('✅ Successfully parsed intent after JSON repair', parsedIntent);
          
          // Normalize environment value
          if (parsedIntent.environment) {
            const normalized = normalizeEnvironment(parsedIntent.environment);
            if (normalized && normalized !== parsedIntent.environment) {
              logger.info('🔄 Normalized environment', {
                original: parsedIntent.environment,
                normalized
              });
              parsedIntent.environment = normalized;
            } else if (!normalized) {
              logger.warn('⚠️ Could not normalize environment, setting to development', {
                original: parsedIntent.environment
              });
              parsedIntent.environment = 'development';
            }
          } else {
            parsedIntent.environment = 'development';
          }
        }
      } else {
        logger.warn('⚠️ No JSON found in LLM response, using fallback');
        throw new Error('No JSON found in response');
      }
    } catch (parseError: any) {
      logger.error('❌ Failed to parse LLM response as JSON', { 
        response, 
        error: parseError.message,
      });
      logger.info('🔄 Using fallback intent parsing...');
      // Fallback to simple regex-based parsing
      parsedIntent = fallbackIntentParsing(message);
      logger.info('✅ Fallback parsing result', parsedIntent);
    }

    logger.info('📤 Sending parsed intent response', {
      action: parsedIntent.action,
      serviceName: parsedIntent.serviceName,
      confidence: parsedIntent.confidence,
    });

    return res.status(200).json({
      ...parsedIntent,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('❌ Intent parsing error', {
      error: error.message,
      stack: error.stack,
    });
    return next(error);
  }
});

// Fallback intent parsing using simple heuristics
function fallbackIntentParsing(message: string): any {
  const lowerMessage = message.toLowerCase();
  
  let action = 'unknown';
  if (lowerMessage.includes('build') || lowerMessage.includes('compile')) {
    action = 'build';
  } else if (lowerMessage.includes('deploy')) {
    action = 'deploy';
  } else if (lowerMessage.includes('status') || lowerMessage.includes('check')) {
    action = 'status';
  } else if (lowerMessage.includes('rollback') || lowerMessage.includes('revert')) {
    action = 'rollback';
  } else if (lowerMessage.includes('cancel') || lowerMessage.includes('stop')) {
    action = 'cancel';
  } else if (lowerMessage.includes('help')) {
    action = 'help';
  }

  // Extract service name
  const services = ['sample-service', 'api', 'workers', 'ui'];
  const serviceName = services.find(s => lowerMessage.includes(s)) || null;

  // Extract environment
  let environment = null;
  if (lowerMessage.includes('production') || lowerMessage.includes('prod')) {
    environment = 'production';
  } else if (lowerMessage.includes('staging') || lowerMessage.includes('stage')) {
    environment = 'staging';
  } else if (lowerMessage.includes('development') || lowerMessage.includes('dev')) {
    environment = 'development';
  }

  // Extract commit hash (simple pattern matching)
  const commitMatch = message.match(/\b([a-f0-9]{7,40})\b/i);
  const commitHash = commitMatch ? commitMatch[1] : null;

  return {
    action,
    serviceName,
    commitHash,
    environment,
    parameters: {},
    confidence: 60,
    reasoning: 'Parsed using fallback heuristics',
  };
}

// Get pipeline graph for a service
router.get('/graph/:serviceName', async (req, res, next) => {
  try {
    const { serviceName } = req.params;
    const limit = parseInt(req.query.limit as string) || 20;

    logger.info('Fetching pipeline graph', { serviceName, limit });

    const graph = await graphRAGService.getServicePipelineGraph(serviceName, limit);

    return res.status(200).json({
      serviceName,
      graph,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Failed to fetch pipeline graph', error);
    return next(error);
  }
});

// Query the graph using natural language
router.post('/query-graph', async (req, res, next) => {
  try {
    const { query } = req.body;

    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        error: 'Query is required and must be a string',
      });
    }

    logger.info('Querying graph', { query });

    const result = await graphRAGService.queryGraph(query);

    return res.status(200).json({
      query,
      result,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Failed to query graph', error);
    return next(error);
  }
});

router.post('/chat-stream', guardRailsMiddleware, async (req: Request, res: Response) => {
  const { message, sessionId, systemPrompt, projectContext } = req.body;

  if (!message) {
    res.status(400).json({ error: 'message is required' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  try {
    let contextMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];

    if (sessionId) {
      const history = await chatMemoryService.buildContextMessages(sessionId);
      contextMessages = history as Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
      await chatMemoryService.appendMessage(sessionId, {
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
      });
    }

    const errorPatterns = await rehabilitateAgentService.getErrorPatterns().catch(() => []);
    let sysContent = systemPrompt || 'You are CallistoAI, an intelligent DevOps assistant that helps users build, test, and deploy software projects using the CI/CD platform.';
    if (projectContext && typeof projectContext === 'string') {
      sysContent += `\n\nActive project context:\n${projectContext}`;
    }
    if (sessionId && typeof sessionId === 'string') {
      const pipelineContextPrompt = await chatPipelineStoreService.buildLLMBrainPrompt(sessionId, {
        limit: 12,
        statuses: ['failed', 'running', 'completed'],
        eventTypes: ['pipeline_step', 'pipeline_outcome', 'context_update'],
        sources: ['sqlite', 'neo4j'],
      });
      if (pipelineContextPrompt) {
        sysContent += `\n\n${pipelineContextPrompt}`;
      }
    }
    if (errorPatterns.length > 0) {
      const patternSummary = errorPatterns.slice(0, 3).map(e => `- ${e.workflowPattern}: ${e.suggestedFix || e.errorMessage}`).join('\n');
      sysContent += `\n\nKnown issues to proactively address:\n${patternSummary}`;
    }

    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: sysContent },
      ...contextMessages,
      { role: 'user', content: message },
    ];

    let fullResponse = '';
    const AGENT_PATTERN = /\[AGENT:\s*([\w-]+)\]/gi;
    const seenAgents = new Set<string>();

    const stream = streamLLM(messages, { temperature: 0.7 });

    for await (const chunk of stream) {
      fullResponse += chunk;
      res.write(`data: ${JSON.stringify({ chunk })}\n\n`);

      let match: RegExpExecArray | null;
      AGENT_PATTERN.lastIndex = 0;
      while ((match = AGENT_PATTERN.exec(fullResponse)) !== null) {
        const agentName = match[1]?.trim();
        if (!agentName || seenAgents.has(agentName)) {
          continue;
        }

        seenAgents.add(agentName);
        res.write(`data: ${JSON.stringify({
          agent_step: agentName,
          step_name: agentName,
          status: 'running',
          step_message: `${agentName} activated`,
        })}\n\n`);
      }
    }

    for (const agentName of seenAgents) {
      res.write(`data: ${JSON.stringify({
        agent_step: agentName,
        step_name: agentName,
        status: 'done',
        step_message: `${agentName} completed`,
      })}\n\n`);
    }

    if (sessionId) {
      await chatMemoryService.appendMessage(sessionId, {
        role: 'assistant',
        content: fullResponse,
        timestamp: new Date().toISOString(),
      });
    }

    res.write(`data: ${JSON.stringify({ done: true, fullContent: fullResponse })}\n\n`);
    res.end();
  } catch (error: any) {
    logger.error('Agent streaming error', { error: error.message });
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

router.get('/service-agents', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const agents = serviceAgentRegistry.listAgents();
    return res.status(200).json({
      success: true,
      count: agents.length,
      agents,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/service-agents/execute', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { agentId, input } = req.body || {};

    if (!agentId || typeof agentId !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'agentId is required and must be a string',
      });
    }

    const knownAgent = serviceAgentRegistry.listAgents().find((agent) => agent.id === agentId);
    if (!knownAgent) {
      return res.status(404).json({
        success: false,
        error: `Unknown service agent: ${agentId}`,
      });
    }

    const result = await serviceAgentRegistry.execute({
      agentId: knownAgent.id,
      input: input && typeof input === 'object' ? input : {},
    });

    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    return next(error);
  }
});

export default router;
