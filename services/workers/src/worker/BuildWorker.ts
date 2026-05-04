import { Consumer, Kafka } from 'kafkajs';
import { JenkinsClient } from '../jenkins/JenkinsClient.js';
import { KafkaPublisher } from '../kafka/KafkaPublisher.js';
import { AuditLogger } from '../audit/AuditLogger.js';
import { CacheClient } from '../cache/CacheClient.js';
import { WorkerConfig } from '../config/config.js';
import { logger } from '../utils/logger.js';
import { 
  makeBuildDecision, 
  storeBuildResult, 
  publishBuildEvent,
  getBuildInstructions 
} from '../mcp/mcp-worker-integration.js';

export interface BuildTaskEvent {
  taskId: string;
  serviceName: string;
  commitHash: string;
  environment: string;
  jobName?: string;
  parameters?: Record<string, string>;
  priority?: 'low' | 'normal' | 'high';
  metadata?: Record<string, any>;
  timestamp: number;
  requestedBy?: string;
  source: string;
}

export interface WorkerHealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  components: {
    jenkins: boolean;
    kafka: boolean;
    redis: boolean;
  };
  metrics: {
    activeBuildTasks: number;
    processedTasksLast24h: number;
    failedTasksLast24h: number;
    avgProcessingTime: number;
  };
  lastHealthCheck: number;
}

export class BuildWorker {
  private config: WorkerConfig;
  private jenkinsClient: JenkinsClient;
  private kafkaPublisher: KafkaPublisher;
  private auditLogger: AuditLogger;
  private cacheClient: CacheClient;
  private kafka: Kafka;
  private consumer: Consumer;
  private isRunning: boolean = false;
  private activeTasks: Map<string, { taskId: string; startTime: number; buildNumber?: number }> = new Map();
  private processedTasks: number = 0;
  private failedTasks: number = 0;
  private processingTimes: number[] = [];

  constructor(config: WorkerConfig) {
    this.config = config;

    // Initialize Jenkins client
    this.jenkinsClient = new JenkinsClient({
      url: config.jenkins.url,
      username: config.jenkins.username,
      apiToken: config.jenkins.apiToken,
      timeout: config.jenkins.timeout,
      retryAttempts: config.jenkins.retryAttempts,
      retryDelay: config.jenkins.retryDelay
    });

    // Initialize Kafka publisher
    this.kafkaPublisher = new KafkaPublisher({
      brokers: config.kafka.brokers,
      clientId: config.kafka.clientId,
      topic: config.kafka.buildEventTopic,
      retryOptions: config.kafka.retryOptions
    });

    // Initialize audit logger
    this.auditLogger = new AuditLogger(config.audit);

    // Initialize cache client
    this.cacheClient = new CacheClient(config.redis);

    // Initialize Kafka consumer
    this.kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
      retry: config.kafka.retryOptions
    });

    this.consumer = this.kafka.consumer({
      groupId: config.kafka.consumerGroupId,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
      maxBytesPerPartition: 1048576, // 1MB
      allowAutoTopicCreation: false
    });
  }

  async start(): Promise<void> {
    logger.info('Starting CallistoAI Build Worker...');

    try {
      // Connect to all services
      await this.connectServices();

      // Subscribe to Kafka topic (fromBeginning: false prevents replaying old messages on restart)
      await this.consumer.subscribe({ topic: this.config.kafka.buildTaskTopic, fromBeginning: false });

      // Start consuming messages
      await this.consumer.run({
        partitionsConsumedConcurrently: this.config.worker.maxConcurrentBuilds,
        eachMessage: async ({ topic, partition, message, heartbeat }) => {
          try {
            if (!message.value) {
              logger.warn('Received empty message', { topic, partition });
              return;
            }

            const buildTask: BuildTaskEvent = JSON.parse(message.value.toString());
            logger.info('Received build task', { taskId: buildTask.taskId, serviceName: buildTask.serviceName });

            await this.processBuildTask(buildTask);
            await heartbeat();

          } catch (error) {
            logger.error('Error processing message', { error, topic, partition });
            await this.auditLogger.logError(
              'unknown',
              'unknown',
              'unknown',
              'MessageProcessingError',
              `Failed to process Kafka message: ${error}`,
              error instanceof Error ? error.stack : undefined,
              { topic, partition }
            );
          }
        }
      });

      this.isRunning = true;
      logger.info('Build Worker started successfully');

      // Start health check interval
      this.startHealthChecks();

    } catch (error) {
      logger.error('Failed to start Build Worker', { error });
      await this.stop();
      throw error;
    }
  }

  async stop(): Promise<void> {
    logger.info('Stopping CallistoAI Build Worker...');
    this.isRunning = false;

    try {
      // Wait for active tasks to complete (with timeout)
      const activeTaskIds = Array.from(this.activeTasks.keys());
      if (activeTaskIds.length > 0) {
        logger.info(`Waiting for ${activeTaskIds.length} active tasks to complete...`);
        
        const timeout = 60000; // 1 minute timeout
        const startTime = Date.now();
        
        while (this.activeTasks.size > 0 && (Date.now() - startTime) < timeout) {
          await this.sleep(1000);
        }

        if (this.activeTasks.size > 0) {
          logger.warn(`Forcefully stopping with ${this.activeTasks.size} active tasks`);
        }
      }

      // Disconnect from services
      await this.disconnectServices();
      logger.info('Build Worker stopped successfully');

    } catch (error) {
      logger.error('Error stopping Build Worker', { error });
    }
  }

  private async connectServices(): Promise<void> {
    logger.info('Connecting to services...');

    // Connect to Redis cache
    await this.cacheClient.connect();

    // Connect to Kafka publisher
    await this.kafkaPublisher.connect();

    // Connect to Kafka consumer
    await this.consumer.connect();

    // Test Jenkins connection
    const jenkinsHealthy = await this.jenkinsClient.healthCheck();
    if (!jenkinsHealthy) {
      throw new Error('Jenkins health check failed');
    }

    logger.info('All services connected successfully');
  }

  private async disconnectServices(): Promise<void> {
    logger.info('Disconnecting from services...');

    try {
      await this.consumer.disconnect();
    } catch (error) {
      logger.error('Error disconnecting Kafka consumer', { error });
    }

    try {
      await this.kafkaPublisher.disconnect();
    } catch (error) {
      logger.error('Error disconnecting Kafka publisher', { error });
    }

    try {
      await this.cacheClient.disconnect();
    } catch (error) {
      logger.error('Error disconnecting cache client', { error });
    }

    logger.info('Services disconnected');
  }

  private async processBuildTask(task: BuildTaskEvent): Promise<void> {
    // Guard 1: Skip if serviceName is missing (prevents undefined-ci Jenkins loop)
    if (!task.serviceName || task.serviceName === 'undefined') {
      logger.warn('Skipping build task with missing serviceName', { taskId: task.taskId });
      return;
    }

    // Guard 2: Deduplication — skip if this exact taskId is already active
    if (this.activeTasks.has(task.taskId)) {
      logger.warn('Skipping duplicate build task (already in progress)', { taskId: task.taskId });
      return;
    }

    const startTime = Date.now();
    this.activeTasks.set(task.taskId, { taskId: task.taskId, startTime });

    try {
      await this.auditLogger.logSystemEvent(
        'process_build_task',
        'build-worker',
        'started',
        { taskId: task.taskId, serviceName: task.serviceName }
      );

      // Step 1: Use MCP to make intelligent build decision
      const buildDecision = await makeBuildDecision(
        task.serviceName,
        task.commitHash,
        task.environment
      );

      logger.info('Build decision made via MCP', {
        taskId: task.taskId,
        decision: buildDecision.shouldProceed,
        reason: buildDecision.reason,
        upstream: buildDecision.dependencies.upstream.length,
        downstream: buildDecision.dependencies.downstream.length
      });

      // Step 2: Get build instructions from knowledge graph
      const buildInstructions = await getBuildInstructions(task.serviceName);
      if (buildInstructions) {
        logger.info('Retrieved build instructions', { serviceName: task.serviceName });
      }

      // Step 3: Execute decision
      if (!buildDecision.shouldProceed) {
        // Build is cached, skip
        await this.kafkaPublisher.publishBuildSkipped(
          task.jobName || `${task.serviceName}-ci`,
          task.serviceName,
          task.commitHash,
          task.environment,
          buildDecision.reason,
          task.taskId,
          task.parameters
        );

        logger.info('Build skipped - using cached result', {
          taskId: task.taskId,
          serviceName: task.serviceName
        });

        await publishBuildEvent({
          taskId: task.taskId,
          serviceName: task.serviceName,
          status: 'completed',
          duration: Date.now() - startTime
        });

      } else {
        // Proceed with build
        await this.executeBuild(task, buildDecision);
      }

      // Record successful task processing
      this.processedTasks++;
      const processingTime = Date.now() - startTime;
      this.processingTimes.push(processingTime);
      
      // Keep only last 100 processing times for averaging
      if (this.processingTimes.length > 100) {
        this.processingTimes = this.processingTimes.slice(-100);
      }

      await this.auditLogger.logSystemEvent(
        'process_build_task',
        'build-worker',
        'completed',
        { 
          taskId: task.taskId, 
          processingTime,
          cached: !buildDecision.shouldProceed
        }
      );

    } catch (error) {
      this.failedTasks++;
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error('Error processing build task', {
        taskId: task.taskId,
        serviceName: task.serviceName,
        errorMessage,
        errorStack,
        errorType: error instanceof Error ? error.constructor.name : typeof error
      });

      await this.auditLogger.logError(
        task.serviceName,
        task.environment,
        task.commitHash,
        'TaskProcessingError',
        `Failed to process build task: ${error}`,
        error instanceof Error ? error.stack : undefined,
        { taskId: task.taskId }
      );

    } finally {
      this.activeTasks.delete(task.taskId);
    }
  }

  private async makeAgentDecision(
    task: BuildTaskEvent,
    skipDecision: any
  ): Promise<{
    decision: 'trigger_build' | 'skip_build';
    reasoning: string;
    confidence: number;
    factors: string[];
    dataUsed: Record<string, any>;
  }> {
    const factors: string[] = [];
    const dataUsed: Record<string, any> = {
      skipDecision,
      taskPriority: task.priority || 'normal',
      environment: task.environment
    };

    // Decision logic based on cache and other factors
    if (skipDecision.shouldSkip && skipDecision.confidence > 0.8) {
      factors.push('cached_successful_build');
      factors.push('high_confidence_cache');
      
      return {
        decision: 'skip_build',
        reasoning: skipDecision.reason,
        confidence: skipDecision.confidence,
        factors,
        dataUsed
      };
    }

    // Check for high priority override
    if (task.priority === 'high') {
      factors.push('high_priority_task');
    }

    // Check environment - production builds are higher priority
    if (task.environment === 'production') {
      factors.push('production_environment');
    }

    factors.push('no_valid_cache_entry');
    
    return {
      decision: 'trigger_build',
      reasoning: 'No cached successful build found or cache confidence too low',
      confidence: 0.9,
      factors,
      dataUsed
    };
  }

  private async executeBuild(task: BuildTaskEvent, agentDecision: any): Promise<void> {
    const jobName = task.jobName || `${task.serviceName}-ci`;
    
    try {
      logger.info('Starting build execution', {
        taskId: task.taskId,
        serviceName: task.serviceName,
        jobName,
        decision: agentDecision
      });
      
      // Step 0: Ensure Jenkins job exists
      logger.info('Ensuring Jenkins job exists', { jobName, serviceName: task.serviceName });
      await this.jenkinsClient.ensureJobExists(jobName, task.serviceName);
      logger.info('Jenkins job verified', { jobName, taskId: task.taskId });
      
      // Step 1: Trigger Jenkins build
      const buildRequest: any = {
        jobName,
        parameters: {
          ...task.parameters,
          SERVICE_NAME: task.serviceName,
          COMMIT_HASH: task.commitHash,
          ENVIRONMENT: task.environment,
          TASK_ID: task.taskId
        }
      };

      if (this.config.jenkins.defaultJobToken) {
        buildRequest.token = this.config.jenkins.defaultJobToken;
      }

      logger.info('Triggering build via Jenkins', { jobName, taskId: task.taskId });
      
      let queueItemUrl: string;
      try {
        queueItemUrl = await this.jenkinsClient.triggerBuild(buildRequest);
        logger.info('Build triggered successfully', { jobName, taskId: task.taskId, queueItemUrl });
      } catch (triggerError: any) {
        logger.error('Failed to trigger build', {
          taskId: task.taskId,
          jobName,
          errorMessage: triggerError instanceof Error ? triggerError.message : String(triggerError),
          errorType: triggerError instanceof Error ? triggerError.constructor.name : typeof triggerError
        });
        throw triggerError;
      }

      await this.auditLogger.logBuildTrigger(
        task.serviceName,
        task.environment,
        task.commitHash,
        jobName,
        task.parameters || {},
        undefined,
        { taskId: task.taskId, queueItemUrl }
      );

      // Step 2: Get build number from queue
      let buildNumber: number | undefined;
      let attempts = 0;
      const maxAttempts = 30; // 5 minutes with 10 second intervals

      while (!buildNumber && attempts < maxAttempts) {
        try {
          const queueStatus = await this.jenkinsClient.getQueueItemStatus(queueItemUrl);
          if (queueStatus.buildNumber) {
            buildNumber = queueStatus.buildNumber;
            logger.info('Got build number from queue', { buildNumber, taskId: task.taskId });
            break;
          }
          if (queueStatus.cancelled) {
            throw new Error('Build was cancelled in queue');
          }
        } catch (error) {
          logger.debug('Waiting for build to start...', { attempt: attempts, taskId: task.taskId });
        }
        
        // If queue polling is failing, try to get the last build number
        if (attempts > 5) {
          try {
            const lastBuild = await this.jenkinsClient.getBuildStatus(jobName);
            if (lastBuild && lastBuild.id) {
              buildNumber = lastBuild.id;
              logger.info('Got build number from last build', { buildNumber, taskId: task.taskId });
              break;
            }
          } catch (error) {
            logger.debug('Could not get last build', { attempt: attempts });
          }
        }
        
        await this.sleep(10000); // Wait 10 seconds
        attempts++;
      }

      if (!buildNumber) {
        // Final fallback: try to get last build one more time
        try {
          const lastBuild = await this.jenkinsClient.getBuildStatus(jobName);
          if (lastBuild && lastBuild.id) {
            buildNumber = lastBuild.id;
            logger.warn('Using last build number as fallback', { buildNumber, taskId: task.taskId });
          }
        } catch (error) {
          logger.error('Failed to get build number even from last build', { error });
        }
      }

      if (!buildNumber) {
        throw new Error('Failed to get build number from queue after maximum attempts');
      }

      // Update active task with build number
      const activeTask = this.activeTasks.get(task.taskId);
      if (activeTask) {
        activeTask.buildNumber = buildNumber;
      }

      // Step 3: Publish build started event
      await this.kafkaPublisher.publishBuildStarted(
        jobName,
        task.serviceName,
        task.commitHash,
        task.environment,
        buildNumber,
        task.parameters,
        undefined,
        task.taskId // Pass taskId here
      );

      logger.info('✅ Build execution completed successfully', {
        taskId: task.taskId,
        jobName,
        buildNumber
      });

      // Step 4: Poll for completion
      const buildStatus = await this.jenkinsClient.pollBuildCompletion(
        jobName,
        buildNumber,
        this.config.worker.buildTimeout
      );

      // Step 5: Cache result, publish completion event, and store in knowledge graph
      await this.cacheClient.cacheBuildResult(
        task.serviceName,
        task.commitHash,
        task.environment,
        task.parameters || {},
        buildNumber,
        buildStatus.result!,
        buildStatus.duration,
        buildStatus.url
      );

      // Store build result in knowledge graph via MCP
      await storeBuildResult(task.taskId, task.serviceName, {
        status: buildStatus.result === 'SUCCESS' ? 'success' : 'failure',
        duration: buildStatus.duration || 0,
        buildNumber,
        commitHash: task.commitHash,
        branch: task.parameters?.branch || 'main',
        environment: task.environment
      });

      await this.kafkaPublisher.publishBuildCompleted(
        jobName,
        task.serviceName,
        task.commitHash,
        task.environment,
        buildNumber,
        buildStatus.result!,
        buildStatus.duration,
        buildStatus.url,
        task.parameters,
        task.taskId // Pass taskId here
      );

      // Publish completion event via MCP
      await publishBuildEvent({
        taskId: task.taskId,
        serviceName: task.serviceName,
        status: buildStatus.result === 'SUCCESS' ? 'completed' : 'failed',
        buildNumber,
        duration: buildStatus.duration || 0
      });

      await this.auditLogger.logBuildCompletion(
        task.serviceName,
        task.environment,
        task.commitHash,
        jobName,
        buildNumber,
        buildStatus.result!,
        buildStatus.duration,
        buildStatus.url,
        task.parameters
      );

      logger.info('Build completed successfully', {
        taskId: task.taskId,
        buildNumber,
        result: buildStatus.result,
        duration: buildStatus.duration
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;
      logger.error('❌ Build execution failed', {
        taskId: task.taskId,
        serviceName: task.serviceName,
        jobName,
        errorMessage,
        errorStack,
        errorType: error instanceof Error ? error.constructor.name : typeof error
      });

      await this.auditLogger.logError(
        task.serviceName,
        task.environment,
        task.commitHash,
        'BuildExecutionError',
        `Build execution failed: ${error}`,
        error instanceof Error ? error.stack : undefined,
        { taskId: task.taskId, jobName }
      );

      throw error;
    }
  }

  private startHealthChecks(): void {
    setInterval(async () => {
      if (!this.isRunning) return;

      try {
        const healthStatus = await this.getHealthStatus();
        logger.debug('Health check completed', healthStatus);

        if (healthStatus.status === 'unhealthy') {
          logger.error('Worker is unhealthy', healthStatus);
        }
      } catch (error) {
        logger.error('Health check failed', { error });
      }
    }, this.config.worker.healthCheckInterval);
  }

  async getHealthStatus(): Promise<WorkerHealthStatus> {
    const jenkinsHealthy = await this.jenkinsClient.healthCheck();
    const kafkaHealthy = await this.kafkaPublisher.healthCheck();
    const redisHealthy = await this.cacheClient.healthCheck();

    const componentHealth = {
      jenkins: jenkinsHealthy,
      kafka: kafkaHealthy,
      redis: redisHealthy
    };

    const healthyComponents = Object.values(componentHealth).filter(h => h).length;
    let status: 'healthy' | 'degraded' | 'unhealthy';

    if (healthyComponents === 3) {
      status = 'healthy';
    } else if (healthyComponents >= 2) {
      status = 'degraded';
    } else {
      status = 'unhealthy';
    }

    const avgProcessingTime = this.processingTimes.length > 0
      ? this.processingTimes.reduce((a, b) => a + b) / this.processingTimes.length
      : 0;

    return {
      status,
      components: componentHealth,
      metrics: {
        activeBuildTasks: this.activeTasks.size,
        processedTasksLast24h: this.processedTasks,
        failedTasksLast24h: this.failedTasks,
        avgProcessingTime
      },
      lastHealthCheck: Date.now()
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}