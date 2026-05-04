import { BuildWorker } from './worker/BuildWorker.js';
import { TestWorker } from './worker/TestWorker.js';
import { DeployWorkerSimple } from './worker/DeployWorkerSimple.js';
import { loadConfig } from './config/config.js';
import { logger } from './utils/logger.js';
import { Kafka } from 'kafkajs';
import { JenkinsClient } from './jenkins/JenkinsClient.js';
import { KafkaPublisher } from './kafka/KafkaPublisher.js';
import { CacheClient } from './cache/CacheClient.js';
import { AuditLogger } from './audit/AuditLogger.js';
import { listWorkerAgents } from './agent/registry.js';
import fs from 'fs';
import path from 'path';
import express from 'express';

/**
 * CallistoAI Jenkins Build & Test Worker
 * 
 * This worker service subscribes to Kafka build and test task events and orchestrates
 * Jenkins builds/tests based on intelligent agent decisions and caching logic.
 * 
 * Features:
 * - Kafka event consumption for build and test tasks
 * - Intelligent build/test skip decisions based on cache
 * - Jenkins API integration for triggering builds and tests
 * - Redis caching for build artifacts and skip logic
 * - Comprehensive audit logging for compliance
 * - Health monitoring and metrics
 */

let buildWorker: BuildWorker | null = null;
let testWorker: TestWorker | null = null;
let deployWorker: DeployWorkerSimple | null = null;

async function createLogsDirectory(logDir: string): Promise<void> {
  try {
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
      logger.info('Created logs directory', { logDir });
    }
  } catch (error) {
    logger.error('Failed to create logs directory', { error, logDir });
  }
}

async function ensureKafkaTopicsExist(brokers: string[], topics: string[], maxRetries: number = 5): Promise<void> {
  const kafka = new Kafka({
    clientId: 'callisto-topic-creator',
    brokers: brokers,
    retry: {
      initialRetryTime: 100,
      retries: 8,
      maxRetryTime: 30000,
      multiplier: 2,
    }
  });

  const admin = kafka.admin();
  
  try {
    logger.info('Connecting to Kafka for topic creation...');
    await admin.connect();
    logger.info('Kafka admin client connected');

    // Check which topics exist
    const existingTopics = await admin.listTopics();
    logger.info('Existing topics:', { topics: existingTopics });

    // Create missing topics
    const topicsToCreate = topics.filter(topic => !existingTopics.includes(topic));
    
    if (topicsToCreate.length > 0) {
      logger.info('Creating missing topics...', { topics: topicsToCreate });
      await admin.createTopics({
        topics: topicsToCreate.map(topic => ({
          topic,
          numPartitions: 1,
          replicationFactor: 1,
        })),
        validateOnly: false,
        timeout: 5000,
      });
      logger.info('Topics created successfully', { topics: topicsToCreate });
    } else {
      logger.info('All required topics already exist');
    }
  } catch (error) {
    logger.error('Failed to ensure Kafka topics exist', { error, topics });
    throw error;
  } finally {
    await admin.disconnect();
  }
}

async function startWorker(): Promise<void> {
  try {
    logger.info('Starting CallistoAI Jenkins Build & Test Workers...');
    const registeredAgents = listWorkerAgents();
    logger.info('Worker agent registry loaded', {
      count: registeredAgents.length,
      agents: registeredAgents.map((agent) => ({
        id: agent.id,
        owner: agent.owner,
        topic: agent.topic,
      })),
    });
    
    // Load configuration
    logger.info('Loading configuration...');
    const config = loadConfig();
    logger.info('Configuration loaded successfully', {
      jenkins: { url: config.jenkins.url, username: config.jenkins.username },
      kafka: { brokers: config.kafka.brokers, topics: [config.kafka.buildTaskTopic, config.kafka.buildEventTopic] },
      redis: { host: config.redis.host, port: config.redis.port },
      worker: { maxConcurrentBuilds: config.worker.maxConcurrentBuilds }
    });

    // Create logs directory
    logger.info('Creating logs directory...');
    await createLogsDirectory(config.logging.logDirectory);

    // Ensure Kafka topics exist before starting workers
    logger.info('Ensuring Kafka topics exist...');
    await ensureKafkaTopicsExist(
      config.kafka.brokers,
      [config.kafka.buildTaskTopic, config.kafka.buildEventTopic, 'test_task', 'test_events', 'deploy_task', 'deploy_events']
    );
    logger.info('Kafka topics verified');

    // Initialize and start Build Worker
    logger.info('Initializing Build Worker...');
    buildWorker = new BuildWorker(config);
    
    logger.info('Starting Build Worker...');
    await buildWorker.start();
    logger.info('[OK] Build Worker started successfully');

    // Initialize shared services for Test Worker
    logger.info('Initializing Test Worker services...');
    const kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
      retry: config.kafka.retryOptions
    });
    logger.info('Kafka client created');

    const jenkinsClient = new JenkinsClient({
      url: config.jenkins.url,
      username: config.jenkins.username,
      apiToken: config.jenkins.apiToken,
      timeout: config.jenkins.timeout,
      retryAttempts: config.jenkins.retryAttempts,
      retryDelay: config.jenkins.retryDelay
    });
    logger.info('Jenkins client created');

    const kafkaPublisher = new KafkaPublisher({
      brokers: config.kafka.brokers,
      clientId: config.kafka.clientId,
      topic: config.kafka.buildEventTopic,
      retryOptions: config.kafka.retryOptions
    });
    logger.info('Connecting Kafka publisher...');
    await kafkaPublisher.connect();
    logger.info('Kafka publisher connected');

    const cacheClient = new CacheClient(config.redis);
    logger.info('Connecting Redis cache...');
    await cacheClient.connect();
    logger.info('Redis cache connected');

    const auditLogger = new AuditLogger(config.audit);
    logger.info('Audit logger created');

    // Initialize and start Test Worker
    logger.info('Initializing Test Worker...');
    testWorker = new TestWorker(
      kafka,
      jenkinsClient,
      kafkaPublisher,
      cacheClient,
      auditLogger
    );
    logger.info('Starting Test Worker...');
    await testWorker.start();
    logger.info('[OK] Test Worker started successfully');

    // Initialize and start Deploy Worker
    logger.info('Initializing Deploy Worker...');
    deployWorker = new DeployWorkerSimple({
      kafkaBrokers: config.kafka.brokers,
      groupId: 'callisto-deploy-worker',
      deployTopic: 'deploy_task',
      resultTopic: 'deploy_events',
    }, kafkaPublisher);
    logger.info('Starting Deploy Worker...');
    await deployWorker.start();
    logger.info('[OK] Deploy Worker started successfully');

    logger.info('[OK] All workers started successfully');

  } catch (error) {
    logger.error('Failed to start workers', { 
      error,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    });
    console.error('STARTUP ERROR:', error);
    process.exit(1);
  }
}

async function stopWorker(): Promise<void> {
  logger.info('Gracefully shutting down workers...');
  
  try {
    if (buildWorker) {
      await buildWorker.stop();
      logger.info('Build Worker stopped successfully');
    }
    
    if (testWorker) {
      await testWorker.stop();
      logger.info('Test Worker stopped successfully');
    }
    
    if (deployWorker) {
      await deployWorker.stop();
      logger.info('Deploy Worker stopped successfully');
    }
    
    logger.info('All workers stopped successfully');
  } catch (error) {
    logger.error('Error during worker shutdown', { error });
  }
  
  process.exit(0);
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT, initiating graceful shutdown...');
  stopWorker();
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, initiating graceful shutdown...');
  stopWorker();
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { 
    error,
    message: error.message,
    stack: error.stack,
    name: error.name
  });
  console.error('UNCAUGHT EXCEPTION:', error);
  stopWorker();
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled promise rejection', { 
    reason, 
    promise,
    reasonString: String(reason),
    reasonStack: reason instanceof Error ? reason.stack : undefined
  });
  console.error('UNHANDLED REJECTION:', reason);
  stopWorker();
});

// Health check endpoint (optional - for monitoring)
if (process.env.ENABLE_HEALTH_ENDPOINT === 'true') {
  const app = express();
  const port = process.env.HEALTH_PORT || 3001;

  app.get('/health', async (req: any, res: any) => {
    if (!buildWorker && !testWorker) {
      return res.status(503).json({ status: 'unhealthy', reason: 'workers_not_initialized' });
    }

    try {
      const buildHealth = buildWorker ? await buildWorker.getHealthStatus() : { status: 'not_started' };
      const testHealth = testWorker?.isActive() ? { status: 'healthy' } : { status: 'not_started' };
      
      const overallStatus = buildHealth.status === 'healthy' && testHealth.status === 'healthy' 
        ? 'healthy' : 'degraded';
      
      res.status(200).json({
        status: overallStatus,
        workers: {
          build: buildHealth,
          test: testHealth,
        }
      });
    } catch (error) {
      res.status(503).json({ status: 'unhealthy', error: error });
    }
  });

  app.listen(port, () => {
    logger.info(`Health check endpoint available at http://localhost:${port}/health`);
  });
}

// Start the worker
startWorker().catch((error) => {
  logger.error('Failed to start application', { error });
  process.exit(1);
});