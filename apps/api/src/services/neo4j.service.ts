import neo4j, { Driver, Session, Result } from 'neo4j-driver';
import { logger } from '../utils/logger.js';
import { getAdapterUrl } from '../config/env-adapter.js';

/**
 * Neo4j Service for CallistoAI
 * 
 * Manages connections to Neo4j graph database and provides
 * methods for interacting with the dependency graph
 */

export interface Neo4jConfig {
  uri: string;
  username: string;
  password: string;
  database?: string;
}

export interface ServiceNode {
  id: string;
  name: string;
  type: string;
  status: 'healthy' | 'degraded' | 'down';
  version?: string;
  repository?: string;
  lastBuildTime?: string;
  metadata?: Record<string, any>;
}

export interface DependencyEdge {
  from: string;
  to: string;
  type: 'depends_on' | 'uses' | 'calls' | 'deploys_to';
  metadata?: Record<string, any>;
}

export interface InstructionNode {
  id: string;
  type: 'build' | 'test' | 'deploy' | 'rollback';
  serviceName: string;
  instructions: string;
  conditions?: Record<string, any>;
  priority?: number;
  metadata?: Record<string, any>;
}

class Neo4jService {
  private driver: Driver | null = null;
  private config: Neo4jConfig;
  private isConnected: boolean = false;

  constructor() {
    this.config = {
      uri: getAdapterUrl('NEO4J_URI', 'bolt://localhost:7687', 'neo4j+s://remote-neo4j-url.com:7687'),
      username: process.env.NEO4J_USERNAME || 'neo4j',
      password: process.env.NEO4J_PASSWORD || 'callistoai123',
      database: process.env.NEO4J_DATABASE || 'neo4j',
    };
  }

  /**
   * Connect to Neo4j database
   */
  async connect(): Promise<void> {
    try {
      this.driver = neo4j.driver(
        this.config.uri,
        neo4j.auth.basic(this.config.username, this.config.password),
        {
          maxConnectionPoolSize: 50,
          connectionAcquisitionTimeout: 60000,
        }
      );

      // Verify connectivity
      await this.driver.verifyConnectivity();
      this.isConnected = true;
      logger.info('Neo4j driver connected successfully', { uri: this.config.uri });

      // Initialize schema and constraints
      await this.initializeSchema();
    } catch (error) {
      logger.error('Failed to connect to Neo4j', { error });
      throw error;
    }
  }

  /**
   * Disconnect from Neo4j
   */
  async disconnect(): Promise<void> {
    if (this.driver) {
      await this.driver.close();
      this.isConnected = false;
      logger.info('Neo4j driver disconnected');
    }
  }

  /**
   * Get a new session
   */
  private getSession(): Session {
    if (!this.driver || !this.isConnected) {
      throw new Error('Neo4j driver not connected. Call connect() first.');
    }
    return this.driver.session({ database: this.config.database });
  }

  /**
   * Initialize database schema and constraints
   */
  private async initializeSchema(): Promise<void> {
    const session = this.getSession();
    try {
      // Create constraints for uniqueness
      await session.run(`
        CREATE CONSTRAINT service_name_unique IF NOT EXISTS
        FOR (s:Service) REQUIRE s.name IS UNIQUE
      `);

      await session.run(`
        CREATE CONSTRAINT instruction_id_unique IF NOT EXISTS
        FOR (i:Instruction) REQUIRE i.id IS UNIQUE
      `);

      await session.run(`
        CREATE CONSTRAINT build_id_unique IF NOT EXISTS
        FOR (b:Build) REQUIRE b.id IS UNIQUE
      `);

      // Create indexes for performance
      await session.run(`
        CREATE INDEX service_status_idx IF NOT EXISTS
        FOR (s:Service) ON (s.status)
      `);

      await session.run(`
        CREATE INDEX instruction_type_idx IF NOT EXISTS
        FOR (i:Instruction) ON (i.type)
      `);

      logger.info('Neo4j schema initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Neo4j schema', { error });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Create or update a service node
   */
  async createOrUpdateService(service: ServiceNode): Promise<ServiceNode> {
    const session = this.getSession();
    try {
      const result = await session.run(
        `
        MERGE (s:Service {name: $name})
        SET s.id = $id,
            s.type = $type,
            s.status = $status,
            s.version = $version,
            s.repository = $repository,
            s.lastBuildTime = $lastBuildTime,
            s.metadata = $metadata,
            s.updatedAt = datetime()
        ON CREATE SET s.createdAt = datetime()
        RETURN s
        `,
        {
          id: service.id,
          name: service.name,
          type: service.type,
          status: service.status,
          version: service.version || null,
          repository: service.repository || null,
          lastBuildTime: service.lastBuildTime || null,
          metadata: JSON.stringify(service.metadata || {}),
        }
      );

      logger.info('Service node created/updated', { serviceName: service.name });
      return service;
    } catch (error) {
      logger.error('Failed to create/update service node', { error, service });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Create a dependency relationship between services
   */
  async createDependency(edge: DependencyEdge): Promise<void> {
    const session = this.getSession();
    try {
      await session.run(
        `
        MATCH (from:Service {name: $from})
        MATCH (to:Service {name: $to})
        MERGE (from)-[r:${edge.type.toUpperCase()}]->(to)
        SET r.metadata = $metadata,
            r.updatedAt = datetime()
        ON CREATE SET r.createdAt = datetime()
        `,
        {
          from: edge.from,
          to: edge.to,
          metadata: JSON.stringify(edge.metadata || {}),
        }
      );

      logger.info('Dependency created', { from: edge.from, to: edge.to, type: edge.type });
    } catch (error) {
      logger.error('Failed to create dependency', { error, edge });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Get all services with their dependencies
   */
  async getAllServicesWithDependencies(): Promise<{
    services: ServiceNode[];
    dependencies: DependencyEdge[];
  }> {
    const session = this.getSession();
    try {
      // Get all services
      const servicesResult = await session.run(`
        MATCH (s:Service)
        RETURN s
        ORDER BY s.name
      `);

      const services: ServiceNode[] = servicesResult.records.map((record) => {
        const node = record.get('s');
        return {
          id: node.properties.id,
          name: node.properties.name,
          type: node.properties.type,
          status: node.properties.status,
          version: node.properties.version,
          repository: node.properties.repository,
          lastBuildTime: node.properties.lastBuildTime,
          metadata: node.properties.metadata ? JSON.parse(node.properties.metadata) : {},
        };
      });

      // Get all dependencies
      const depsResult = await session.run(`
        MATCH (from:Service)-[r]->(to:Service)
        RETURN from.name as fromName, to.name as toName, type(r) as relType, r.metadata as metadata
      `);

      const dependencies: DependencyEdge[] = depsResult.records.map((record) => ({
        from: record.get('fromName'),
        to: record.get('toName'),
        type: record.get('relType').toLowerCase() as DependencyEdge['type'],
        metadata: record.get('metadata') ? JSON.parse(record.get('metadata')) : {},
      }));

      return { services, dependencies };
    } catch (error) {
      logger.error('Failed to get services with dependencies', { error });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Get service by name with all its relationships
   */
  async getServiceDetails(serviceName: string): Promise<{
    service: ServiceNode;
    dependencies: string[];
    dependents: string[];
  } | null> {
    const session = this.getSession();
    try {
      const result = await session.run(
        `
        MATCH (s:Service {name: $serviceName})
        OPTIONAL MATCH (s)-[:DEPENDS_ON|USES|CALLS]->(dep:Service)
        OPTIONAL MATCH (dependent:Service)-[:DEPENDS_ON|USES|CALLS]->(s)
        RETURN s, 
               collect(DISTINCT dep.name) as dependencies, 
               collect(DISTINCT dependent.name) as dependents
        `,
        { serviceName }
      );

      if (result.records.length === 0) {
        return null;
      }

      const record = result.records[0];
      const node = record!.get('s');
      const service: ServiceNode = {
        id: node.properties.id,
        name: node.properties.name,
        type: node.properties.type,
        status: node.properties.status,
        version: node.properties.version,
        repository: node.properties.repository,
        lastBuildTime: node.properties.lastBuildTime,
        metadata: node.properties.metadata ? JSON.parse(node.properties.metadata) : {},
      };

      return {
        service,
        dependencies: record!.get('dependencies').filter((d: string) => d !== null),
        dependents: record!.get('dependents').filter((d: string) => d !== null),
      };
    } catch (error) {
      logger.error('Failed to get service details', { error, serviceName });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Create or update an instruction node
   */
  async createOrUpdateInstruction(instruction: InstructionNode): Promise<InstructionNode> {
    const session = this.getSession();
    try {
      await session.run(
        `
        MERGE (i:Instruction {id: $id})
        SET i.type = $type,
            i.serviceName = $serviceName,
            i.instructions = $instructions,
            i.conditions = $conditions,
            i.priority = $priority,
            i.metadata = $metadata,
            i.updatedAt = datetime()
        ON CREATE SET i.createdAt = datetime()
        `,
        {
          id: instruction.id,
          type: instruction.type,
          serviceName: instruction.serviceName,
          instructions: instruction.instructions,
          conditions: JSON.stringify(instruction.conditions || {}),
          priority: instruction.priority || 0,
          metadata: JSON.stringify(instruction.metadata || {}),
        }
      );

      // Link instruction to service
      await session.run(
        `
        MATCH (i:Instruction {id: $instructionId})
        MATCH (s:Service {name: $serviceName})
        MERGE (s)-[r:HAS_INSTRUCTION]->(i)
        SET r.updatedAt = datetime()
        ON CREATE SET r.createdAt = datetime()
        `,
        {
          instructionId: instruction.id,
          serviceName: instruction.serviceName,
        }
      );

      logger.info('Instruction created/updated', { instructionId: instruction.id, serviceName: instruction.serviceName });
      return instruction;
    } catch (error) {
      logger.error('Failed to create/update instruction', { error, instruction });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Get instructions for a service
   */
  async getInstructionsForService(serviceName: string, type?: InstructionNode['type']): Promise<InstructionNode[]> {
    const session = this.getSession();
    try {
      const query = type
        ? `
          MATCH (s:Service {name: $serviceName})-[:HAS_INSTRUCTION]->(i:Instruction {type: $type})
          RETURN i
          ORDER BY i.priority DESC
        `
        : `
          MATCH (s:Service {name: $serviceName})-[:HAS_INSTRUCTION]->(i:Instruction)
          RETURN i
          ORDER BY i.priority DESC
        `;

      const result = await session.run(query, { serviceName, type });

      return result.records.map((record) => {
        const node = record.get('i');
        return {
          id: node.properties.id,
          type: node.properties.type,
          serviceName: node.properties.serviceName,
          instructions: node.properties.instructions,
          conditions: node.properties.conditions ? JSON.parse(node.properties.conditions) : {},
          priority: node.properties.priority,
          metadata: node.properties.metadata ? JSON.parse(node.properties.metadata) : {},
        };
      });
    } catch (error) {
      logger.error('Failed to get instructions for service', { error, serviceName, type });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Find circular dependencies
   */
  async findCircularDependencies(): Promise<string[][]> {
    const session = this.getSession();
    try {
      const result = await session.run(`
        MATCH path = (s:Service)-[:DEPENDS_ON*]->(s)
        RETURN [node in nodes(path) | node.name] as cycle
      `);

      return result.records.map((record) => record.get('cycle'));
    } catch (error) {
      logger.error('Failed to find circular dependencies', { error });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Get dependency depth for a service (how deep the dependency tree is)
   */
  async getDependencyDepth(serviceName: string): Promise<number> {
    const session = this.getSession();
    try {
      const result = await session.run(
        `
        MATCH path = (s:Service {name: $serviceName})-[:DEPENDS_ON*]->(dep:Service)
        RETURN max(length(path)) as depth
        `,
        { serviceName }
      );

      if (result.records.length === 0) {
        return 0;
      }

      return result!.records[0]!.get('depth') || 0;
    } catch (error) {
      logger.error('Failed to get dependency depth', { error, serviceName });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Get impact analysis - what services will be affected if this service changes
   */
  async getImpactAnalysis(serviceName: string): Promise<{
    directImpact: string[];
    transitiveImpact: string[];
    depth: number;
  }> {
    const session = this.getSession();
    try {
      const result = await session.run(
        `
        MATCH (s:Service {name: $serviceName})
        OPTIONAL MATCH (direct:Service)-[:DEPENDS_ON]->(s)
        OPTIONAL MATCH (transitive:Service)-[:DEPENDS_ON*2..]->(s)
        RETURN collect(DISTINCT direct.name) as directImpact,
               collect(DISTINCT transitive.name) as transitiveImpact
        `,
        { serviceName }
      );

      if (result.records.length === 0) {
        return { directImpact: [], transitiveImpact: [], depth: 0 };
      }

      const record = result.records[0]!;
      const directImpact = record.get('directImpact').filter((d: string) => d !== null);
      const transitiveImpact = record.get('transitiveImpact').filter((d: string) => d !== null);

      return {
        directImpact,
        transitiveImpact,
        depth: directImpact.length + transitiveImpact.length,
      };
    } catch (error) {
      logger.error('Failed to get impact analysis', { error, serviceName });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Execute custom Cypher query
   */
  async executeQuery<T = any>(query: string, params: Record<string, any> = {}): Promise<T[]> {
    const session = this.getSession();
    try {
      const result = await session.run(query, params);
      return result.records.map((record) => record.toObject() as T);
    } catch (error) {
      logger.error('Failed to execute custom query', { error, query });
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    if (!this.driver || !this.isConnected) {
      return false;
    }

    try {
      await this.driver.verifyConnectivity();
      return true;
    } catch (error) {
      logger.error('Neo4j health check failed', { error });
      return false;
    }
  }
}

// Export singleton instance
export const neo4jService = new Neo4jService();
