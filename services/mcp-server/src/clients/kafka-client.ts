import { Kafka, Producer, Consumer, Admin } from 'kafkajs';
import { logger } from '../utils/logger.js';

/**
 * Kafka Client Wrapper for MCP Server
 * Wraps Kafka operations for task publishing and monitoring
 */

export interface KafkaConfig {
  brokers: string[];
  clientId: string;
  topics: {
    buildTask: string;
    testTask: string;
    buildEvents: string;
  };
}

export interface BuildTask {
  taskId: string;
  service: string;
  branch: string;
  environment: 'development' | 'staging' | 'production';
  parameters?: Record<string, string>;
  timestamp: number;
}

export interface TestTask {
  taskId: string;
  service: string;
  testType: 'unit' | 'integration' | 'e2e';
  branch: string;
  timestamp: number;
}

export class KafkaClient {
  private kafka: Kafka;
  private producer: Producer | null = null;
  private admin: Admin;
  private config: KafkaConfig;

  constructor(config: KafkaConfig) {
    this.config = config;
    this.kafka = new Kafka({
      clientId: config.clientId,
      brokers: config.brokers,
      retry: {
        initialRetryTime: 100,
        retries: 8
      }
    });

    this.admin = this.kafka.admin();
  }

  async connect(): Promise<void> {
    try {
      this.producer = this.kafka.producer();
      await this.producer.connect();
      await this.admin.connect();
      logger.info('Connected to Kafka');
    } catch (error: any) {
      logger.error('Failed to connect to Kafka:', error.message);
      throw new Error(`Kafka connection failed: ${error.message}`);
    }
  }

  async publishBuildTask(task: BuildTask): Promise<void> {
    if (!this.producer) {
      throw new Error('Kafka producer not initialized. Call connect() first.');
    }

    try {
      const workerTask = {
        ...task,
        serviceName: task.service,
        commitHash: task.branch,
        source: 'mcp-server'
      };

      await this.producer.send({
        topic: this.config.topics.buildTask,
        messages: [
          {
            key: task.taskId,
            value: JSON.stringify(workerTask),
            headers: {
              'service': task.service || 'unknown',
              'environment': task.environment || 'development'
            }
          }
        ]
      });

      logger.info(`Published build task: ${task.taskId} for ${task.service}`);
    } catch (error: any) {
      logger.error(`Failed to publish build task ${task.taskId}:`, error.message);
      throw new Error(`Failed to publish build task: ${error.message}`);
    }
  }

  async publishTestTask(task: TestTask): Promise<void> {
    if (!this.producer) {
      throw new Error('Kafka producer not initialized. Call connect() first.');
    }

    try {
      const workerTask = {
        ...task,
        serviceName: task.service,
        commitHash: task.branch,
        source: 'mcp-server'
      };

      await this.producer.send({
        topic: this.config.topics.testTask,
        messages: [
          {
            key: task.taskId,
            value: JSON.stringify(workerTask),
            headers: {
              'service': task.service,
              'testType': task.testType
            }
          }
        ]
      });

      logger.info(`Published test task: ${task.taskId} for ${task.service}`);
    } catch (error: any) {
      logger.error(`Failed to publish test task ${task.taskId}:`, error.message);
      throw new Error(`Failed to publish test task: ${error.message}`);
    }
  }

  async getQueueDepth(topic: string): Promise<number> {
    try {
      // Get topic metadata for lag calculation
      const topicMetadata = await this.admin.fetchTopicMetadata({ topics: [topic] });
      
      // Simplified queue depth - return partition count as proxy
      return topicMetadata.topics[0]?.partitions.length || 0;
    } catch (error: any) {
      logger.error(`Failed to get queue depth for ${topic}:`, error.message);
      throw new Error(`Failed to get queue depth: ${error.message}`);
    }
  }

  async listTopics(): Promise<string[]> {
    try {
      const topics = await this.admin.listTopics();
      return topics;
    } catch (error: any) {
      logger.error('Failed to list topics:', error.message);
      throw new Error(`Failed to list topics: ${error.message}`);
    }
  }

  async getConsumerGroups(): Promise<{ groupId: string; members: number }[]> {
    try {
      const groups = await this.admin.listGroups();
      return groups.groups.map(group => ({
        groupId: group.groupId,
        members: 0 // Member count not available in basic list
      }));
    } catch (error: any) {
      logger.error('Failed to get consumer groups:', error.message);
      throw new Error(`Failed to get consumer groups: ${error.message}`);
    }
  }

  async close(): Promise<void> {
    try {
      if (this.producer) {
        await this.producer.disconnect();
        this.producer = null;
      }
      await this.admin.disconnect();
      logger.info('Kafka connection closed');
    } catch (error: any) {
      logger.error('Failed to close Kafka connection:', error.message);
    }
  }
}

export function createKafkaClient(config: KafkaConfig): KafkaClient {
  return new KafkaClient(config);
}
