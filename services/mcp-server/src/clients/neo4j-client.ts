import neo4j, { Driver, Session } from 'neo4j-driver';
import { logger } from '../utils/logger.js';

/**
 * Neo4j Client Wrapper for MCP Server
 * Wraps Neo4j operations for GraphRAG knowledge graph access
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
  status: string;
  version?: string;
  repository?: string;
  metadata?: Record<string, any>;
}

export interface DependencyEdge {
  from: string;
  to: string;
  type: string;
  metadata?: Record<string, any>;
}

export interface BuildInstruction {
  service: string;
  task: string;
  steps: string[];
  prerequisites?: string[];
  environment?: Record<string, any>;
}

export class Neo4jClient {
  private driver: Driver | null = null;
  private config: Neo4jConfig;
  private database: string;

  constructor(config: Neo4jConfig) {
    this.config = config;
    this.database = config.database || 'neo4j';
  }

  async connect(): Promise<void> {
    try {
      this.driver = neo4j.driver(
        this.config.uri,
        neo4j.auth.basic(this.config.username, this.config.password)
      );

      await this.driver.verifyConnectivity();
      logger.info('Connected to Neo4j database');
    } catch (error: any) {
      logger.error('Failed to connect to Neo4j:', error.message);
      throw new Error(`Neo4j connection failed: ${error.message}`);
    }
  }

  private getSession(): Session {
    if (!this.driver) {
      throw new Error('Neo4j driver not initialized. Call connect() first.');
    }
    return this.driver.session({ database: this.database });
  }

  async getBuildInstructions(service: string, task: string): Promise<BuildInstruction | null> {
    const session = this.getSession();
    try {
      const result = await session.run(
        `MATCH (s:Service {name: $service})-[:HAS_INSTRUCTION]->(i:Instruction {type: $task})
         RETURN i.steps as steps, i.prerequisites as prerequisites, i.environment as environment`,
        { service, task }
      );

      if (result.records.length === 0) {
        return null;
      }

      const record = result.records[0];
      if (!record) {
        return null;
      }
      
      return {
        service,
        task,
        steps: record.get('steps') || [],
        prerequisites: record.get('prerequisites') || [],
        environment: record.get('environment') || {}
      };
    } catch (error: any) {
      logger.error(`Failed to get build instructions for ${service}/${task}:`, error.message);
      throw new Error(`Failed to get build instructions: ${error.message}`);
    } finally {
      await session.close();
    }
  }

  async queryDependencyGraph(
    service: string, 
    direction: 'upstream' | 'downstream' | 'both', 
    depth: number = 3
  ): Promise<{ nodes: ServiceNode[]; edges: DependencyEdge[] }> {
    const session = this.getSession();
    try {
      let query = '';
      if (direction === 'upstream') {
        query = `MATCH path = (s:Service {name: $service})<-[:DEPENDS_ON*1..${depth}]-(dep:Service)
                 WITH s, dep, relationships(path) as rels
                 RETURN collect(DISTINCT {id: dep.id, name: dep.name, type: dep.type, status: dep.status}) as nodes,
                        collect(DISTINCT {from: startNode(rels[0]).name, to: endNode(rels[0]).name, type: 'depends_on'}) as edges`;
      } else if (direction === 'downstream') {
        query = `MATCH path = (s:Service {name: $service})-[:DEPENDS_ON*1..${depth}]->(dep:Service)
                 WITH s, dep, relationships(path) as rels
                 RETURN collect(DISTINCT {id: dep.id, name: dep.name, type: dep.type, status: dep.status}) as nodes,
                        collect(DISTINCT {from: startNode(rels[0]).name, to: endNode(rels[0]).name, type: 'depends_on'}) as edges`;
      } else {
        query = `MATCH path = (s:Service {name: $service})-[:DEPENDS_ON*1..${depth}]-(dep:Service)
                 WITH s, dep, relationships(path) as rels
                 RETURN collect(DISTINCT {id: dep.id, name: dep.name, type: dep.type, status: dep.status}) as nodes,
                        collect(DISTINCT {from: startNode(rels[0]).name, to: endNode(rels[0]).name, type: 'depends_on'}) as edges`;
      }

      const result = await session.run(query, { service });

      if (result.records.length === 0) {
        return { nodes: [], edges: [] };
      }

      const firstRecord = result.records[0];
      if (!firstRecord) {
        return { nodes: [], edges: [] };
      }

      return {
        nodes: firstRecord.get('nodes') || [],
        edges: firstRecord.get('edges') || []
      };
    } catch (error: any) {
      logger.error(`Failed to query dependency graph for ${service}:`, error.message);
      throw new Error(`Failed to query dependency graph: ${error.message}`);
    } finally {
      await session.close();
    }
  }

  async findCircularDependencies(service?: string): Promise<string[][]> {
    const session = this.getSession();
    try {
      const query = service
        ? `MATCH path = (s:Service {name: $service})-[:DEPENDS_ON*]->(s)
           RETURN [node in nodes(path) | node.name] as cycle`
        : `MATCH path = (s:Service)-[:DEPENDS_ON*]->(s)
           RETURN [node in nodes(path) | node.name] as cycle`;

      const result = await session.run(query, service ? { service } : {});

      return result.records.map(record => record.get('cycle'));
    } catch (error: any) {
      logger.error('Failed to find circular dependencies:', error.message);
      throw new Error(`Failed to find circular dependencies: ${error.message}`);
    } finally {
      await session.close();
    }
  }

  async analyzeFailurePatterns(
    service?: string,
    timeRange: string = '7d',
    minOccurrences: number = 2
  ): Promise<Array<{ error: string; count: number; services: string[] }>> {
    const session = this.getSession();
    try {
      const daysMap: Record<string, number> = {
        '24h': 1,
        '7d': 7,
        '30d': 30,
        '90d': 90
      };
      const days = daysMap[timeRange] || 7;
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

      const query = service
        ? `MATCH (b:Build {service: $service, status: 'failure'})-[:HAS_ERROR]->(e:Error)
           WHERE b.timestamp > datetime($cutoffDate)
           WITH e.message as error, collect(DISTINCT b.service) as services, count(b) as occurrences
           WHERE occurrences >= $minOccurrences
           RETURN error, occurrences as count, services
           ORDER BY count DESC`
        : `MATCH (b:Build {status: 'failure'})-[:HAS_ERROR]->(e:Error)
           WHERE b.timestamp > datetime($cutoffDate)
           WITH e.message as error, collect(DISTINCT b.service) as services, count(b) as occurrences
           WHERE occurrences >= $minOccurrences
           RETURN error, occurrences as count, services
           ORDER BY count DESC`;

      const result = await session.run(query, service ? { service, cutoffDate, minOccurrences } : { cutoffDate, minOccurrences });

      return result.records.map(record => ({
        error: record.get('error'),
        count: record.get('count').toNumber(),
        services: record.get('services')
      }));
    } catch (error: any) {
      logger.error('Failed to analyze failure patterns:', error.message);
      throw new Error(`Failed to analyze failure patterns: ${error.message}`);
    } finally {
      await session.close();
    }
  }

  async storeBuildResult(buildData: {
    service: string;
    buildNumber: number;
    status: string;
    duration: number;
    branch: string;
    commit: string;
    errorMessage?: string;
  }): Promise<void> {
    const session = this.getSession();
    try {
      // First, ensure the service exists
      await session.run(
        `MERGE (s:Service {name: $service})`,
        { service: buildData.service }
      );

      // Then create the build node
      const buildResult = await session.run(
        `MATCH (s:Service {name: $service})
         CREATE (b:Build {
           buildNumber: $buildNumber,
           service: $service,
           status: $status,
           duration: $duration,
           branch: $branch,
           commit: $commit,
           timestamp: datetime()
         })
         CREATE (s)-[:HAS_BUILD]->(b)
         RETURN b.buildNumber as buildNumber`,
        {
          service: buildData.service,
          buildNumber: buildData.buildNumber,
          status: buildData.status,
          duration: buildData.duration,
          branch: buildData.branch,
          commit: buildData.commit
        }
      );

      // If there's an error message, create an Error node and relationship
      if (buildData.errorMessage) {
        await session.run(
          `MATCH (b:Build {service: $service, buildNumber: $buildNumber})
           CREATE (e:Error {
             id: randomUuid(),
             message: $errorMessage,
             timestamp: datetime()
           })
           CREATE (b)-[:HAS_ERROR]->(e)`,
          {
            service: buildData.service,
            buildNumber: buildData.buildNumber,
            errorMessage: buildData.errorMessage
          }
        );
      }

      logger.info(`Stored build result for ${buildData.service}#${buildData.buildNumber}`);
    } catch (error: any) {
      logger.error('Failed to store build result:', error.message);
      throw new Error(`Failed to store build result: ${error.message}`);
    } finally {
      await session.close();
    }
  }

  async searchKnowledgeGraph(
    query: string,
    entityType: string = 'all',
    limit: number = 10
  ): Promise<any[]> {
    const session = this.getSession();
    try {
      const limitInt = Math.max(1, Math.floor(limit));
      
      // Build label filter for entity type
      let labelFilter = '';
      if (entityType && entityType !== 'all') {
        const capitalizedType = entityType.charAt(0).toUpperCase() + entityType.slice(1);
        labelFilter = `:${capitalizedType}`;
      }
      
      // Use a simpler approach that doesn't require fulltext index
      // This searches all node properties for the query string
      const cypherQuery = labelFilter
        ? `MATCH (node${labelFilter})
           WHERE any(prop IN keys(node) WHERE toString(node[prop]) CONTAINS $query)
           RETURN node, 1 as score
           LIMIT ${limitInt}`
        : `MATCH (node)
           WHERE any(prop IN keys(node) WHERE toString(node[prop]) CONTAINS $query)
           RETURN node, 1 as score
           LIMIT ${limitInt}`;

      const result = await session.run(cypherQuery, { query });

      return result.records.map(record => ({
        ...record.get('node').properties,
        score: record.get('score')
      }));
    } catch (error: any) {
      logger.error('Failed to search knowledge graph:', error.message);
      throw new Error(`Failed to search knowledge graph: ${error.message}`);
    } finally {
      await session.close();
    }
  }

  async close(): Promise<void> {
    if (this.driver) {
      await this.driver.close();
      this.driver = null;
      logger.info('Neo4j connection closed');
    }
  }
}

export function createNeo4jClient(config: Neo4jConfig): Neo4jClient {
  const client = new Neo4jClient(config);
  return client;
}
