/**
 * Integration Worker
 * Processes integration tasks - documentation crawling, instruction extraction
 */

import { Consumer, Kafka } from 'kafkajs';
import { KafkaPublisher } from '../kafka/KafkaPublisher.js';
import { AuditLogger } from '../audit/AuditLogger.js';
import { CacheClient } from '../cache/CacheClient.js';
import { WorkerConfig } from '../config/config.js';
import { logger } from '../utils/logger.js';
import axios from 'axios';

export interface IntegrationTaskEvent {
  taskId: string;
  integrationId: string;
  action: 'process' | 'reprocess' | 'delete' | 'crawl';
  sourceUrl: string;
  provider: string;
  type: 'documentation' | 'api' | 'cli' | 'iac';
  userId: string;
  metadata?: Record<string, any>;
  timestamp: number;
}

export interface ProcessedInstruction {
  provider: string;
  service: string;
  action: string;
  cliCommand?: string;
  apiEndpoint?: string;
  httpMethod?: string;
  description: string;
}

export interface IaCTemplate {
  provider: string;
  format: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
  content: string;
  resources: string[];
}

export class IntegrationWorker {
  private config: WorkerConfig;
  private kafkaPublisher: KafkaPublisher;
  private auditLogger: AuditLogger;
  private cacheClient: CacheClient;
  private kafka: Kafka;
  private consumer: Consumer;
  private isRunning: boolean = false;
  private activeTasks: Map<string, { taskId: string; startTime: number }> = new Map();
  private processedTasks: number = 0;
  private failedTasks: number = 0;
  private tavilyApiKey: string;
  private apiBaseUrl: string;

  constructor(config: WorkerConfig) {
    this.config = config;
    this.tavilyApiKey = process.env.TAVILY_API_KEY || '';
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';

    // Initialize Kafka publisher for integration events
    this.kafkaPublisher = new KafkaPublisher({
      brokers: config.kafka.brokers,
      clientId: `${config.kafka.clientId}-integrations`,
      topic: 'integration_events',
      retryOptions: config.kafka.retryOptions,
    });

    // Initialize audit logger
    this.auditLogger = new AuditLogger(config.audit);

    // Initialize cache client
    this.cacheClient = new CacheClient(config.redis);

    // Initialize Kafka consumer
    this.kafka = new Kafka({
      clientId: `${config.kafka.clientId}-integrations`,
      brokers: config.kafka.brokers,
      retry: config.kafka.retryOptions,
    });

    this.consumer = this.kafka.consumer({
      groupId: 'integration-worker-group',
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
    });
  }

  /**
   * Start the integration worker
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Integration worker is already running');
      return;
    }

    try {
      logger.info('Starting Integration Worker...');

      // Connect to Kafka
      await this.consumer.connect();
      await this.kafkaPublisher.connect();

      // Connect to cache
      await this.cacheClient.connect();

      // Subscribe to integration task topic
      await this.consumer.subscribe({
        topic: 'integration_tasks',
        fromBeginning: false,
      });

      this.isRunning = true;

      // Start consuming messages
      await this.consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          try {
            const task = JSON.parse(message.value?.toString() || '{}') as IntegrationTaskEvent;
            await this.processTask(task);
          } catch (error) {
            logger.error('Error processing integration message', { error, partition });
          }
        },
      });

      logger.info('Integration Worker started successfully');
    } catch (error) {
      logger.error('Failed to start Integration Worker', { error });
      throw error;
    }
  }

  /**
   * Stop the integration worker
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    try {
      logger.info('Stopping Integration Worker...');

      await this.consumer.disconnect();
      await this.kafkaPublisher.disconnect();
      await this.cacheClient.disconnect();

      this.isRunning = false;
      logger.info('Integration Worker stopped');
    } catch (error) {
      logger.error('Error stopping Integration Worker', { error });
    }
  }

  /**
   * Process an integration task
   */
  private async processTask(task: IntegrationTaskEvent): Promise<void> {
    const startTime = Date.now();
    this.activeTasks.set(task.taskId, { taskId: task.taskId, startTime });

    logger.info('Processing integration task', {
      taskId: task.taskId,
      action: task.action,
      integrationId: task.integrationId,
    });

    try {
      switch (task.action) {
        case 'process':
        case 'reprocess':
          await this.processDocumentation(task);
          break;
        case 'crawl':
          await this.crawlDocumentation(task);
          break;
        case 'delete':
          await this.deleteIntegration(task);
          break;
        default:
          logger.warn('Unknown integration action', { action: task.action });
      }

      this.processedTasks++;

      // Publish success event
      await this.kafkaPublisher.publish({
        type: 'integration_completed',
        taskId: task.taskId,
        integrationId: task.integrationId,
        status: 'success',
        duration: Date.now() - startTime,
        timestamp: Date.now(),
      });

      // Log audit
      await this.auditLogger.log({
        action: `integration_${task.action}`,
        resource: 'integration',
        resourceId: task.integrationId,
        status: 'success',
        metadata: {
          taskId: task.taskId,
          provider: task.provider,
          duration: Date.now() - startTime,
        },
      });
    } catch (error) {
      this.failedTasks++;
      logger.error('Integration task failed', { taskId: task.taskId, error });

      // Publish failure event
      await this.kafkaPublisher.publish({
        type: 'integration_failed',
        taskId: task.taskId,
        integrationId: task.integrationId,
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      });

      // Update integration status to error
      await this.updateIntegrationStatus(task.integrationId, 'error', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      this.activeTasks.delete(task.taskId);
    }
  }

  /**
   * Process documentation and extract instructions
   */
  private async processDocumentation(task: IntegrationTaskEvent): Promise<void> {
    logger.info('Processing documentation', { url: task.sourceUrl, provider: task.provider });

    // Extract documentation content using Tavily API
    const docContent = await this.extractDocContent(task.sourceUrl);

    // Extract CLI commands
    const cliCommands = this.extractCliCommands(task.provider, docContent);

    // Extract API endpoints
    const apiEndpoints = this.extractApiEndpoints(docContent);

    // Create instructions
    const instructions: ProcessedInstruction[] = [];

    cliCommands.forEach((cmd) => {
      instructions.push({
        provider: task.provider,
        service: this.extractServiceName(docContent),
        action: this.inferAction(cmd),
        cliCommand: cmd,
        description: `CLI command for ${task.provider}`,
      });
    });

    apiEndpoints.forEach((endpoint) => {
      instructions.push({
        provider: task.provider,
        service: this.extractServiceName(docContent),
        action: this.inferAction(endpoint.url),
        apiEndpoint: endpoint.url,
        httpMethod: endpoint.method,
        description: `API endpoint for ${task.provider}`,
      });
    });

    // Generate IaC templates
    const iacTemplates = await this.generateIaCTemplates(task);

    // Update integration with processed data
    await this.updateIntegration(task.integrationId, {
      instructions,
      iacTemplates,
      status: 'active',
    });

    // Store instructions in graph database for future queries
    await this.storeInstructionsInGraph(task.integrationId, instructions);

    logger.info('Documentation processed', {
      integrationId: task.integrationId,
      instructionsCount: instructions.length,
      templatesCount: iacTemplates.length,
    });
  }

  /**
   * Crawl documentation site for comprehensive instructions
   */
  private async crawlDocumentation(task: IntegrationTaskEvent): Promise<void> {
    logger.info('Crawling documentation', { url: task.sourceUrl });

    if (!this.tavilyApiKey) {
      throw new Error('Tavily API key not configured');
    }

    // Use Tavily search to find related documentation
    const relatedDocs = await this.searchRelatedDocs(task.sourceUrl, task.provider);

    const allInstructions: ProcessedInstruction[] = [];

    // Process each related documentation page
    for (const docUrl of relatedDocs.slice(0, 10)) {
      try {
        const content = await this.extractDocContent(docUrl);
        const cliCommands = this.extractCliCommands(task.provider, content);

        cliCommands.forEach((cmd) => {
          allInstructions.push({
            provider: task.provider,
            service: this.extractServiceName(content),
            action: this.inferAction(cmd),
            cliCommand: cmd,
            description: `CLI command from ${docUrl}`,
          });
        });
      } catch (error) {
        logger.warn('Failed to process related doc', { docUrl, error });
      }
    }

    // Update integration
    await this.updateIntegration(task.integrationId, {
      instructions: allInstructions,
      status: 'active',
      metadata: { crawledPages: relatedDocs.length },
    });
  }

  /**
   * Delete integration data
   */
  private async deleteIntegration(task: IntegrationTaskEvent): Promise<void> {
    logger.info('Deleting integration', { integrationId: task.integrationId });

    // Remove from cache
    await this.cacheClient.del(`integration:${task.integrationId}`);

    // The actual deletion is handled by the API
    logger.info('Integration cleanup completed', { integrationId: task.integrationId });
  }

  /**
   * Extract documentation content using Tavily API
   */
  private async extractDocContent(url: string): Promise<string> {
    if (!this.tavilyApiKey) {
      // Fallback: basic fetch
      const response = await axios.get(url, { timeout: 30000 });
      return typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
    }

    try {
      const response = await axios.post(
        'https://api.tavily.com/extract',
        {
          urls: [url],
          include_raw_content: true,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.tavilyApiKey}`,
          },
          timeout: 60000,
        }
      );

      return response.data.results?.[0]?.raw_content || '';
    } catch (error) {
      logger.warn('Tavily extract failed, using basic fetch', { url, error });
      const response = await axios.get(url, { timeout: 30000 });
      return typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
    }
  }

  /**
   * Search for related documentation
   */
  private async searchRelatedDocs(baseUrl: string, provider: string): Promise<string[]> {
    if (!this.tavilyApiKey) {
      return [baseUrl];
    }

    let includeDomains: string[] | undefined;
    try {
      const hostname = new URL(baseUrl).hostname;
      includeDomains = hostname ? [hostname] : undefined;
    } catch {
      includeDomains = undefined;
    }

    try {
      const response = await axios.post(
        'https://api.tavily.com/search',
        {
          query: `${provider} documentation setup deploy`,
          search_depth: 'advanced',
          max_results: 10,
          include_domains: includeDomains,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.tavilyApiKey}`,
          },
          timeout: 60000,
        }
      );

      return response.data.results?.map((r: any) => r.url) || [baseUrl];
    } catch (error) {
      logger.warn('Search failed', { error });
      return [baseUrl];
    }
  }

  /**
   * Extract CLI commands from content
   */
  private extractCliCommands(_provider: string, content: string): string[] {
    const commands: string[] = [];
    const commandPatterns: RegExp[] = [
      /(?:^|\n)\s*([a-z][a-z0-9_-]*(?:\s+[a-z0-9_.:/=@-]+)+)\s*(?=\n|$)/gi,
      /`([^`]+)`/g,
      /\$\s*([^\n`]+)/g,
    ];

    commandPatterns.forEach((pattern) => {
      const matches = content.match(pattern);
      if (matches) {
        commands.push(...matches.map((m) => m.replace(/^[`$\s]+|[`\s]+$/g, '').trim()));
      }
    });

    // Also extract curl commands
    const curlMatches = content.match(/curl[^\n`]+/g);
    if (curlMatches) {
      commands.push(...curlMatches.map((m) => m.trim()));
    }

    return [...new Set(commands)];
  }

  /**
   * Extract API endpoints from content
   */
  private extractApiEndpoints(content: string): { url: string; method: string }[] {
    const endpoints: { url: string; method: string }[] = [];
    const urlPattern = /https?:\/\/[a-zA-Z0-9.-]+\/v\d+[^\s"'<>]+/g;
    const urls = content.match(urlPattern);

    if (urls) {
      urls.forEach((url) => {
        const method = this.inferHttpMethod(content, url);
        endpoints.push({ url, method });
      });
    }

    return endpoints;
  }

  /**
   * Infer HTTP method from context
   */
  private inferHttpMethod(content: string, url: string): string {
    const urlIndex = content.indexOf(url);
    const contextBefore = content.substring(Math.max(0, urlIndex - 200), urlIndex);

    if (contextBefore.toLowerCase().includes('post')) return 'POST';
    if (contextBefore.toLowerCase().includes('put')) return 'PUT';
    if (contextBefore.toLowerCase().includes('delete')) return 'DELETE';
    if (contextBefore.toLowerCase().includes('patch')) return 'PATCH';
    return 'GET';
  }

  /**
   * Extract service name from content
   */
  private extractServiceName(content: string): string {
    const patterns = [
      /Cloud\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/,
      /Amazon\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/,
      /Azure\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/,
    ];

    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match?.[1]) return match[1];
    }
    return 'unknown';
  }

  /**
   * Infer action from command
   */
  private inferAction(command: string): string {
    const cmd = command.toLowerCase();
    if (cmd.includes('login') || cmd.includes('auth')) return 'authentication';
    if (cmd.includes('deploy')) return 'deploy';
    if (cmd.includes('delete') || cmd.includes('remove')) return 'delete';
    if (cmd.includes('create') || cmd.includes('init')) return 'create';
    if (cmd.includes('update') || cmd.includes('set')) return 'configure';
    if (cmd.includes('list') || cmd.includes('get') || cmd.includes('describe')) return 'list';
    return 'other';
  }

  /**
   * Generate IaC templates based on task
   */
  private async generateIaCTemplates(task: IntegrationTaskEvent): Promise<IaCTemplate[]> {
    const templates: IaCTemplate[] = [];

    if (task.type === 'iac') {
      templates.push({
        provider: task.provider,
        format: 'terraform',
        content: this.getGenericTerraformTemplate(task.provider),
        resources: ['service_resource'],
      });

      templates.push({
        provider: task.provider,
        format: 'pulumi',
        content: this.getPulumiTemplate(task.provider),
        resources: ['service_resource'],
      });
    }

    return templates;
  }

  /**
   * Get generic Terraform template
   */
  private getGenericTerraformTemplate(provider: string): string {
    return `terraform {
  required_version = ">= 1.0"
}

variable "provider_name" {
  type    = string
  default = "${provider}"
}

variable "service_name" {
  type = string
}

variable "container_image" {
  type = string
}

resource "null_resource" "deployment_plan" {
  triggers = {
    provider_name   = var.provider_name
    service_name    = var.service_name
    container_image = var.container_image
  }
}

output "service_url" {
  value = "runtime-generated"
}`;
  }

  /**
   * Get Pulumi template
   */
  private getPulumiTemplate(provider: string): string {
    return `import * as pulumi from "@pulumi/pulumi";

const config = new pulumi.Config();
const projectId = config.require("projectId");

// Add your ${provider.toUpperCase()} resource configuration here using the provider SDK package for your runtime integration.
`;
  }

  /**
   * Update integration via API
   */
  private async updateIntegration(
    integrationId: string,
    data: {
      instructions?: ProcessedInstruction[];
      iacTemplates?: IaCTemplate[];
      status?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<void> {
    // Store in cache for quick access
    if (data.instructions) {
      await this.cacheClient.set(
        `integration:${integrationId}:instructions`,
        JSON.stringify(data.instructions),
        3600
      );
    }

    if (data.iacTemplates) {
      await this.cacheClient.set(
        `integration:${integrationId}:templates`,
        JSON.stringify(data.iacTemplates),
        3600
      );
    }

    logger.info('Integration updated in cache', { integrationId });
  }

  /**
   * Update integration status
   */
  private async updateIntegrationStatus(
    integrationId: string,
    status: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.cacheClient.set(
      `integration:${integrationId}:status`,
      JSON.stringify({ status, metadata, updatedAt: new Date().toISOString() }),
      3600
    );
  }

  /**
   * Store instructions in graph database
   */
  private async storeInstructionsInGraph(
    integrationId: string,
    instructions: ProcessedInstruction[]
  ): Promise<void> {
    // This would call the API to store instructions
    // For now, we cache them
    await this.cacheClient.set(
      `integration:${integrationId}:graph`,
      JSON.stringify({ instructions, storedAt: new Date().toISOString() }),
      3600 * 24 // 24 hours
    );
  }

  /**
   * Get worker status
   */
  getStatus(): any {
    return {
      status: this.isRunning ? 'running' : 'stopped',
      activeTasks: this.activeTasks.size,
      processedTasks: this.processedTasks,
      failedTasks: this.failedTasks,
      tavilyConfigured: !!this.tavilyApiKey,
    };
  }
}
