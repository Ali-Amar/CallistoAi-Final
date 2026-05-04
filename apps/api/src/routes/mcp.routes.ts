import express, { type Request, type Response, type NextFunction } from 'express';
import { rehabilitateAgentService } from '../services/rehabilitate-agent.service.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

/**
 * MCP Tool definitions matching the mcp-server implementation
 */
interface MCPTool {
  name: string;
  category: 'jenkins' | 'neo4j' | 'kafka' | 'redis';
  description: string;
  inputSchema?: Record<string, any>;
  icon?: string;
}

interface MCPToolExecutionLog {
  id: string;
  toolName: string;
  sessionId?: string;
  status: 'success' | 'failed';
  argKeys: string[];
  durationMs: number;
  error?: string;
  createdAt: string;
}

const mcpTools: MCPTool[] = [
  // Jenkins Tools (12 tools)
  {
    name: 'trigger_build',
    category: 'jenkins',
    description: 'Trigger a Jenkins build job for a specific service and environment',
    icon: 'Zap',
  },
  {
    name: 'get_build_status',
    category: 'jenkins',
    description: 'Get the current status of a running or completed build',
    icon: 'Activity',
  },
  {
    name: 'get_build_logs',
    category: 'jenkins',
    description: 'Retrieve console output logs from a Jenkins build',
    icon: 'FileText',
  },
  {
    name: 'cancel_build',
    category: 'jenkins',
    description: 'Cancel a currently running Jenkins build',
    icon: 'AlertCircle',
  },
  {
    name: 'get_job_info',
    category: 'jenkins',
    description: 'Get detailed information about a Jenkins job',
    icon: 'Info',
  },
  {
    name: 'list_jobs',
    category: 'jenkins',
    description: 'List all available Jenkins jobs',
    icon: 'List',
  },
  {
    name: 'get_job_config',
    category: 'jenkins',
    description: 'Get the configuration of a Jenkins job',
    icon: 'Settings',
  },
  {
    name: 'update_job_config',
    category: 'jenkins',
    description: 'Update the configuration of a Jenkins job',
    icon: 'Edit',
  },
  {
    name: 'create_job',
    category: 'jenkins',
    description: 'Create a new Jenkins job',
    icon: 'Plus',
  },
  {
    name: 'delete_job',
    category: 'jenkins',
    description: 'Delete a Jenkins job',
    icon: 'Trash',
  },
  {
    name: 'get_build_artifacts',
    category: 'jenkins',
    description: 'Get artifacts from a completed Jenkins build',
    icon: 'Package',
  },
  {
    name: 'get_build_test_results',
    category: 'jenkins',
    description: 'Get test results from a Jenkins build',
    icon: 'CheckCircle',
  },

  // Neo4j Tools (10 tools)
  {
    name: 'get_build_instructions',
    category: 'neo4j',
    description: 'Retrieve step-by-step build instructions for a service from the knowledge graph',
    icon: 'BookOpen',
  },
  {
    name: 'query_dependency_graph',
    category: 'neo4j',
    description: 'Query the dependency graph for a service to understand upstream/downstream dependencies',
    icon: 'GitBranch',
  },
  {
    name: 'find_circular_dependencies',
    category: 'neo4j',
    description: 'Detect circular dependencies in the service graph',
    icon: 'AlertTriangle',
  },
  {
    name: 'analyze_failure_patterns',
    category: 'neo4j',
    description: 'Analyze historical build failures to identify patterns and common issues',
    icon: 'TrendingDown',
  },
  {
    name: 'get_service_metadata',
    category: 'neo4j',
    description: 'Get comprehensive metadata about a service from the knowledge graph',
    icon: 'Database',
  },
  {
    name: 'update_service_status',
    category: 'neo4j',
    description: 'Update the status of a service in the knowledge graph',
    icon: 'RefreshCw',
  },
  {
    name: 'find_impacted_services',
    category: 'neo4j',
    description: 'Find all services that would be impacted by changes to a given service',
    icon: 'Share2',
  },
  {
    name: 'get_deployment_history',
    category: 'neo4j',
    description: 'Get the deployment history for a service',
    icon: 'History',
  },
  {
    name: 'analyze_dependency_chains',
    category: 'neo4j',
    description: 'Analyze dependency chains to find optimization opportunities',
    icon: 'Layers',
  },
  {
    name: 'get_build_recommendations',
    category: 'neo4j',
    description: 'Get AI-powered recommendations for build strategies based on historical patterns',
    icon: 'Brain',
  },

  // Kafka Tools (6 tools)
  {
    name: 'publish_build_task',
    category: 'kafka',
    description: 'Publish a build task to the Kafka queue for worker consumption',
    icon: 'Send',
  },
  {
    name: 'publish_test_task',
    category: 'kafka',
    description: 'Publish a test task to the Kafka queue',
    icon: 'Send',
  },
  {
    name: 'get_worker_status',
    category: 'kafka',
    description: 'Get the status of Kafka workers (build/test workers)',
    icon: 'Activity',
  },
  {
    name: 'get_task_queue_depth',
    category: 'kafka',
    description: 'Get the number of pending tasks in Kafka queues',
    icon: 'BarChart',
  },
  {
    name: 'get_topic_messages',
    category: 'kafka',
    description: 'Retrieve messages from a Kafka topic for debugging',
    icon: 'MessageSquare',
  },
  {
    name: 'publish_event',
    category: 'kafka',
    description: 'Publish a custom event to Kafka',
    icon: 'Broadcast',
  },

  // Redis Tools (4 tools)
  {
    name: 'get_cache_stats',
    category: 'redis',
    description: 'Get Redis cache statistics and performance metrics',
    icon: 'BarChart3',
  },
  {
    name: 'clear_cache',
    category: 'redis',
    description: 'Clear Redis cache for a specific service or entire cache',
    icon: 'Trash2',
  },
  {
    name: 'get_cache_value',
    category: 'redis',
    description: 'Get a specific value from Redis cache',
    icon: 'Key',
  },
  {
    name: 'set_cache_value',
    category: 'redis',
    description: 'Set a value in Redis cache',
    icon: 'Save',
  },
];

const mcpExecutionLogs: MCPToolExecutionLog[] = [];
const MCP_EXECUTION_LOG_LIMIT = 500;

function pushMcpExecutionLog(entry: MCPToolExecutionLog): void {
  mcpExecutionLogs.unshift(entry);
  if (mcpExecutionLogs.length > MCP_EXECUTION_LOG_LIMIT) {
    mcpExecutionLogs.splice(MCP_EXECUTION_LOG_LIMIT);
  }
}

/**
 * GET /api/mcp/tools
 * Get all available MCP tools
 */
router.get('/tools', (req: Request, res: Response) => {
  try {
    const tools = mcpTools;
    const categories = {
      jenkins: tools.filter(t => t.category === 'jenkins').length,
      neo4j: tools.filter(t => t.category === 'neo4j').length,
      kafka: tools.filter(t => t.category === 'kafka').length,
      redis: tools.filter(t => t.category === 'redis').length,
    };

    res.json({
      tools,
      categories,
      total: tools.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Failed to fetch MCP tools', error);
    res.status(500).json({ error: 'Failed to fetch MCP tools' });
  }
});

/**
 * GET /api/mcp/logs
 * Get MCP execution logs, optionally filtered by sessionId
 */
router.get('/logs', (req: Request, res: Response) => {
  try {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined;
    const limitRaw = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 100;
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 500) : 100;

    const logs = mcpExecutionLogs
      .filter((entry) => !sessionId || entry.sessionId === sessionId)
      .slice(0, limit);

    res.json({
      logs,
      count: logs.length,
      total: sessionId
        ? mcpExecutionLogs.filter((entry) => entry.sessionId === sessionId).length
        : mcpExecutionLogs.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Failed to fetch MCP execution logs', error);
    res.status(500).json({ error: 'Failed to fetch MCP execution logs' });
  }
});

/**
 * GET /api/mcp/tools/:category
 * Get tools by category
 */
router.get('/tools/:category', (req: Request, res: Response): void => {
  try {
    const category = req.params.category || '';
    const validCategories = ['jenkins', 'neo4j', 'kafka', 'redis'];

    if (!validCategories.includes(category)) {
      res.status(400).json({
        error: 'Invalid category',
        validCategories,
      });
      return;
    }

    const tools = mcpTools.filter(t => t.category === (category as 'jenkins' | 'neo4j' | 'kafka' | 'redis'));

    res.json({
      category,
      tools,
      count: tools.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Failed to fetch MCP tools by category', error);
    res.status(500).json({ error: 'Failed to fetch MCP tools' });
  }
});

/**
 * GET /api/mcp/tools/stats/summary
 * Get MCP tools summary statistics
 */
router.get('/stats/summary', (req: Request, res: Response) => {
  try {
    const categories = {
      jenkins: mcpTools.filter(t => t.category === 'jenkins'),
      neo4j: mcpTools.filter(t => t.category === 'neo4j'),
      kafka: mcpTools.filter(t => t.category === 'kafka'),
      redis: mcpTools.filter(t => t.category === 'redis'),
    };

    res.json({
      summary: {
        totalTools: mcpTools.length,
        jenkins: categories.jenkins.length,
        neo4j: categories.neo4j.length,
        kafka: categories.kafka.length,
        redis: categories.redis.length,
        categories: Object.keys(categories).length,
      },
      categoryBreakdown: {
        jenkins: {
          count: categories.jenkins.length,
          percentage: Math.round((categories.jenkins.length / mcpTools.length) * 100),
          tools: categories.jenkins.map(t => t.name),
        },
        neo4j: {
          count: categories.neo4j.length,
          percentage: Math.round((categories.neo4j.length / mcpTools.length) * 100),
          tools: categories.neo4j.map(t => t.name),
        },
        kafka: {
          count: categories.kafka.length,
          percentage: Math.round((categories.kafka.length / mcpTools.length) * 100),
          tools: categories.kafka.map(t => t.name),
        },
        redis: {
          count: categories.redis.length,
          percentage: Math.round((categories.redis.length / mcpTools.length) * 100),
          tools: categories.redis.map(t => t.name),
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('Failed to fetch MCP tools stats', error);
    res.status(500).json({ error: 'Failed to fetch MCP tools stats' });
  }
});

/**
 * POST /mcp/tools/execute
 * Execute an MCP tool with provided parameters
 * Used by Workers service and other internal services
 */
router.post('/tools/execute', async (req: Request, res: Response): Promise<void> => {
  const startedAt = Date.now();
  const executionId = `mcp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  try {
    const { toolName, args, sessionId: rawSessionId } = req.body;
    const sessionId = typeof rawSessionId === 'string'
      ? rawSessionId
      : (typeof args?.sessionId === 'string' ? args.sessionId : undefined);

    if (!toolName || !args) {
      res.status(400).json({ error: 'Missing required parameters: toolName, args' });
      return;
    }

    // Import the MCP client dynamically to avoid circular dependencies
    const { getMCPClient } = await import('../services/mcp.service.js');
    const mcpClient = getMCPClient();

    logger.info('Executing MCP tool request', {
      toolName,
      argKeys: Object.keys(args || {}),
      sessionId,
    });
    
    // Ensure MCP client is initialized
    await mcpClient.initialize();

    // Call the appropriate method based on tool name
    let result;
    switch (toolName) {
      case 'check_build_cache':
        result = await mcpClient.checkBuildCache(args.serviceName, args.commitHash);
        break;
      case 'query_dependency_graph':
        result = await mcpClient.queryDependencies(args.service || args.serviceName);
        break;
      case 'get_build_instructions':
        // Note: This tool actually needs both service and task ID
        const task = args.task || args.taskId || '';
        result = await mcpClient.getBuildInstructions(args.service || args.serviceName, task);
        break;
      case 'store_build_result':
        await mcpClient.storeBuildResult(args.taskId, args.serviceName, args.result);
        result = { success: true };
        break;
      case 'publish_build_event':
        await mcpClient.publishBuildEvent(args.event || args);
        result = { success: true };
        break;
      case 'get_service_metadata':
        result = await mcpClient.getServiceMetadata(args.service || args.serviceName);
        break;
      case 'trigger_build':
        result = await mcpClient.triggerJenkinsBuild(
          args.service || args.serviceName,
          args.branch,
          args.environment
        );
        break;
      case 'get_build_status':
        result = await mcpClient.getJobStatus(args.jobName);
        break;
      case 'add_instruction_node':
        result = await rehabilitateAgentService.addInstructionNode(args);
        break;
      case 'record_error_pattern':
        result = await rehabilitateAgentService.recordError(args);
        break;
      case 'learn_from_success':
        result = await rehabilitateAgentService.learnFromSuccess(args);
        break;
      case 'get_error_patterns':
        result = await rehabilitateAgentService.getErrorPatterns(args.workflowPattern);
        break;
      case 'get_instructions_for_workflow':
        result = await rehabilitateAgentService.getInstructionsForWorkflow(args.workflowPattern, args.serviceName);
        break;
      case 'update_instruction':
        await rehabilitateAgentService.updateInstruction(args.instructionId, args.newInstructions, args.reason);
        result = { success: true };
        break;
      default:
        // For any other tool, pass through to callTool method via reflection if available
        logger.warn(`Tool ${toolName} not explicitly handled, will attempt generic call`);
        result = { success: false, error: `Tool ${toolName} not supported via HTTP endpoint` };
    }

    res.json({
      executionId,
      sessionId,
      toolName,
      result,
      timestamp: new Date().toISOString()
    });

    pushMcpExecutionLog({
      id: executionId,
      toolName,
      sessionId,
      status: 'success',
      argKeys: Object.keys(args || {}),
      durationMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error(`Failed to execute MCP tool: ${error.message}`, error);

    pushMcpExecutionLog({
      id: executionId,
      toolName: typeof req.body?.toolName === 'string' ? req.body.toolName : 'unknown',
      sessionId: typeof req.body?.sessionId === 'string'
        ? req.body.sessionId
        : (typeof req.body?.args?.sessionId === 'string' ? req.body.args.sessionId : undefined),
      status: 'failed',
      argKeys: Object.keys(req.body?.args || {}),
      durationMs: Date.now() - startedAt,
      error: error.message,
      createdAt: new Date().toISOString(),
    });

    res.status(500).json({
      error: 'Failed to execute MCP tool',
      message: error.message,
      executionId,
      toolName: req.body?.toolName
    });
  }
});

export default router;
