import { Neo4jClient } from '../clients/neo4j-client.js';
import { logger } from '../utils/logger.js';

/**
 * Neo4j GraphRAG Handler
 * Executes graph database queries and knowledge extraction
 */

export class GraphHandler {
  private client: Neo4jClient;

  constructor(client: Neo4jClient) {
    this.client = client;
  }

  async handleGetBuildInstructions(args: {
    service?: string;
    task?: 'build' | 'test' | 'deploy';
  }): Promise<any> {
    try {
      const service = args.service || 'sample-service';
      const task = args.task || 'build';
      
      const instructions = await this.client.getBuildInstructions(service, task);
      
      if (!instructions) {
        return {
          found: false,
          message: `No ${task} instructions found for ${service}`
        };
      }

      return {
        found: true,
        ...instructions
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_instructions:', error.message);
      throw error;
    }
  }

  async handleQueryDependencyGraph(args: {
    service?: string;
    direction?: 'upstream' | 'downstream' | 'both';
    depth?: number;
  }): Promise<any> {
    try {
      const service = args.service || 'sample-service';
      const direction = args.direction || 'both';
      const depth = args.depth || 3;
      
      const result = await this.client.queryDependencyGraph(
        service,
        direction,
        depth
      );

      return {
        service,
        direction,
        depth: args.depth || 3,
        nodeCount: result.nodes.length,
        edgeCount: result.edges.length,
        ...result
      };
    } catch (error: any) {
      logger.error('Failed to handle query_dependency_graph:', error.message);
      throw error;
    }
  }

  async handleFindCircularDependencies(args: {
    service?: string;
  }): Promise<any> {
    try {
      const cycles = await this.client.findCircularDependencies(args.service);
      
      return {
        cycles,
        count: cycles.length,
        warning: cycles.length > 0 ? 'Circular dependencies detected!' : undefined
      };
    } catch (error: any) {
      logger.error('Failed to handle find_circular_dependencies:', error.message);
      throw error;
    }
  }

  async handleAnalyzeFailurePatterns(args: {
    service?: string;
    timeRange?: '24h' | '7d' | '30d' | '90d';
    minOccurrences?: number;
  }): Promise<any> {
    try {
      const patterns = await this.client.analyzeFailurePatterns(
        args.service,
        args.timeRange || '7d',
        args.minOccurrences || 2
      );

      return {
        timeRange: args.timeRange || '7d',
        patterns,
        count: patterns.length,
        summary: patterns.length > 0 
          ? `Found ${patterns.length} recurring failure patterns`
          : 'No recurring patterns found'
      };
    } catch (error: any) {
      logger.error('Failed to handle analyze_failure_patterns:', error.message);
      throw error;
    }
  }

  async handleGetServiceMetadata(args: {
    service: string;
  }): Promise<any> {
    try {
      // Query service metadata from graph
      const result = await this.client.searchKnowledgeGraph(args.service, 'service', 1);
      
      if (result.length === 0) {
        return {
          found: false,
          message: `Service ${args.service} not found in knowledge graph`
        };
      }

      return {
        found: true,
        ...result[0]
      };
    } catch (error: any) {
      logger.error('Failed to handle get_service_metadata:', error.message);
      throw error;
    }
  }

  async handleFindSimilarFailures(args: {
    errorMessage: string;
    service?: string;
    limit?: number;
  }): Promise<any> {
    try {
      const results = await this.client.searchKnowledgeGraph(
        args.errorMessage,
        'error',
        args.limit || 5
      );

      return {
        similarFailures: results,
        count: results.length,
        query: args.errorMessage
      };
    } catch (error: any) {
      logger.error('Failed to handle find_similar_failures:', error.message);
      throw error;
    }
  }

  async handleGetBuildTimeline(args: {
    service: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> {
    try {
      // Simplified implementation
      return {
        builds: [],
        count: 0,
        service: args.service
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_timeline:', error.message);
      throw error;
    }
  }

  async handleGetDependencyImpact(args: {
    dependency: string;
    version?: string;
  }): Promise<any> {
    try {
      // Query services using this dependency
      return {
        affectedServices: [],
        count: 0,
        dependency: args.dependency,
        version: args.version
      };
    } catch (error: any) {
      logger.error('Failed to handle get_dependency_impact:', error.message);
      throw error;
    }
  }

  async handleStoreBuildResult(args: {
    service: string;
    buildNumber: number;
    status: string;
    duration: number;
    branch: string;
    commit: string;
    errorMessage?: string;
    testResults?: any;
  }): Promise<{ message: string }> {
    try {
      // Ensure all required fields are present
      const buildData: {
        service: string;
        buildNumber: number;
        status: string;
        duration: number;
        branch: string;
        commit: string;
        errorMessage?: string;
      } = {
        service: args.service || 'unknown',
        buildNumber: args.buildNumber || 0,
        status: args.status || 'unknown',
        duration: args.duration || 0,
        branch: args.branch || 'main',
        commit: args.commit || 'HEAD'
      };
      
      // Only add errorMessage if it's provided
      if (args.errorMessage) {
        buildData.errorMessage = args.errorMessage;
      }
      
      await this.client.storeBuildResult(buildData);
      
      return {
        message: `Build result stored for ${buildData.service}#${buildData.buildNumber}`
      };
    } catch (error: any) {
      logger.error('Failed to handle store_build_result:', error.message);
      throw error;
    }
  }

  async handleSearchKnowledgeGraph(args: {
    query: string;
    entityType?: 'service' | 'dependency' | 'build' | 'error' | 'all';
    limit?: number;
  }): Promise<any> {
    try {
      const results = await this.client.searchKnowledgeGraph(
        args.query,
        args.entityType || 'all',
        args.limit || 10
      );

      return {
        results,
        count: results.length,
        query: args.query
      };
    } catch (error: any) {
      logger.error('Failed to handle search_knowledge_graph:', error.message);
      throw error;
    }
  }
}
