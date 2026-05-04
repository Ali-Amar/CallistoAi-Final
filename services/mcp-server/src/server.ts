import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool
} from '@modelcontextprotocol/sdk/types.js';
import { allTools, ToolName } from './tools/index.js';
import { 
  JenkinsHandler, 
  GraphHandler, 
  KafkaHandler, 
  RedisHandler,
  GitHubHandler,
  CredentialHandler,
  TestHandler,
  DeployHandler,
  WorkflowHandler,
  IntegrationHandler,
  ServiceAgentsHandler,
  ChatHandler,
  ProjectHandler
} from './handlers/index.js';
import {
  createJenkinsClient,
  createNeo4jClient,
  createKafkaClient,
  createRedisClient,
  JenkinsClient,
  Neo4jClient,
  KafkaClient,
  RedisClient
} from './clients/index.js';
import { systemPrompt } from './prompts/system-prompt.js';
import { graphSchema } from './prompts/graph-schema.js';
import { logger } from './utils/logger.js';
import dotenv from 'dotenv';
import { getAdapterUrl } from './utils/env-adapter.js';

dotenv.config();

/**
 * CallistoAI MCP Server
 * Exposes CI/CD tools to LLMs via Model Context Protocol
 */

export class CallistoMCPServer {
  private server: any;
  private jenkinsClient!: JenkinsClient;
  private neo4jClient!: Neo4jClient;
  private kafkaClient!: KafkaClient;
  private redisClient!: RedisClient;
  
  private jenkinsHandler!: JenkinsHandler;
  private graphHandler!: GraphHandler;
  private kafkaHandler!: KafkaHandler;
  private redisHandler!: RedisHandler;
  private githubHandler!: GitHubHandler;
  private credentialHandler!: CredentialHandler;
  private testHandler!: TestHandler;
  private deployHandler!: DeployHandler;
  private workflowHandler!: WorkflowHandler;
  private integrationHandler!: IntegrationHandler;
  private serviceAgentsHandler!: ServiceAgentsHandler;
  private chatHandler!: ChatHandler;
  private projectHandler!: ProjectHandler;

  constructor() {
    this.server = new Server(
      {
        name: 'callisto-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupToolHandlers();
    this.setupErrorHandling();
  }

  private setupToolHandlers(): void {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools: Tool[] = [];

      // Convert all tool definitions to MCP Tool format
      for (const [name, tool] of Object.entries(allTools)) {
        tools.push({
          name: tool.name,
          description: tool.description,
          inputSchema: {
            type: 'object',
            properties: tool.inputSchema.shape,
            required: Object.keys(tool.inputSchema.shape)
          }
        } as Tool);
      }

      logger.info(`Listed ${tools.length} tools`);
      return { tools };
    });

    // Handle tool execution
    this.server.setRequestHandler(CallToolRequestSchema, async (request: any) => {
      const toolName = request.params.name as ToolName;
      const args = request.params.arguments || {};

      logger.info(`Executing tool: ${toolName}`, { args });

      try {
        const result = await this.executeTool(toolName, args);
        
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2)
            }
          ]
        };
      } catch (error: any) {
        logger.error(`Tool execution failed for ${toolName}:`, error);
        
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error.message}`
            }
          ],
          isError: true
        };
      }
    });
  }

  private async executeTool(toolName: ToolName, args: any): Promise<any> {
    const authToken = typeof args?.authToken === 'string' ? args.authToken : undefined;

    // Route tool execution to appropriate handler
    switch (toolName) {
      // Jenkins Tools
      case 'trigger_build':
        return this.jenkinsHandler.handleTriggerBuild(args);
      case 'get_build_status':
        return this.jenkinsHandler.handleGetBuildStatus(args);
      case 'get_build_logs':
        return this.jenkinsHandler.handleGetBuildLogs(args);
      case 'cancel_build':
        return this.jenkinsHandler.handleCancelBuild(args);
      case 'list_jobs':
        return this.jenkinsHandler.handleListJobs(args);
      case 'get_job_config':
        return this.jenkinsHandler.handleGetJobConfig(args);
      case 'get_build_artifacts':
        return this.jenkinsHandler.handleGetBuildArtifacts(args);
      case 'get_build_parameters':
        return this.jenkinsHandler.handleGetBuildParameters(args);
      case 'get_queue_info':
        return this.jenkinsHandler.handleGetQueueInfo();
      case 'replay_build':
        return this.jenkinsHandler.handleReplayBuild(args);
      case 'get_build_test_results':
        return this.jenkinsHandler.handleGetBuildTestResults(args);
      case 'get_build_history':
        return this.jenkinsHandler.handleGetBuildHistory(args);

      // Neo4j GraphRAG Tools
      case 'get_build_instructions':
        return this.graphHandler.handleGetBuildInstructions(args);
      case 'query_dependency_graph':
        return this.graphHandler.handleQueryDependencyGraph(args);
      case 'find_circular_dependencies':
        return this.graphHandler.handleFindCircularDependencies(args);
      case 'analyze_failure_patterns':
        return this.graphHandler.handleAnalyzeFailurePatterns(args);
      case 'get_service_metadata':
        return this.graphHandler.handleGetServiceMetadata(args);
      case 'find_similar_failures':
        return this.graphHandler.handleFindSimilarFailures(args);
      case 'get_build_timeline':
        return this.graphHandler.handleGetBuildTimeline(args);
      case 'get_dependency_impact':
        return this.graphHandler.handleGetDependencyImpact(args);
      case 'store_build_result':
        return this.graphHandler.handleStoreBuildResult(args);
      case 'search_knowledge_graph':
        return this.graphHandler.handleSearchKnowledgeGraph(args);

      // Kafka Tools
      case 'publish_build_task':
        return this.kafkaHandler.handlePublishBuildTask(args);
      case 'publish_test_task':
        return this.kafkaHandler.handlePublishTestTask(args);
      case 'get_worker_status':
        return this.kafkaHandler.handleGetWorkerStatus(args);
      case 'get_task_queue_depth':
        return this.kafkaHandler.handleGetTaskQueueDepth(args);
      case 'get_recent_build_events':
        return this.kafkaHandler.handleGetRecentBuildEvents(args);
      case 'get_task_status':
        return this.kafkaHandler.handleGetTaskStatus(args);

      // Redis Tools
      case 'check_build_cache':
        return this.redisHandler.handleCheckBuildCache(args);
      case 'get_build_status_from_cache':
        return this.redisHandler.handleGetBuildStatusFromCache(args);
      case 'invalidate_cache':
        return this.redisHandler.handleInvalidateCache(args);
      case 'get_cache_statistics':
        return this.redisHandler.handleGetCacheStatistics(args);

      // GitHub Tools
      case 'clone_repository':
        return this.githubHandler.handleCloneRepository(args);
      case 'get_repository_info':
        return this.githubHandler.handleGetRepositoryInfo(args);
      case 'analyze_repository':
        return this.githubHandler.handleAnalyzeRepository(args);
      // case 'list_repository_branches':
      //   return this.githubHandler.handleListRepositoryBranches(args);
      // case 'list_repository_commits':
      //   return this.githubHandler.handleListRepositoryCommits(args);
      case 'get_file_content':
        return this.githubHandler.handleGetFileContent(args);
      // case 'list_pull_requests':
      //   return this.githubHandler.handleListPullRequests(args);
      case 'trigger_build_from_repo':
        return this.githubHandler.handleTriggerBuildFromRepo(args);

      // Credential Tools (Placeholders Only - Never expose values)
      case 'list_credentials':
        return this.credentialHandler.handleListCredentials(args);
      case 'get_credential_placeholder':
        return this.credentialHandler.handleGetCredentialPlaceholder(args);
      case 'check_credential_status':
        return this.credentialHandler.handleCheckCredentialStatus(args);
      case 'get_credential_types':
        return this.credentialHandler.handleGetCredentialTypes(args);
      case 'suggest_credentials_for_repo':
        return this.credentialHandler.handleSuggestCredentialsForRepo(args);

      // Test Tools
      case 'run_test_suite':
        return this.testHandler.handleRunTestSuite(args);
      case 'get_test_results':
        return this.testHandler.handleGetTestResults(args);
      case 'analyze_test_failures':
        return this.testHandler.handleAnalyzeTestFailures(args);
      case 'get_test_history':
        return this.testHandler.handleGetTestHistory(args);
      case 'get_coverage_report':
        return this.testHandler.handleGetCoverageReport(args);
      case 'compare_test_runs':
        return this.testHandler.handleCompareTestRuns(args);
      case 'get_flaky_tests':
        return this.testHandler.handleGetFlakyTests(args);
      // case 'retry_failed_tests':
      //   return this.testHandler.handleRetryFailedTests(args);

      // Deploy Tools
      case 'analyze_for_deployment':
        return this.deployHandler.handleAnalyzeForDeployment(args);
      case 'create_deployment':
        return this.deployHandler.handleCreateDeployment(args);
      case 'get_deployment_status':
        return this.deployHandler.handleGetDeploymentStatus(args);
      case 'list_deployments':
        return this.deployHandler.handleListDeployments(args);
      case 'rollback_deployment':
        return this.deployHandler.handleRollbackDeployment(args);
      case 'cancel_deployment':
        return this.deployHandler.handleCancelDeployment(args);
      case 'generate_kubernetes_manifests':
        return this.deployHandler.handleGenerateKubernetesManifests(args);
      case 'deploy_to_target':
        return this.deployHandler.handleDeployToTarget(args);
      case 'get_deployment_logs':
        return this.deployHandler.handleGetDeploymentLogs(args);
      case 'get_deployment_metrics':
        return this.deployHandler.handleGetDeploymentMetrics(args);
      case 'check_deployment_health':
        return this.deployHandler.handleCheckDeploymentHealth(args);
      case 'scale_deployment':
        return this.deployHandler.handleScaleDeployment(args);
      case 'get_deployment_history':
        return this.deployHandler.handleGetDeploymentHistory(args);
      case 'compare_deployments':
        return this.deployHandler.handleCompareDeployments(args);
      case 'store_deployment_result':
        return this.deployHandler.handleStoreDeploymentResult(args);

      // Workflow Tools
      case 'execute_workflow':
        return this.workflowHandler.handleExecuteWorkflow(args);
      case 'get_workflow_status':
        return this.workflowHandler.handleGetWorkflowStatus(args);
      case 'get_pipeline':
        return this.workflowHandler.handleGetPipeline(args);
      case 'list_pipelines':
        return this.workflowHandler.handleListPipelines(args);
      case 'preflight_check':
        return this.workflowHandler.handlePreflightCheck(args);
      case 'get_error_patterns':
        return this.workflowHandler.handleGetErrorPatterns(args);
      case 'add_error_resolution':
        return this.workflowHandler.handleAddErrorResolution(args);
      case 'retry_step':
        return this.workflowHandler.handleRetryStep(args);
      case 'cancel_workflow':
        return this.workflowHandler.handleCancelWorkflow(args);

      // Chat Tools
      case 'create_chat_session':
        return this.chatHandler.handleCreateChatSession(args);
      case 'list_chat_sessions':
        return this.chatHandler.handleListChatSessions();
      case 'get_chat_session':
        return this.chatHandler.handleGetChatSession(args);
      case 'get_chat_history':
        return this.chatHandler.handleGetChatHistory(args);
      case 'get_chat_pipeline_context':
        return this.chatHandler.handleGetChatPipelineContext(args);
      case 'get_chat_filtered_logs':
        return this.chatHandler.handleGetChatFilteredLogs(args);
      case 'update_chat_pipeline_context':
        return this.chatHandler.handleUpdateChatPipelineContext(args);
      case 'append_chat_message':
        return this.chatHandler.handleAppendChatMessage(args);
      case 'clear_chat_history':
        return this.chatHandler.handleClearChatHistory(args);
      case 'delete_chat_session':
        return this.chatHandler.handleDeleteChatSession(args);
      case 'list_user_chats':
        return this.chatHandler.handleListUserChats(args);
      case 'lock_chat_project':
        return this.chatHandler.handleLockChatProject(args);
      case 'unlock_chat_project':
        return this.chatHandler.handleUnlockChatProject(args);
      case 'get_chat_project_lock':
        return this.chatHandler.handleGetChatProjectLock(args);
      case 'get_chat_graph':
        return this.chatHandler.handleGetChatGraph(args);
      case 'add_chat_graph_node':
        return this.chatHandler.handleAddChatGraphNode(args);
      case 'stream_chat_session':
        return this.chatHandler.handleStreamChatSession(args);

      // Project Tools
      case 'download_project':
        return this.projectHandler.handleDownloadProject(args);
      case 'update_project':
        return this.projectHandler.handleUpdateProject(args);
      case 'list_projects':
        return this.projectHandler.handleListProjects();
      case 'get_project_tree':
        return this.projectHandler.handleGetProjectTree(args);
      case 'get_project_file':
        return this.projectHandler.handleGetProjectFile(args);
      case 'get_project_status':
        return this.projectHandler.handleGetProjectStatus(args);

      // Integration Tools
      case 'create_integration':
        return this.integrationHandler.handleCreateIntegration(args, authToken);
      case 'list_integrations':
        return this.integrationHandler.handleListIntegrations(args, authToken);
      case 'get_integration':
        return this.integrationHandler.handleGetIntegration(args, authToken);
      case 'delete_integration':
        return this.integrationHandler.handleDeleteIntegration(args, authToken);
      case 'get_integration_instructions':
        return this.integrationHandler.handleGetIntegrationInstructions(args, authToken);
      case 'get_iac_template':
        return this.integrationHandler.handleGetIaCTemplate(args, authToken);
      case 'search_cloud_docs':
        return this.integrationHandler.handleSearchCloudDocs(args, authToken);
      case 'generate_iac':
        return this.integrationHandler.handleGenerateIaC(args, authToken);
      case 'extract_doc_content':
        return this.integrationHandler.handleExtractDocContent(args, authToken);
      case 'analyze_doc_for_instructions':
        return this.integrationHandler.handleAnalyzeDocForInstructions(args, authToken);
      case 'get_integration_stats':
        return this.integrationHandler.handleGetIntegrationStats(authToken);
      case 'reprocess_integration':
        return this.integrationHandler.handleReprocessIntegration(args, authToken);
      case 'deploy_with_integration':
        return this.integrationHandler.handleDeployWithIntegration(args, authToken);

      // Service Agent Tools
      case 'list_service_agents':
        return this.serviceAgentsHandler.handleListServiceAgents();
      case 'execute_service_agent':
        return this.serviceAgentsHandler.handleExecuteServiceAgent(args);

      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }
  }

  private setupErrorHandling(): void {
    this.server.onerror = (error: unknown) => {
      logger.error('MCP Server error:', error);
    };

    process.on('SIGINT', async () => {
      await this.shutdown();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await this.shutdown();
      process.exit(0);
    });
  }

  async initialize(): Promise<void> {
    logger.info('Initializing CallistoAI MCP Server...');

    // Initialize Jenkins client
    this.jenkinsClient = createJenkinsClient({
      url: getAdapterUrl('JENKINS_URL', 'http://jenkins:8080', 'https://remote-jenkins-url.com'),
      username: process.env.JENKINS_USERNAME || 'admin',
      apiToken: process.env.JENKINS_API_TOKEN || '',
      timeout: parseInt(process.env.JENKINS_TIMEOUT || '30000', 10)
    });

    // Initialize Neo4j client
    this.neo4jClient = createNeo4jClient({
      uri: getAdapterUrl('NEO4J_URI', 'bolt://neo4j:7687', 'neo4j+s://remote-neo4j-url.com:7687'),
      username: process.env.NEO4J_USERNAME || 'neo4j',
      password: process.env.NEO4J_PASSWORD || 'callistoai123',
      database: process.env.NEO4J_DATABASE || 'neo4j'
    });
    await this.neo4jClient.connect();

    // Initialize Kafka client
    this.kafkaClient = createKafkaClient({
      brokers: getAdapterUrl('KAFKA_BROKERS', 'kafka:9092', 'remote-kafka-broker-url:9092').split(','),
      clientId: process.env.KAFKA_CLIENT_ID || 'callisto-mcp-server',
      topics: {
        buildTask: process.env.KAFKA_BUILD_TASK_TOPIC || 'build_task',
        testTask: process.env.KAFKA_TEST_TASK_TOPIC || 'test_task',
        buildEvents: process.env.KAFKA_BUILD_EVENT_TOPIC || 'build_events'
      }
    });
    await this.kafkaClient.connect();

    // Initialize Redis client
    const redisConfig: any = {
      host: getAdapterUrl('REDIS_HOST', 'redis', 'remote-redis-host.gcp.com'),
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      db: parseInt(process.env.REDIS_DB || '0', 10)
    };
    if (process.env.REDIS_PASSWORD) {
      redisConfig.password = process.env.REDIS_PASSWORD;
    }
    this.redisClient = createRedisClient(redisConfig);

    // Initialize handlers
    this.jenkinsHandler = new JenkinsHandler(this.jenkinsClient);
    this.graphHandler = new GraphHandler(this.neo4jClient);
    this.kafkaHandler = new KafkaHandler(this.kafkaClient);
    this.redisHandler = new RedisHandler(this.redisClient);
    this.githubHandler = new GitHubHandler();
    this.credentialHandler = new CredentialHandler();
    this.testHandler = new TestHandler();
    this.deployHandler = new DeployHandler();
    this.workflowHandler = new WorkflowHandler();
    this.integrationHandler = new IntegrationHandler();
    this.serviceAgentsHandler = new ServiceAgentsHandler();
    this.chatHandler = new ChatHandler();
    this.projectHandler = new ProjectHandler();

    logger.info('All clients initialized successfully');
    logger.info(`System Prompt:\n${systemPrompt}`);
    logger.info(`Graph Schema:\n${graphSchema}`);
  }

  async start(): Promise<void> {
    await this.initialize();

    const transport = new StdioServerTransport();
    await this.server.connect(transport);

    logger.info('CallistoAI MCP Server started on stdio transport');
    logger.info(`Total tools available: ${Object.keys(allTools).length}`);
  }

  async shutdown(): Promise<void> {
    logger.info('Shutting down CallistoAI MCP Server...');

    await Promise.all([
      this.neo4jClient?.close(),
      this.kafkaClient?.close(),
      this.redisClient?.close(),
      this.jenkinsClient?.close()
    ]);

    logger.info('All clients closed successfully');
  }
}
