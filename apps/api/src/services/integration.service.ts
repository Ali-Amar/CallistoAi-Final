/**
 * Integration Service
 * Manages cloud provider integrations and stores them in Neo4j graph database
 * Handles integration lifecycle: create, update, delete, query
 */

import neo4j, { type Driver } from 'neo4j-driver';
import { v4 as uuidv4 } from 'uuid';
import Redis from 'ioredis';
import { logger } from '../utils/logger.js';
import { tavilyService, type CloudProviderInstruction, type IaCTemplate } from './tavily.service.js';

export interface Integration {
  id: string;
  userId: string;
  name: string;
  provider: string;
  type: 'documentation' | 'api' | 'cli' | 'iac';
  status: 'active' | 'inactive' | 'processing' | 'error';
  sourceUrl: string;
  description?: string;
  config?: Record<string, any>;
  instructions: CloudProviderInstruction[];
  iacTemplates: IaCTemplate[];
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationCreateInput {
  userId: string;
  name: string;
  provider: string;
  type: 'documentation' | 'api' | 'cli' | 'iac';
  sourceUrl: string;
  description?: string;
  config?: Record<string, any>;
}

export interface IntegrationUpdateInput {
  name?: string;
  status?: 'active' | 'inactive' | 'processing' | 'error';
  description?: string;
  config?: Record<string, any>;
}

export interface IntegrationQuery {
  userId?: string;
  provider?: string;
  type?: string;
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface IntegrationStats {
  total: number;
  byProvider: Record<string, number>;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
  recentIntegrations: Integration[];
}

class IntegrationService {
  private neo4j: Driver;
  private redis: Redis;
  private cachePrefix = 'integration:';
  private cacheTTL = 3600; // 1 hour

  constructor() {
    this.neo4j = neo4j.driver(
      process.env.NEO4J_URI || 'bolt://localhost:7687',
      neo4j.auth.basic(
        process.env.NEO4J_USERNAME || 'neo4j',
        process.env.NEO4J_PASSWORD || 'callistoai123'
      ),
      {
        maxConnectionPoolSize: 50,
        connectionAcquisitionTimeout: 60000,
      }
    );

    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0', 10),
    });
  }

  /**
   * Initialize database schema for integrations
   */
  async initializeSchema(): Promise<void> {
    const session = this.neo4j.session();
    try {
      // Create constraint for unique integration IDs
      await session.run(`
        CREATE CONSTRAINT integration_id_unique IF NOT EXISTS
        FOR (i:Integration) REQUIRE i.id IS UNIQUE
      `);

      // Create index for faster queries
      await session.run(`
        CREATE INDEX integration_user_idx IF NOT EXISTS
        FOR (i:Integration) ON (i.userId)
      `);

      await session.run(`
        CREATE INDEX integration_provider_idx IF NOT EXISTS
        FOR (i:Integration) ON (i.provider)
      `);

      await session.run(`
        CREATE INDEX integration_status_idx IF NOT EXISTS
        FOR (i:Integration) ON (i.status)
      `);

      logger.info('Integration schema initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize integration schema', { error });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Create a new integration
   */
  async createIntegration(input: IntegrationCreateInput): Promise<Integration> {
    const session = this.neo4j.session();
    try {
      const integrationId = uuidv4();
      const now = new Date().toISOString();

      // Create integration node in Neo4j
      const result = await session.run(
        `MERGE (u:User {id: $userId})
        CREATE (i:Integration {
          id: $id,
          userId: $userId,
          name: $name,
          provider: $provider,
          type: $type,
          status: 'processing',
          sourceUrl: $sourceUrl,
          description: $description,
          config: $config,
          instructions: '[]',
          iacTemplates: '[]',
          metadata: '{}',
          createdAt: $createdAt,
          updatedAt: $updatedAt
        })
        WITH i, u
        CREATE (u)-[:HAS_INTEGRATION]->(i)
        RETURN i`,
        {
          id: integrationId,
          userId: input.userId,
          name: input.name,
          provider: input.provider,
          type: input.type,
          sourceUrl: input.sourceUrl,
          description: input.description || '',
          config: JSON.stringify(input.config || {}),
          createdAt: now,
          updatedAt: now,
        }
      );

      const integration = this.mapNodeToIntegration(result.records[0]?.get('i'));

      // Process the integration asynchronously (don't await)
      this.processIntegration(integrationId, input.sourceUrl, input.type, input.provider).catch((error) => {
        logger.error('Integration processing failed', { integrationId, error });
      });

      logger.info('Integration created', { integrationId, userId: input.userId });

      return integration;
    } catch (error) {
      logger.error('Failed to create integration', { error, input });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Process integration - extract documentation and generate instructions
   */
  async processIntegration(
    integrationId: string,
    sourceUrl: string,
    type: string,
    providerHint?: string
  ): Promise<void> {
    const session = this.neo4j.session();
    try {
      logger.info('Processing integration', { integrationId, sourceUrl });

      // Resolve provider from URL as a best-effort fallback when caller metadata is unavailable.
      const provider = providerHint?.trim() || this.detectProvider(sourceUrl);

      // Extract instructions from documentation
      let instructions: CloudProviderInstruction[] = [];
      let iacTemplates: IaCTemplate[] = [];

      if (tavilyService.isConfigured()) {
        try {
          // Get instructions for common actions
          const actions = ['authentication', 'setup', 'deploy', 'configure'];
          for (const action of actions) {
            const actionInstructions = await tavilyService.analyzeDocumentationForInstructions(
              sourceUrl,
              action
            );
            instructions.push(...actionInstructions);
          }

          // Generate IaC templates for integration-managed infrastructure workflows.
          if (type === 'iac') {
            const terraformTemplate = await tavilyService.generateIaCTemplate(
              sourceUrl,
              'Managed Service',
              'terraform'
            );
            iacTemplates.push(terraformTemplate);

            const pulumiTemplate = await tavilyService.generateIaCTemplate(
              sourceUrl,
              'Managed Service',
              'pulumi'
            );
            iacTemplates.push(pulumiTemplate);
          }
        } catch (error) {
          logger.warn('Tavily processing failed, using fallback', { error });
          // Create basic instructions as fallback
          instructions = this.createFallbackInstructions(provider, sourceUrl);
        }
      } else {
        // Tavily not configured, use fallback
        instructions = this.createFallbackInstructions(provider, sourceUrl);
      }

      // Update integration with processed data
      await session.run(
        `MATCH (i:Integration {id: $id})
         SET i.instructions = $instructions,
             i.iacTemplates = $iacTemplates,
             i.status = 'active',
             i.updatedAt = $updatedAt
         RETURN i`,
        {
          id: integrationId,
          instructions: JSON.stringify(instructions),
          iacTemplates: JSON.stringify(iacTemplates),
          updatedAt: new Date().toISOString(),
        }
      );

      // Store instructions as separate nodes for graph queries
      for (const instruction of instructions) {
        await session.run(
          `MATCH (i:Integration {id: $integrationId})
           CREATE (inst:Instruction {
             id: $instructionId,
             provider: $provider,
             service: $service,
             action: $action,
             cliCommand: $cliCommand,
             apiEndpoint: $apiEndpoint,
             httpMethod: $httpMethod,
             description: $description
           })
           CREATE (i)-[:HAS_INSTRUCTION]->(inst)`,
          {
            integrationId,
            instructionId: uuidv4(),
            provider: instruction.provider,
            service: instruction.service,
            action: instruction.action,
            cliCommand: instruction.cliCommand || '',
            apiEndpoint: instruction.apiEndpoint || '',
            httpMethod: instruction.httpMethod || '',
            description: instruction.description,
          }
        );
      }

      // Invalidate cache
      await this.redis.del(`${this.cachePrefix}${integrationId}`);

      logger.info('Integration processed successfully', { integrationId, instructionsCount: instructions.length });
    } catch (error) {
      // Mark integration as errored
      await session.run(
        `MATCH (i:Integration {id: $id})
         SET i.status = 'error',
             i.metadata = $metadata,
             i.updatedAt = $updatedAt`,
        {
          id: integrationId,
          metadata: JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
          updatedAt: new Date().toISOString(),
        }
      );
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Create fallback instructions when Tavily is not available
   */
  private createFallbackInstructions(provider: string, sourceUrl: string): CloudProviderInstruction[] {
    return [
      {
        provider,
        service: 'Runtime Integration',
        action: 'authentication',
        description: `Review ${sourceUrl} and authenticate using the provider's recommended API or CLI flow.`,
      },
      {
        provider,
        service: 'Runtime Integration',
        action: 'deploy',
        description: `Use integration-specific deployment instructions discovered from ${sourceUrl}.`,
      },
    ];
  }

  /**
   * Get integration by ID
   */
  async getIntegrationById(integrationId: string): Promise<Integration | null> {
    // Check cache first
    const cached = await this.redis.get(`${this.cachePrefix}${integrationId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    const session = this.neo4j.session();
    try {
      const result = await session.run(
        `MATCH (i:Integration {id: $id}) RETURN i`,
        { id: integrationId }
      );

      if (result.records.length === 0) {
        return null;
      }

      const integration = this.mapNodeToIntegration(result.records[0]!.get('i'));

      // Cache the result
      await this.redis.setex(`${this.cachePrefix}${integrationId}`, this.cacheTTL, JSON.stringify(integration));

      return integration;
    } finally {
      await session.close();
    }
  }

  /**
   * Query integrations with filters
   */
  async queryIntegrations(query: IntegrationQuery): Promise<{ integrations: Integration[]; total: number }> {
    const session = this.neo4j.session();
    try {
      let whereClause = '';
      // Ensure limit and offset are integers
      const limit = Math.floor(query.limit || 20);
      const offset = Math.floor(query.offset || 0);
      
      const params: Record<string, any> = {
        limit,
        offset,
      };

      const conditions: string[] = [];

      if (query.userId) {
        conditions.push('i.userId = $userId');
        params.userId = query.userId;
      }
      if (query.provider) {
        conditions.push('i.provider = $provider');
        params.provider = query.provider;
      }
      if (query.type) {
        conditions.push('i.type = $type');
        params.type = query.type;
      }
      if (query.status) {
        conditions.push('i.status = $status');
        params.status = query.status;
      }
      if (query.search) {
        conditions.push('(i.name CONTAINS $search OR i.description CONTAINS $search)');
        params.search = query.search;
      }

      if (conditions.length > 0) {
        whereClause = `WHERE ${conditions.join(' AND ')}`;
      }

      // Get total count
      const countResult = await session.run(
        `MATCH (i:Integration) ${whereClause} RETURN count(i) as total`,
        params
      );
      const total = countResult.records[0]?.get('total')?.toNumber() || 0;

      // Get integrations
      const result = await session.run(
        `MATCH (i:Integration) ${whereClause}
         RETURN i
         ORDER BY i.createdAt DESC
         SKIP $offset
         LIMIT $limit`,
        params
      );

      const integrations = result.records.map((record) => this.mapNodeToIntegration(record.get('i')));

      return { integrations, total };
    } finally {
      await session.close();
    }
  }

  /**
   * Get user's integrations
   */
  async getUserIntegrations(userId: string): Promise<Integration[]> {
    const { integrations } = await this.queryIntegrations({ userId });
    return integrations;
  }

  /**
   * Update integration
   */
  async updateIntegration(integrationId: string, update: IntegrationUpdateInput): Promise<Integration> {
    const session = this.neo4j.session();
    try {
      const setClauses: string[] = ['i.updatedAt = $updatedAt'];
      const params: Record<string, any> = {
        id: integrationId,
        updatedAt: new Date().toISOString(),
      };

      if (update.name) {
        setClauses.push('i.name = $name');
        params.name = update.name;
      }
      if (update.status) {
        setClauses.push('i.status = $status');
        params.status = update.status;
      }
      if (update.description !== undefined) {
        setClauses.push('i.description = $description');
        params.description = update.description;
      }
      if (update.config) {
        setClauses.push('i.config = $config');
        params.config = JSON.stringify(update.config);
      }

      const result = await session.run(
        `MATCH (i:Integration {id: $id})
         SET ${setClauses.join(', ')}
         RETURN i`,
        params
      );

      if (result.records.length === 0) {
        throw new Error('Integration not found');
      }

      // Invalidate cache
      await this.redis.del(`${this.cachePrefix}${integrationId}`);

      return this.mapNodeToIntegration(result.records[0]!.get('i'));
    } finally {
      await session.close();
    }
  }

  /**
   * Delete integration
   */
  async deleteIntegration(integrationId: string): Promise<void> {
    const session = this.neo4j.session();
    try {
      await session.run(
        `MATCH (i:Integration {id: $id})
         OPTIONAL MATCH (i)-[r]-()
         DELETE r, i`,
        { id: integrationId }
      );

      // Invalidate cache
      await this.redis.del(`${this.cachePrefix}${integrationId}`);

      logger.info('Integration deleted', { integrationId });
    } finally {
      await session.close();
    }
  }

  /**
   * Get integration statistics for a user
   */
  async getIntegrationStats(userId?: string): Promise<IntegrationStats> {
    const session = this.neo4j.session();
    try {
      const whereClause = userId ? 'WHERE i.userId = $userId' : '';
      const params = userId ? { userId } : {};

      // Get total count
      const totalResult = await session.run(
        `MATCH (i:Integration) ${whereClause} RETURN count(i) as total`,
        params
      );
      const total = totalResult.records[0]?.get('total')?.toNumber() || 0;

      // Get counts by provider
      const providerResult = await session.run(
        `MATCH (i:Integration) ${whereClause}
         RETURN i.provider as provider, count(i) as count`,
        params
      );
      const byProvider: Record<string, number> = {};
      providerResult.records.forEach((record) => {
        byProvider[record.get('provider')] = record.get('count').toNumber();
      });

      // Get counts by type
      const typeResult = await session.run(
        `MATCH (i:Integration) ${whereClause}
         RETURN i.type as type, count(i) as count`,
        params
      );
      const byType: Record<string, number> = {};
      typeResult.records.forEach((record) => {
        byType[record.get('type')] = record.get('count').toNumber();
      });

      // Get counts by status
      const statusResult = await session.run(
        `MATCH (i:Integration) ${whereClause}
         RETURN i.status as status, count(i) as count`,
        params
      );
      const byStatus: Record<string, number> = {};
      statusResult.records.forEach((record) => {
        byStatus[record.get('status')] = record.get('count').toNumber();
      });

      // Get recent integrations
      const recentResult = await session.run(
        `MATCH (i:Integration) ${whereClause}
         RETURN i
         ORDER BY i.createdAt DESC
         LIMIT 5`,
        params
      );
      const recentIntegrations = recentResult.records.map((record) =>
        this.mapNodeToIntegration(record.get('i'))
      );

      return {
        total,
        byProvider,
        byType,
        byStatus,
        recentIntegrations,
      };
    } finally {
      await session.close();
    }
  }

  /**
   * Get instructions for an integration
   */
  async getIntegrationInstructions(integrationId: string): Promise<CloudProviderInstruction[]> {
    const integration = await this.getIntegrationById(integrationId);
    if (!integration) {
      throw new Error('Integration not found');
    }
    return integration.instructions;
  }

  /**
   * Get IaC templates for an integration
   */
  async getIntegrationIaCTemplates(integrationId: string): Promise<IaCTemplate[]> {
    const integration = await this.getIntegrationById(integrationId);
    if (!integration) {
      throw new Error('Integration not found');
    }
    return integration.iacTemplates;
  }

  /**
   * Detect cloud provider from URL
   */
  private detectProvider(url: string): string {
    try {
      const hostname = new URL(url).hostname.toLowerCase();
      const normalized = hostname.replace(/^www\./, '');
      const firstSegment = normalized.split('.')[0];
      return firstSegment || 'custom';
    } catch {
      return 'custom';
    }
  }

  /**
   * Map Neo4j node to Integration object
   */
  private mapNodeToIntegration(node: any): Integration {
    const props = node.properties;
    return {
      id: props.id,
      userId: props.userId,
      name: props.name,
      provider: props.provider,
      type: props.type,
      status: props.status,
      sourceUrl: props.sourceUrl,
      description: props.description,
      config: typeof props.config === 'string' ? JSON.parse(props.config) : props.config,
      instructions: typeof props.instructions === 'string' ? JSON.parse(props.instructions) : props.instructions || [],
      iacTemplates: typeof props.iacTemplates === 'string' ? JSON.parse(props.iacTemplates) : props.iacTemplates || [],
      metadata: typeof props.metadata === 'string' ? JSON.parse(props.metadata) : props.metadata,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
    };
  }

  /**
   * Close connections
   */
  async close(): Promise<void> {
    await this.neo4j.close();
    await this.redis.quit();
  }
}

export const integrationService = new IntegrationService();
export default IntegrationService;
