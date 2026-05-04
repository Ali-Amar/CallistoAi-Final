import { redisService } from './redis.service.js';
import { neo4jService } from './neo4j.service.js';
import { logger } from '../utils/logger.js';

/**
 * GraphRAG Service for CallistoAI
 * 
 * Stores build pipeline metadata in both Redis (fast cache) and Neo4j (persistent graph DB)
 * Enables intelligent querying and visualization of build relationships
 * 
 * Graph Structure:
 * - Nodes: Services, Commits, Builds, Environments, Errors
 * - Edges: Built_From, Deployed_To, Failed_With, Depends_On, Triggered_By
 */

export interface GraphNode {
  id: string;
  type: 'service' | 'commit' | 'build' | 'environment' | 'error';
  properties: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'built_from' | 'deployed_to' | 'failed_with' | 'depends_on' | 'triggered_by';
  properties: Record<string, any>;
  createdAt: string;
}

export interface PipelineGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    totalBuilds: number;
    successRate: number;
    avgDuration: number;
    lastBuildTime: string;
  };
}

class GraphRAGService {
  private readonly GRAPH_PREFIX = 'graph:';
  private readonly NODE_PREFIX = 'graph:node:';
  private readonly EDGE_PREFIX = 'graph:edge:';
  private readonly INDEX_PREFIX = 'graph:index:';

  /**
   * Get Redis client (with proper methods)
   */
  private get redis() {
    return (redisService as any).client; // Access underlying ioredis client
  }

  /**
   * Add a service node to the graph (Redis + Neo4j)
   */
  async addServiceNode(serviceName: string, properties: Record<string, any> = {}): Promise<GraphNode> {
    const nodeId = `service:${serviceName}`;
    const node: GraphNode = {
      id: nodeId,
      type: 'service',
      properties: {
        name: serviceName,
        ...properties,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Store in Redis (fast cache)
    await this.redis.set(`${this.NODE_PREFIX}${nodeId}`, JSON.stringify(node));
    await this.redis.sadd(`${this.INDEX_PREFIX}services`, nodeId);

    // Store in Neo4j (persistent)
    try {
      const session = (neo4jService as any).getSession();
      await session.run(
        `
        MERGE (s:Service {name: $serviceName})
        ON CREATE SET s.createdAt = datetime()
        SET s.id = $id,
            s.type = $type,
            s.updatedAt = datetime()
        `,
        {
          serviceName,
          id: nodeId,
          type: 'service',
        }
      );
      await session.close();
    } catch (error) {
      logger.warn('Failed to write service node to Neo4j', { serviceName, error: (error as any).message });
      // Don't throw - Redis write succeeded, Neo4j is just persistence layer
    }

    logger.info('Added service node to graph', { serviceName, nodeId });
    return node;
  }

  /**
   * Add a build node to the graph (Redis + Neo4j)
   */
  async addBuildNode(
    taskId: string,
    serviceName: string,
    commitHash: string,
    environment: string,
    properties: Record<string, any> = {}
  ): Promise<GraphNode> {
    const nodeId = `build:${taskId}`;
    const node: GraphNode = {
      id: nodeId,
      type: 'build',
      properties: {
        taskId,
        serviceName,
        commitHash,
        environment,
        ...properties,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Store in Redis (fast cache)
    await this.redis.set(`${this.NODE_PREFIX}${nodeId}`, JSON.stringify(node));
    await this.redis.sadd(`${this.INDEX_PREFIX}builds`, nodeId);
    await this.redis.sadd(`${this.INDEX_PREFIX}builds:${serviceName}`, nodeId);

    // Store in Neo4j (persistent)
    try {
      const session = (neo4jService as any).getSession();
      await session.run(
        `
        MERGE (b:Build {taskId: $taskId})
        ON CREATE SET b.createdAt = datetime()
        SET b.id = $id,
            b.serviceName = $serviceName,
            b.commitHash = $commitHash,
            b.environment = $environment,
            b.status = $status,
            b.duration = $duration,
            b.buildUrl = $buildUrl,
            b.updatedAt = datetime()
        `,
        {
          taskId,
          id: nodeId,
          serviceName,
          commitHash,
          environment,
          status: properties.status || null,
          duration: properties.duration || null,
          buildUrl: properties.buildUrl || null,
        }
      );
      await session.close();
    } catch (error) {
      logger.warn('Failed to write build node to Neo4j', { taskId, error: (error as any).message });
      // Don't throw - Redis write succeeded
    }

    logger.info('Added build node to graph', { taskId, serviceName });
    return node;
  }

  /**
   * Add an environment node to the graph (Redis + Neo4j)
   */
  async addEnvironmentNode(environmentName: string, properties: Record<string, any> = {}): Promise<GraphNode> {
    const nodeId = `environment:${environmentName}`;
    const node: GraphNode = {
      id: nodeId,
      type: 'environment',
      properties: {
        name: environmentName,
        ...properties,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Store in Redis (fast cache)
    await this.redis.set(`${this.NODE_PREFIX}${nodeId}`, JSON.stringify(node));
    await this.redis.sadd(`${this.INDEX_PREFIX}environments`, nodeId);

    // Store in Neo4j (persistent)
    try {
      const session = (neo4jService as any).getSession();
      await session.run(
        `
        MERGE (e:Environment {name: $environmentName})
        ON CREATE SET e.createdAt = datetime()
        SET e.id = $id,
            e.type = $type,
            e.updatedAt = datetime()
        `,
        {
          environmentName,
          id: nodeId,
          type: 'environment',
        }
      );
      await session.close();
    } catch (error) {
      logger.warn('Failed to write environment node to Neo4j', { environmentName, error: (error as any).message });
      // Don't throw - Redis write succeeded
    }

    logger.info('Added environment node to graph', { environmentName, nodeId });
    return node;
  }

  /**
   * Add an error node to the graph
   */
  async addErrorNode(
    errorId: string,
    errorType: string,
    message: string,
    properties: Record<string, any> = {}
  ): Promise<GraphNode> {
    const nodeId = `error:${errorId}`;
    const node: GraphNode = {
      id: nodeId,
      type: 'error',
      properties: {
        errorType,
        message,
        ...properties,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await this.redis.set(`${this.NODE_PREFIX}${nodeId}`, JSON.stringify(node));
    await this.redis.sadd(`${this.INDEX_PREFIX}errors`, nodeId);

    logger.info('Added error node to graph', { errorId, errorType });
    return node;
  }

  /**
   * Create an edge between two nodes (Redis + Neo4j)
   */
  async createEdge(
    source: string,
    target: string,
    type: GraphEdge['type'],
    properties: Record<string, any> = {}
  ): Promise<GraphEdge> {
    const edgeId = `${source}:${type}:${target}`;
    const edge: GraphEdge = {
      id: edgeId,
      source,
      target,
      type,
      properties,
      createdAt: new Date().toISOString(),
    };

    // Store in Redis (fast cache)
    await this.redis.set(`${this.EDGE_PREFIX}${edgeId}`, JSON.stringify(edge));
    await this.redis.sadd(`${this.INDEX_PREFIX}edges:${source}`, edgeId);
    await this.redis.sadd(`${this.INDEX_PREFIX}edges:${target}`, edgeId);

    // Store in Neo4j (persistent)
    try {
      const session = (neo4jService as any).getSession();
      const relationshipType = type.toUpperCase();
      
      // Parse source and target to extract the actual matcher
      // source is like "build:taskId" or "service:serviceName"
      const sourceMatch = source.match(/^([^:]+):(.+)$/);
      const targetMatch = target.match(/^([^:]+):(.+)$/);
      
      if (!sourceMatch || !targetMatch) {
        logger.warn('Invalid source or target format for edge', { source, target });
        return edge;
      }

      const [, sourceType, sourceId] = sourceMatch;
      const [, targetType, targetId] = targetMatch;

      // Create dynamic Cypher query based on node types
      let cypherQuery = '';
      const params: Record<string, any> = { status: properties.status || null };

      if (sourceType === 'build' && targetType === 'service') {
        cypherQuery = `
          MATCH (s:Build {taskId: $sourceId})
          MATCH (t:Service {name: $targetId})
          MERGE (s)-[r:${relationshipType}]->(t)
          ON CREATE SET r.createdAt = datetime()
          SET r.updatedAt = datetime(), r.status = $status
        `;
        params.sourceId = sourceId;
        params.targetId = targetId;
      } else if (sourceType === 'build' && targetType === 'environment') {
        cypherQuery = `
          MATCH (s:Build {taskId: $sourceId})
          MATCH (t:Environment {name: $targetId})
          MERGE (s)-[r:${relationshipType}]->(t)
          ON CREATE SET r.createdAt = datetime()
          SET r.updatedAt = datetime(), r.status = $status
        `;
        params.sourceId = sourceId;
        params.targetId = targetId;
      } else if (sourceType === 'build' && targetType === 'error') {
        cypherQuery = `
          MATCH (s:Build {taskId: $sourceId})
          MATCH (t:Error {id: $targetId})
          MERGE (s)-[r:${relationshipType}]->(t)
          ON CREATE SET r.createdAt = datetime()
          SET r.updatedAt = datetime(), r.status = $status
        `;
        params.sourceId = sourceId;
        params.targetId = targetId;
      } else {
        // Fallback for generic matching
        cypherQuery = `
          MATCH (s {id: $source})
          MATCH (t {id: $target})
          MERGE (s)-[r:${relationshipType}]->(t)
          ON CREATE SET r.createdAt = datetime()
          SET r.updatedAt = datetime(), r.status = $status
        `;
        params.source = source;
        params.target = target;
      }

      await session.run(cypherQuery, params);
      await session.close();
    } catch (error) {
      logger.warn('Failed to write edge to Neo4j', { source, target, type, error: (error as any).message });
      // Don't throw - Redis write succeeded
    }

    logger.info('Created edge in graph', { source, target, type });
    return edge;
  }

  /**
   * Record a complete build event in the graph
   */
  async recordBuildEvent(
    taskId: string,
    serviceName: string,
    commitHash: string,
    environment: string,
    status: string,
    duration?: number,
    buildUrl?: string,
    error?: { type: string; message: string }
  ): Promise<void> {
    try {
      // Ensure service node exists
      const serviceNodeId = `service:${serviceName}`;
      const serviceExists = await this.redis.exists(`${this.NODE_PREFIX}${serviceNodeId}`);
      if (!serviceExists) {
        await this.addServiceNode(serviceName);
      }

      // Add build node
      const buildNode = await this.addBuildNode(taskId, serviceName, commitHash, environment, {
        status,
        duration,
        buildUrl,
      });

      // Create edges
      await this.createEdge(buildNode.id, serviceNodeId, 'built_from', { status });
      
      if (environment) {
        const envNodeId = `environment:${environment}`;
        
        // Ensure environment node exists in both stores
        await this.addEnvironmentNode(environment);
        
        // Create edge between build and environment
        await this.createEdge(buildNode.id, envNodeId, 'deployed_to', { status });
      }

      // If there was an error, create error node and edge
      if (error) {
        const errorNode = await this.addErrorNode(
          `${taskId}:error`,
          error.type,
          error.message,
          { taskId, serviceName }
        );
        await this.createEdge(buildNode.id, errorNode.id, 'failed_with');
      }

      logger.info('Recorded build event in graph', { taskId, serviceName, status });
    } catch (error) {
      logger.error('Failed to record build event in graph', error);
    }
  }

  /**
   * Get the pipeline graph for a service
   */
  async getServicePipelineGraph(serviceName: string, limit: number = 20): Promise<PipelineGraph> {
    try {
      const buildIds = await this.redis.smembers(`${this.INDEX_PREFIX}builds:${serviceName}`);
      const recentBuildIds = buildIds.slice(-limit); // Get most recent builds

      const nodes: GraphNode[] = [];
      const edges: GraphEdge[] = [];
      const buildMetrics = {
        total: 0,
        successful: 0,
        totalDuration: 0,
      };

      // Fetch build nodes
      for (const buildId of recentBuildIds) {
        const nodeData = await this.redis.get(`${this.NODE_PREFIX}${buildId}`);
        if (nodeData) {
          const node = JSON.parse(nodeData) as GraphNode;
          nodes.push(node);

          buildMetrics.total++;
          if (node.properties.status === 'SUCCESS') {
            buildMetrics.successful++;
          }
          if (node.properties.duration) {
            buildMetrics.totalDuration += node.properties.duration;
          }

          // Fetch edges for this build
          const edgeIds = await this.redis.smembers(`${this.INDEX_PREFIX}edges:${buildId}`);
          for (const edgeId of edgeIds) {
            const edgeData = await this.redis.get(`${this.EDGE_PREFIX}${edgeId}`);
            if (edgeData) {
              edges.push(JSON.parse(edgeData) as GraphEdge);
            }
          }
        }
      }

      // Fetch related nodes (service, environments, errors)
      const relatedNodeIds = new Set<string>();
      edges.forEach((edge) => {
        relatedNodeIds.add(edge.source);
        relatedNodeIds.add(edge.target);
      });

      for (const nodeId of relatedNodeIds) {
        if (!nodes.find((n) => n.id === nodeId)) {
          const nodeData = await this.redis.get(`${this.NODE_PREFIX}${nodeId}`);
          if (nodeData) {
            nodes.push(JSON.parse(nodeData) as GraphNode);
          }
        }
      }

      const metadata = {
        totalBuilds: buildMetrics.total,
        successRate: buildMetrics.total > 0 ? (buildMetrics.successful / buildMetrics.total) * 100 : 0,
        avgDuration: buildMetrics.total > 0 ? buildMetrics.totalDuration / buildMetrics.total : 0,
        lastBuildTime: nodes.length > 0 && nodes[nodes.length - 1] ? nodes[nodes.length - 1]!.createdAt : '',
      };

      return { nodes, edges, metadata };
    } catch (error) {
      logger.error('Failed to get service pipeline graph', error);
      return { nodes: [], edges: [], metadata: { totalBuilds: 0, successRate: 0, avgDuration: 0, lastBuildTime: '' } };
    }
  }

  /**
   * Get all errors related to a service
   */
  async getServiceErrors(serviceName: string): Promise<GraphNode[]> {
    try {
      const buildIds = await this.redis.smembers(`${this.INDEX_PREFIX}builds:${serviceName}`);
      const errors: GraphNode[] = [];

      for (const buildId of buildIds) {
        const edgeIds = await this.redis.smembers(`${this.INDEX_PREFIX}edges:${buildId}`);
        for (const edgeId of edgeIds) {
          const edgeData = await this.redis.get(`${this.EDGE_PREFIX}${edgeId}`);
          if (edgeData) {
            const edge = JSON.parse(edgeData) as GraphEdge;
            if (edge.type === 'failed_with') {
              const errorData = await this.redis.get(`${this.NODE_PREFIX}${edge.target}`);
              if (errorData) {
                errors.push(JSON.parse(errorData) as GraphNode);
              }
            }
          }
        }
      }

      return errors;
    } catch (error) {
      logger.error('Failed to get service errors', error);
      return [];
    }
  }

  /**
   * Query the graph using natural language (simplified RAG)
   */
  async queryGraph(query: string): Promise<any> {
    const lowerQuery = query.toLowerCase();

    // Simple pattern matching for common queries
    if (lowerQuery.includes('success rate')) {
      const serviceMatch = query.match(/success rate.*?(sample-service|api|workers|ui)/i);
      if (serviceMatch && serviceMatch[1]) {
        const graph = await this.getServicePipelineGraph(serviceMatch[1]);
        return {
          type: 'metric',
          metric: 'success_rate',
          value: graph.metadata.successRate,
          service: serviceMatch[1],
        };
      }
    }

    if (lowerQuery.includes('errors') || lowerQuery.includes('failures')) {
      const serviceMatch = query.match(/errors.*?(sample-service|api|workers|ui)/i);
      if (serviceMatch && serviceMatch[1]) {
        const errors = await this.getServiceErrors(serviceMatch[1]);
        return {
          type: 'errors',
          count: errors.length,
          errors: errors.slice(0, 5), // Return top 5 recent errors
          service: serviceMatch[1],
        };
      }
    }

    if (lowerQuery.includes('pipeline') || lowerQuery.includes('graph')) {
      const serviceMatch = query.match(/pipeline.*?(sample-service|api|workers|ui)/i);
      if (serviceMatch && serviceMatch[1]) {
        const graph = await this.getServicePipelineGraph(serviceMatch[1]);
        return {
          type: 'graph',
          graph,
          service: serviceMatch[1],
        };
      }
    }

    return {
      type: 'unknown',
      message: 'Query not understood. Try asking about success rates, errors, or pipeline graphs.',
    };
  }

  /**
   * Get a service node by name
   */
  async getServiceNode(serviceName: string): Promise<GraphNode | null> {
    try {
      const nodeId = `service:${serviceName}`;
      const nodeData = await this.redis.get(`${this.NODE_PREFIX}${nodeId}`);
      
      if (!nodeData) {
        logger.debug('Service node not found', { serviceName });
        return null;
      }

      return JSON.parse(nodeData) as GraphNode;
    } catch (error) {
      logger.error('Failed to get service node', { serviceName, error });
      return null;
    }
  }

  /**
   * Get recent builds for a service
   */
  async getRecentBuilds(serviceName: string, limit: number = 10): Promise<GraphNode[]> {
    try {
      const buildIds = await this.redis.smembers(`${this.INDEX_PREFIX}builds:${serviceName}`);
      const builds: GraphNode[] = [];

      for (const buildId of buildIds.slice(0, limit)) {
        const buildData = await this.redis.get(`${this.NODE_PREFIX}${buildId}`);
        if (buildData) {
          builds.push(JSON.parse(buildData) as GraphNode);
        }
      }

      // Sort by creation time (most recent first)
      return builds.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ).slice(0, limit);
    } catch (error) {
      logger.error('Failed to get recent builds', { serviceName, error });
      return [];
    }
  }

  /**
   * Get service dependencies
   */
  async getServiceDependencies(serviceName: string): Promise<GraphNode[]> {
    try {
      const serviceNodeId = `service:${serviceName}`;
      const edgeIds = await this.redis.smembers(`${this.INDEX_PREFIX}edges:${serviceNodeId}`);
      const dependencies: GraphNode[] = [];

      for (const edgeId of edgeIds) {
        const edgeData = await this.redis.get(`${this.EDGE_PREFIX}${edgeId}`);
        if (edgeData) {
          const edge = JSON.parse(edgeData) as GraphEdge;
          if (edge.type === 'depends_on') {
            const depData = await this.redis.get(`${this.NODE_PREFIX}${edge.target}`);
            if (depData) {
              dependencies.push(JSON.parse(depData) as GraphNode);
            }
          }
        }
      }

      return dependencies;
    } catch (error) {
      logger.error('Failed to get service dependencies', { serviceName, error });
      return [];
    }
  }

  /**
   * Add a decision node (for agent decisions)
   */
  async addDecisionNode(
    taskId: string,
    decision: string,
    reasoning: string,
    confidence: number,
    metadata: Record<string, any> = {}
  ): Promise<GraphNode> {
    const nodeId = `decision:${taskId}`;
    const node: GraphNode = {
      id: nodeId,
      type: 'service', // Use 'service' as a generic type since we only have specific types
      properties: {
        taskId,
        decision,
        reasoning,
        confidence,
        ...metadata,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await this.redis.set(`${this.NODE_PREFIX}${nodeId}`, JSON.stringify(node));
    await this.redis.sadd(`${this.INDEX_PREFIX}decisions`, nodeId);

    logger.info('Added decision node to graph', { taskId, decision });
    return node;
  }
}

export const graphRAGService = new GraphRAGService();
