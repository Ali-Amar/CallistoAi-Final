import { Kafka, Producer, Message } from 'kafkajs';
import { logger } from '../utils/logger.js';

export interface BuildEvent {
  taskId?: string; // Task ID from the build orchestration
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
  metadata?: Record<string, any>;
}

export interface TestEvent {
  taskId?: string | undefined;
  eventType: 'test_started' | 'test_completed' | 'test_failed' | 'test_skipped';
  jobName: string;
  buildNumber?: number | undefined;
  serviceName: string;
  testType: string; // unit, integration, e2e, performance, security
  commitHash: string;
  environment: string;
  timestamp: number;
  duration?: number | undefined;
  passed?: number | undefined;
  failed?: number | undefined;
  skipped?: number | undefined;
  result?: 'SUCCESS' | 'FAILURE' | undefined;
  coverage?: number | undefined;
  reportUrl?: string | undefined;
  buildUrl?: string | undefined;
  error?: string | undefined;
  fromCache?: boolean | undefined;
  metadata?: Record<string, any> | undefined;
}

export interface KafkaConfig {
  brokers: string[];
  clientId: string;
  topic: string;
  retryOptions?: {
    retries: number;
    initialRetryTime: number;
    maxRetryTime: number;
  };
}

export class KafkaPublisher {
  private kafka: Kafka;
  private producer: Producer;
  private config: KafkaConfig;
  private isConnected: boolean = false;

  constructor(config: KafkaConfig) {
    this.config = config;
    
    this.kafka = new Kafka({
      clientId: config.clientId,
      brokers: config.brokers,
      retry: config.retryOptions || {
        retries: 5,
        initialRetryTime: 100,
        maxRetryTime: 30000
      }
    });

    this.producer = this.kafka.producer({
      maxInFlightRequests: 1,
      idempotent: true,
      transactionTimeout: 30000
    });
  }

  async connect(): Promise<void> {
    try {
      await this.producer.connect();
      this.isConnected = true;
      logger.info('Kafka producer connected successfully', {
        brokers: this.config.brokers,
        clientId: this.config.clientId
      });
    } catch (error) {
      logger.error('Failed to connect Kafka producer', { error });
      throw new Error(`Failed to connect to Kafka: ${error}`);
    }
  }

  async disconnect(): Promise<void> {
    try {
      if (this.isConnected) {
        await this.producer.disconnect();
        this.isConnected = false;
        logger.info('Kafka producer disconnected');
      }
    } catch (error) {
      logger.error('Error disconnecting Kafka producer', { error });
    }
  }

  async publishBuildEvent(event: BuildEvent): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Kafka producer is not connected');
    }

    try {
      const message: Message = {
        key: `${event.serviceName || 'unknown'}-${event.commitHash || 'unknown'}`,
        value: JSON.stringify({
          ...event,
          publishedAt: Date.now(),
          version: '1.0'
        }),
        timestamp: event.timestamp.toString(),
        headers: {
          eventType: event.eventType || 'unknown',
          serviceName: event.serviceName || 'unknown',
          environment: event.environment || 'unknown',
          source: 'callisto-workers'
        }
      };

      await this.producer.send({
        topic: this.config.topic,
        messages: [message]
      });

      logger.info('Build event published successfully', {
        eventType: event.eventType,
        jobName: event.jobName,
        serviceName: event.serviceName,
        buildNumber: event.buildNumber
      });

    } catch (error) {
      logger.error('Failed to publish build event', {
        eventType: event.eventType,
        jobName: event.jobName,
        error
      });
      throw new Error(`Failed to publish build event: ${error}`);
    }
  }

  /**
   * Generic publisher for non-build events.
   */
  async publish(event: Record<string, any>): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Kafka producer is not connected');
    }

    const keyCandidate = event.taskId || event.integrationId || event.type || 'event';
    const timestamp = typeof event.timestamp === 'number' ? event.timestamp : Date.now();

    const message: Message = {
      key: String(keyCandidate),
      value: JSON.stringify({
        ...event,
        publishedAt: Date.now(),
        version: '1.0',
      }),
      timestamp: String(timestamp),
      headers: {
        source: 'callisto-workers',
        eventType: String(event.type || 'generic_event'),
      },
    };

    await this.producer.send({
      topic: this.config.topic,
      messages: [message],
    });
  }

  async publishBuildStarted(
    jobName: string,
    serviceName: string,
    commitHash: string,
    environment: string,
    buildNumber?: number,
    parameters?: Record<string, string>,
    queueId?: number,
    taskId?: string
  ): Promise<void> {
    const event: BuildEvent = {
      eventType: 'build_started',
      jobName,
      serviceName,
      commitHash,
      environment,
      timestamp: Date.now(),
      ...(taskId !== undefined && { taskId }),
      ...(buildNumber !== undefined && { buildNumber }),
      ...(parameters !== undefined && { parameters }),
      ...(queueId !== undefined && { queueId })
    };

    await this.publishBuildEvent(event);
  }

  async publishBuildCompleted(
    jobName: string,
    serviceName: string,
    commitHash: string,
    environment: string,
    buildNumber: number,
    result: 'SUCCESS' | 'FAILURE' | 'ABORTED' | 'UNSTABLE',
    duration: number,
    buildUrl?: string,
    parameters?: Record<string, string>,
    taskId?: string
  ): Promise<void> {
    const eventType = result === 'SUCCESS' ? 'build_completed' : 'build_failed';
    
    const event: BuildEvent = {
      eventType,
      jobName,
      serviceName,
      commitHash,
      environment,
      timestamp: Date.now(),
      buildNumber,
      result,
      duration,
      ...(taskId !== undefined && { taskId }),
      ...(buildUrl !== undefined && { buildUrl }),
      ...(parameters !== undefined && { parameters })
    };

    await this.publishBuildEvent(event);
  }

  async publishBuildSkipped(
    jobName: string,
    serviceName: string,
    commitHash: string,
    environment: string,
    reason: string,
    taskId?: string,
    parameters?: Record<string, string>
  ): Promise<void> {
    const event: BuildEvent = {
      eventType: 'build_skipped',
      jobName,
      serviceName,
      commitHash,
      environment,
      timestamp: Date.now(),
      ...(taskId !== undefined && { taskId }),
      ...(parameters !== undefined && { parameters }),
      metadata: { skipReason: reason }
    };

    await this.publishBuildEvent(event);
  }

  async publishBuildCancelled(
    jobName: string,
    serviceName: string,
    commitHash: string,
    environment: string,
    buildNumber?: number,
    reason?: string
  ): Promise<void> {
    const event: BuildEvent = {
      eventType: 'build_cancelled',
      jobName,
      serviceName,
      commitHash,
      environment,
      timestamp: Date.now(),
      ...(buildNumber !== undefined && { buildNumber }),
      metadata: { cancelReason: reason }
    };

    await this.publishBuildEvent(event);
  }

  async healthCheck(): Promise<boolean> {
    try {
      if (!this.isConnected) {
        return false;
      }

      // Try to get metadata from Kafka cluster
      const admin = this.kafka.admin();
      await admin.connect();
      await admin.listTopics();
      await admin.disconnect();
      
      return true;
    } catch (error) {
      logger.error('Kafka health check failed', { error });
      return false;
    }
  }

  // ============ TEST EVENT METHODS ============

  async publishTestEvent(event: TestEvent): Promise<void> {
    if (!this.isConnected) {
      throw new Error('Kafka producer is not connected');
    }

    try {
      const message: Message = {
        key: `${event.serviceName}-${event.testType}-${event.commitHash}`,
        value: JSON.stringify({
          ...event,
          publishedAt: Date.now(),
          version: '1.0'
        }),
        timestamp: event.timestamp.toString(),
        headers: {
          eventType: event.eventType,
          serviceName: event.serviceName,
          testType: event.testType
        }
      };

      await this.producer.send({
        topic: this.config.topic,
        messages: [message]
      });

      logger.info('Test event published', {
        eventType: event.eventType,
        serviceName: event.serviceName,
        testType: event.testType,
        taskId: event.taskId
      });
    } catch (error) {
      logger.error('Failed to publish test event', {
        error,
        eventType: event.eventType,
        serviceName: event.serviceName
      });
      throw error;
    }
  }

  async publishTestStarted(
    jobName: string,
    serviceName: string,
    testType: string,
    commitHash: string,
    environment: string,
    buildNumber?: number,
    taskId?: string
  ): Promise<void> {
    const event: TestEvent = {
      eventType: 'test_started',
      jobName,
      serviceName,
      testType,
      commitHash,
      environment,
      timestamp: Date.now(),
      ...(buildNumber !== undefined && { buildNumber }),
      ...(taskId !== undefined && { taskId })
    };

    await this.publishTestEvent(event);
  }

  async publishTestCompleted(
    serviceName: string,
    testType: string,
    commitHash: string,
    environment: string,
    passed: number,
    failed: number,
    skipped: number,
    duration: number,
    result: 'SUCCESS' | 'FAILURE',
    coverage?: number,
    reportUrl?: string,
    buildUrl?: string,
    taskId?: string,
    fromCache: boolean = false
  ): Promise<void> {
    const event: TestEvent = {
      eventType: 'test_completed',
      jobName: `${serviceName}-test-${testType}`,
      serviceName,
      testType,
      commitHash,
      environment,
      timestamp: Date.now(),
      duration,
      passed,
      failed,
      skipped,
      result,
      coverage,
      reportUrl,
      buildUrl,
      fromCache,
      ...(taskId !== undefined && { taskId })
    };

    await this.publishTestEvent(event);
  }

  async publishTestFailed(
    serviceName: string,
    testType: string,
    commitHash: string,
    environment: string,
    error: string,
    taskId?: string
  ): Promise<void> {
    const event: TestEvent = {
      eventType: 'test_failed',
      jobName: `${serviceName}-test-${testType}`,
      serviceName,
      testType,
      commitHash,
      environment,
      timestamp: Date.now(),
      error,
      ...(taskId !== undefined && { taskId })
    };

    await this.publishTestEvent(event);
  }

  async publishTestSkipped(
    serviceName: string,
    testType: string,
    commitHash: string,
    environment: string,
    reason: string,
    taskId?: string
  ): Promise<void> {
    const event: TestEvent = {
      eventType: 'test_skipped',
      jobName: `${serviceName}-test-${testType}`,
      serviceName,
      testType,
      commitHash,
      environment,
      timestamp: Date.now(),
      metadata: { skipReason: reason },
      ...(taskId !== undefined && { taskId })
    };

    await this.publishTestEvent(event);
  }
}
