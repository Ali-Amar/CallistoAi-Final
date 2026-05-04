/**
 * Simple Deploy Worker for CallistoAI
 * 
 * Kafka consumer that processes deployment tasks
 * Publishes deployment status events back to Kafka
 */

import { Kafka, Consumer, EachMessagePayload } from 'kafkajs';
import { logger } from '../utils/logger.js';
import { KafkaPublisher } from '../kafka/KafkaPublisher.js';

export interface SimpleDeployWorkerConfig {
  kafkaBrokers: string[];
  groupId: string;
  deployTopic: string;
  resultTopic: string;
}

export class DeployWorkerSimple {
  private kafka: Kafka;
  private consumer: Consumer;
  private kafkaPublisher: KafkaPublisher;
  private config: SimpleDeployWorkerConfig;
  private isRunning: boolean = false;

  constructor(
    config: SimpleDeployWorkerConfig,
    kafkaPublisher: KafkaPublisher
  ) {
    this.config = config;
    this.kafkaPublisher = kafkaPublisher;

    this.kafka = new Kafka({
      clientId: 'deploy-worker-simple',
      brokers: config.kafkaBrokers,
      retry: {
        initialRetryTime: 100,
        retries: 8,
        maxRetryTime: 30000,
        multiplier: 2,
      }
    });

    this.consumer = this.kafka.consumer({ 
      groupId: config.groupId,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
    });
  }

  async start(): Promise<void> {
    try {
      logger.info('Connecting Deploy Worker consumer...');
      await this.consumer.connect();
      logger.info('Deploy Worker consumer connected');

      logger.info(`Subscribing to topic: ${this.config.deployTopic}`);
      await this.consumer.subscribe({
        topic: this.config.deployTopic,
        fromBeginning: false,
      });

      this.isRunning = true;

      logger.info('Deploy Worker starting message consumption...');
      await this.consumer.run({
        eachMessage: async (payload: EachMessagePayload) => {
          await this.handleDeployTask(payload);
        },
      });
    } catch (error) {
      logger.error('Deploy Worker failed to start', { error });
      throw error;
    }
  }

  private async handleDeployTask(payload: EachMessagePayload): Promise<void> {
    try {
      const message = payload.message;
      if (!message.value) {
        logger.warn('Received empty deploy task message');
        return;
      }

      const deployTask = JSON.parse(message.value.toString());
      logger.info(`Deploy Worker received task: ${deployTask.taskId}`, { 
        serviceName: deployTask.serviceName,
        environment: deployTask.environment,
        platform: deployTask.platform,
      });

      // Process the deployment
      const startTime = Date.now();
      let success = true;
      let error = null;

      try {
        // Simulate deployment processing
        logger.info(`Processing deployment for ${deployTask.serviceName}...`);
        
        // In a real implementation, this would:
        // 1. Download the service image
        // 2. Deploy to the target platform (Kubernetes, Docker, Cloud Run, etc.)
        // 3. Run health checks
        // 4. Verify deployment success
        
        // For now, we'll simulate a successful deployment
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        logger.info(`Deployment completed successfully for ${deployTask.serviceName}`);
      } catch (deployError) {
        success = false;
        error = deployError instanceof Error ? deployError.message : String(deployError);
        logger.error(`Deployment failed for ${deployTask.serviceName}`, { error });
      }

      const duration = Date.now() - startTime;

      // Publish deployment result
      const deployResult = {
        taskId: deployTask.taskId,
        eventType: success ? 'deploy_completed' : 'deploy_failed' as const,
        serviceName: deployTask.serviceName,
        version: deployTask.version,
        environment: deployTask.environment,
        platform: deployTask.platform,
        timestamp: Date.now(),
        duration,
        result: success ? 'SUCCESS' : 'FAILURE',
        buildUrl: `https://jenkins.local/job/${deployTask.serviceName}-deploy/${deployTask.taskId}`,
        error: error || undefined,
      };

      try {
        // Publish using the Kafka publisher's send method
        await this.kafkaPublisher['producer'].send({
          topic: this.config.resultTopic,
          messages: [
            {
              key: deployTask.taskId,
              value: JSON.stringify(deployResult),
              headers: {
                'content-type': 'application/json',
                'source': 'callisto-deploy-worker',
                'service': deployTask.serviceName,
                'environment': deployTask.environment,
              },
            },
          ],
        });

        logger.info(`Deployment result published for task ${deployTask.taskId}`, { 
          result: deployResult.result,
          duration,
        });
      } catch (publishError) {
        logger.error(`Failed to publish deployment result for ${deployTask.taskId}`, { error: publishError });
      }
    } catch (error) {
      logger.error('Error handling deploy task', { error });
    }
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    try {
      logger.info('Stopping Deploy Worker...');
      await this.consumer.disconnect();
      logger.info('Deploy Worker stopped');
    } catch (error) {
      logger.error('Error stopping Deploy Worker', { error });
    }
  }
}

export default DeployWorkerSimple;
