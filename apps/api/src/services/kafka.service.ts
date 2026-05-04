import { Kafka, type Producer, type Consumer, type Admin } from 'kafkajs';
import { config } from '../config/config.js';
import { logger } from '../utils/logger.js';

export interface BuildTask {
  taskId: string;
  serviceName: string;
  commitHash: string;
  environment: 'development' | 'staging' | 'production';
  jobName?: string;
  parameters?: Record<string, string>;
  priority?: 'low' | 'normal' | 'high';
  metadata?: Record<string, any>;
  timestamp: number;
  requestedBy?: string;
  source: string;
}

export interface TestTask {
  taskId: string;
  serviceName: string;
  testType: 'unit' | 'integration' | 'e2e' | 'performance' | 'security';
  commitHash?: string;
  environment: string;
  buildNumber?: number;
  testSuite?: string;
  parameters?: Record<string, string>;
  requestedBy?: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export interface DeployTask {
  taskId: string;
  serviceName: string;
  version: string;
  environment: 'development' | 'staging' | 'production';
  deployTarget: string;
  region?: string;
  replicas?: number;
  parameters?: Record<string, string>;
  priority: 'low' | 'normal' | 'high' | 'critical';
  requestedBy?: string;
  timestamp: number;
  source: string;
}

export interface BuildEvent {
  taskId?: string;
  eventType: 'build_started' | 'build_completed' | 'build_failed' | 'build_skipped' | 'build_cancelled';
  jobName: string;
  buildNumber?: number;
  serviceName: string;
  commitHash: string;
  environment: string;
  timestamp: number;
  duration?: number;
  result?: 'SUCCESS' | 'FAILURE' | 'ABORTED' | 'UNSTABLE';
  parameters?: Record<string, string>;
  buildUrl?: string;
  queueId?: number;
  error?: string;
  message?: string;
  status?: string;
  metadata?: Record<string, any>;
}

export class KafkaService {
  private kafka: Kafka;
  private producer: Producer | null = null;
  private consumer: Consumer | null = null;
  private admin: Admin | null = null;
  private isConnected = false;

  constructor() {
    this.kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
      retry: {
        retries: 5,
        initialRetryTime: 100,
        maxRetryTime: 30000,
      },
    });
  }

  /**
   * Connect producer for publishing build tasks
   */
  async connectProducer(): Promise<void> {
    if (this.producer) {
      logger.info('Kafka producer already connected');
      return;
    }

    try {
      this.producer = this.kafka.producer({
        allowAutoTopicCreation: false,
        transactionTimeout: 30000,
      });

      await this.producer.connect();
      this.isConnected = true;
      logger.info('Kafka producer connected successfully');
    } catch (error) {
      logger.error('Failed to connect Kafka producer', error);
      throw error;
    }
  }

  /**
   * Connect consumer for receiving build events
   */
  async connectConsumer(groupId: string): Promise<void> {
    if (this.consumer) {
      logger.info('Kafka consumer already connected');
      return;
    }

    try {
      this.consumer = this.kafka.consumer({
        groupId,
        sessionTimeout: 30000,
        heartbeatInterval: 3000,
      });

      await this.consumer.connect();
      await this.consumer.subscribe({
        topics: [
          config.kafka.buildEventsTopic,
          'test_events',
          'deploy_events',
        ],
        fromBeginning: false,
      });

      logger.info('Kafka consumer connected and subscribed to all event topics');
    } catch (error) {
      logger.error('Failed to connect Kafka consumer', error);
      throw error;
    }
  }

  /**
   * Publish a build task to Kafka
   */
  async publishBuildTask(task: BuildTask): Promise<void> {
    if (!this.producer) {
      throw new Error('Producer not connected. Call connectProducer() first.');
    }

    try {
      await this.producer.send({
        topic: config.kafka.buildTaskTopic,
        messages: [
          {
            key: task.taskId,
            value: JSON.stringify(task),
            headers: {
              'content-type': 'application/json',
              'source': 'callisto-api',
              'priority': task.priority || 'normal',
            },
          },
        ],
      });

      logger.info(`Published build task ${task.taskId} for service ${task.serviceName}`);
    } catch (error) {
      logger.error(`Failed to publish build task ${task.taskId}`, error);
      throw error;
    }
  }

  /**
   * Publish a test task to Kafka
   */
  async publishTestTask(task: TestTask): Promise<void> {
    if (!this.producer) {
      throw new Error('Producer not connected. Call connectProducer() first.');
    }

    try {
      await this.producer.send({
        topic: 'test_task',
        messages: [
          {
            key: task.taskId,
            value: JSON.stringify(task),
            headers: {
              'content-type': 'application/json',
              'source': 'callisto-api',
              'test-type': task.testType,
            },
          },
        ],
      });

      logger.info(`Published test task ${task.taskId} for service ${task.serviceName} (${task.testType})`);
    } catch (error) {
      logger.error(`Failed to publish test task ${task.taskId}`, error);
      throw error;
    }
  }

  async publishDeployTask(task: DeployTask): Promise<void> {
    if (!this.producer) {
      throw new Error('Producer not connected. Call connectProducer() first.');
    }

    try {
      await this.producer.send({
        topic: 'deploy_task',
        messages: [
          {
            key: task.taskId,
            value: JSON.stringify(task),
            headers: {
              'content-type': 'application/json',
              'source': 'callisto-api',
              'deploy-target': task.deployTarget,
              'platform': task.deployTarget,
              'environment': task.environment,
              'priority': task.priority,
            },
          },
        ],
      });

      logger.info(`Published deploy task ${task.taskId} for service ${task.serviceName} to ${task.environment}`);
    } catch (error) {
      logger.error(`Failed to publish deploy task ${task.taskId}`, error);
      throw error;
    }
  }

  /**
   * Start consuming build events with a callback
   */
  async startConsuming(callback: (event: BuildEvent) => void | Promise<void>): Promise<void> {
    if (!this.consumer) {
      throw new Error('Consumer not connected. Call connectConsumer() first.');
    }

    await this.consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const event = JSON.parse(message.value?.toString() || '{}') as BuildEvent;
          logger.debug(`Received build event: ${event.eventType} for task ${event.taskId}`);
          await callback(event);
        } catch (error) {
          logger.error('Failed to process build event', error);
        }
      },
    });

    logger.info('Started consuming build events');
  }

  /**
   * Create topics if they don't exist
   */
  async ensureTopics(): Promise<void> {
    let admin: Admin | null = null;
    try {
      logger.info('Connecting to Kafka admin...');
      admin = this.kafka.admin();
      
      // Set a timeout for admin connection
      const connectPromise = admin.connect();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Kafka admin connection timeout')), 10000)
      );
      
      await Promise.race([connectPromise, timeoutPromise]);
      logger.info('Kafka admin connected successfully');

      const topics = await admin.listTopics();
      const requiredTopics = [
        config.kafka.buildTaskTopic,
        config.kafka.buildEventsTopic,
        'test_task',
        'test_events',
        'deploy_task',
        'deploy_events',
      ];

      const missingTopics = requiredTopics.filter(topic => !topics.includes(topic));

      if (missingTopics.length > 0) {
        logger.info(`Creating missing Kafka topics: ${missingTopics.join(', ')}`);
        try {
          await admin.createTopics({
            topics: missingTopics.map(topic => ({
              topic,
              numPartitions: 3,
              replicationFactor: 1,
            })),
            timeout: 30000,
            validateOnly: false,
          });
          logger.info(`Created missing Kafka topics: ${missingTopics.join(', ')}`);
        } catch (createError) {
          // Log the error but don't fail - topics might already exist or broker might be initializing
          logger.warn(`Topic creation may have timed out (this is normal during startup): ${createError instanceof Error ? createError.message : String(createError)}`);
        }
      } else {
        logger.info('All required Kafka topics exist');
      }

      await admin.disconnect();
    } catch (error) {
      logger.error('Failed to ensure Kafka topics', error);
      if (admin) {
        try {
          await admin.disconnect();
        } catch (disconnectError) {
          logger.error('Failed to disconnect Kafka admin', disconnectError);
        }
      }
      throw error;
    }
  }

  /**
   * Disconnect all Kafka clients
   */
  async disconnect(): Promise<void> {
    try {
      if (this.producer) {
        await this.producer.disconnect();
        this.producer = null;
      }
      if (this.consumer) {
        await this.consumer.disconnect();
        this.consumer = null;
      }
      if (this.admin) {
        await this.admin.disconnect();
        this.admin = null;
      }
      this.isConnected = false;
      logger.info('Kafka connections closed');
    } catch (error) {
      logger.error('Error disconnecting Kafka', error);
    }
  }

  /**
   * Check if Kafka is connected
   */
  isProducerConnected(): boolean {
    return this.isConnected && this.producer !== null;
  }
}

export const kafkaService = new KafkaService();
