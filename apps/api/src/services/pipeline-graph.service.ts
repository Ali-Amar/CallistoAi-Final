/**
 * Pipeline Graph Service
 * Manages pipeline execution graphs in Neo4j with error tracking and learning
 */

import { neo4jService } from './neo4j.service.js';
import { logger } from '../utils/logger.js';
import crypto from 'crypto';

export interface PipelineNode {
  id: string;
  pipelineId: string;
  type: 'clone' | 'analyze' | 'build' | 'test' | 'deploy' | 'error' | 'success';
  label: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  input?: Record<string, any>;
  output?: Record<string, any>;
  errorMessage?: string;
  errorStack?: string;
  duration?: number;
  startTime?: string;
  endTime?: string;
  metadata?: Record<string, any>;
}

export interface PipelineEdge {
  id: string;
  source: string;
  target: string;
  type: 'next' | 'triggers' | 'caused_error' | 'resolved_by';
  label?: string;
}

export interface Pipeline {
  id: string;
  userId: string;
  projectUrl: string;
  projectName: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  environment: string;
  nodes: PipelineNode[];
  edges: PipelineEdge[];
  errorCount: number;
  metadata?: Record<string, any>;
}

export interface ErrorPattern {
  id: string;
  inputPattern: string;
  errorType: string;
  errorMessage: string;
  occurrences: number;
  lastOccurred: string;
  suggestedFix?: string;
  resolution?: string;
}

class PipelineGraphService {
  private initialized = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      await neo4jService.connect();
      await this.initializePipelineSchema();
      this.initialized = true;
      logger.info('PipelineGraphService initialized');
    } catch (error) {
      logger.error('Failed to initialize PipelineGraphService', { error });
      throw error;
    }
  }

  private async initializePipelineSchema(): Promise<void> {
    try {
      // Create pipeline constraints and indexes
      await neo4jService.executeQuery(`
        CREATE CONSTRAINT pipeline_id_unique IF NOT EXISTS
        FOR (p:Pipeline) REQUIRE p.id IS UNIQUE
      `);

      await neo4jService.executeQuery(`
        CREATE CONSTRAINT pipeline_node_id_unique IF NOT EXISTS
        FOR (pn:PipelineNode) REQUIRE pn.id IS UNIQUE
      `);

      await neo4jService.executeQuery(`
        CREATE CONSTRAINT error_pattern_id_unique IF NOT EXISTS
        FOR (ep:ErrorPattern) REQUIRE ep.id IS UNIQUE
      `);

      await neo4jService.executeQuery(`
        CREATE INDEX pipeline_user_idx IF NOT EXISTS
        FOR (p:Pipeline) ON (p.userId)
      `);

      await neo4jService.executeQuery(`
        CREATE INDEX pipeline_status_idx IF NOT EXISTS
        FOR (p:Pipeline) ON (p.status)
      `);

      await neo4jService.executeQuery(`
        CREATE INDEX error_pattern_type_idx IF NOT EXISTS
        FOR (ep:ErrorPattern) ON (ep.errorType)
      `);

      logger.info('Pipeline schema initialized');
    } catch (error) {
      logger.warn('Some pipeline constraints may already exist', { error });
    }
  }

  /**
   * Create a new pipeline
   */
  async createPipeline(
    userId: string,
    projectUrl: string,
    projectName: string,
    environment: string = 'development'
  ): Promise<Pipeline> {
    const pipelineId = crypto.randomUUID();
    const now = new Date().toISOString();

    const pipeline: Pipeline = {
      id: pipelineId,
      userId,
      projectUrl,
      projectName,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      environment,
      nodes: [],
      edges: [],
      errorCount: 0,
    };

    await neo4jService.executeQuery(
      `
      CREATE (p:Pipeline {
        id: $id,
        userId: $userId,
        projectUrl: $projectUrl,
        projectName: $projectName,
        status: $status,
        createdAt: datetime($createdAt),
        updatedAt: datetime($updatedAt),
        environment: $environment,
        errorCount: 0
      })
      RETURN p
      `,
      {
        id: pipelineId,
        userId,
        projectUrl,
        projectName,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
        environment,
      }
    );

    logger.info('Pipeline created', { pipelineId, projectName, userId });
    return pipeline;
  }

  /**
   * Add a node to pipeline
   */
  async addPipelineNode(
    pipelineId: string,
    node: Omit<PipelineNode, 'id' | 'pipelineId'>
  ): Promise<PipelineNode> {
    const nodeId = crypto.randomUUID();
    const now = new Date().toISOString();

    const pipelineNode: PipelineNode = {
      id: nodeId,
      pipelineId,
      ...node,
      startTime: node.startTime || now,
    };

    await neo4jService.executeQuery(
      `
      MATCH (p:Pipeline {id: $pipelineId})
      CREATE (pn:PipelineNode {
        id: $nodeId,
        pipelineId: $pipelineId,
        type: $type,
        label: $label,
        status: $status,
        input: $input,
        output: $output,
        errorMessage: $errorMessage,
        errorStack: $errorStack,
        duration: $duration,
        startTime: datetime($startTime),
        endTime: $endTime,
        metadata: $metadata
      })
      CREATE (p)-[:HAS_NODE]->(pn)
      RETURN pn
      `,
      {
        pipelineId,
        nodeId,
        type: node.type,
        label: node.label,
        status: node.status,
        input: JSON.stringify(node.input || {}),
        output: JSON.stringify(node.output || {}),
        errorMessage: node.errorMessage || null,
        errorStack: node.errorStack || null,
        duration: node.duration || null,
        startTime: pipelineNode.startTime,
        endTime: node.endTime || null,
        metadata: JSON.stringify(node.metadata || {}),
      }
    );

    // Update pipeline status
    await this.updatePipelineStatus(pipelineId);

    logger.info('Pipeline node added', { pipelineId, nodeId, type: node.type, status: node.status });
    return pipelineNode;
  }

  /**
   * Update a pipeline node
   */
  async updatePipelineNode(
    nodeId: string,
    updates: Partial<PipelineNode>
  ): Promise<void> {
    const now = new Date().toISOString();

    const setClauses: string[] = [];
    const params: Record<string, any> = { nodeId };

    if (updates.status !== undefined) {
      setClauses.push('pn.status = $status');
      params.status = updates.status;
    }
    if (updates.output !== undefined) {
      setClauses.push('pn.output = $output');
      params.output = JSON.stringify(updates.output);
    }
    if (updates.errorMessage !== undefined) {
      setClauses.push('pn.errorMessage = $errorMessage');
      params.errorMessage = updates.errorMessage;
    }
    if (updates.errorStack !== undefined) {
      setClauses.push('pn.errorStack = $errorStack');
      params.errorStack = updates.errorStack;
    }
    if (updates.duration !== undefined) {
      setClauses.push('pn.duration = $duration');
      params.duration = updates.duration;
    }
    if (updates.endTime !== undefined) {
      setClauses.push('pn.endTime = datetime($endTime)');
      params.endTime = updates.endTime;
    } else if (updates.status === 'completed' || updates.status === 'failed') {
      setClauses.push('pn.endTime = datetime($endTime)');
      params.endTime = now;
    }

    if (setClauses.length > 0) {
      await neo4jService.executeQuery(
        `
        MATCH (pn:PipelineNode {id: $nodeId})
        SET ${setClauses.join(', ')}
        RETURN pn
        `,
        params
      );
    }

    // If this is an error, record the error pattern
    if (updates.status === 'failed' && updates.errorMessage) {
      const node = await this.getPipelineNode(nodeId);
      if (node) {
        await this.recordErrorPattern(node, updates.errorMessage, updates.errorStack);
        await this.updatePipelineErrorCount(node.pipelineId);
      }
    }

    logger.info('Pipeline node updated', { nodeId, updates: Object.keys(updates) });
  }

  /**
   * Add edge between pipeline nodes
   */
  async addPipelineEdge(edge: Omit<PipelineEdge, 'id'>): Promise<PipelineEdge> {
    const edgeId = crypto.randomUUID();

    await neo4jService.executeQuery(
      `
      MATCH (source:PipelineNode {id: $sourceId})
      MATCH (target:PipelineNode {id: $targetId})
      CREATE (source)-[r:${edge.type.toUpperCase()} {id: $edgeId, label: $label}]->(target)
      RETURN r
      `,
      {
        sourceId: edge.source,
        targetId: edge.target,
        edgeId,
        label: edge.label || edge.type,
      }
    );

    logger.info('Pipeline edge added', { edgeId, source: edge.source, target: edge.target, type: edge.type });
    return { id: edgeId, ...edge };
  }

  /**
   * Get pipeline node
   */
  async getPipelineNode(nodeId: string): Promise<PipelineNode | null> {
    const result = await neo4jService.executeQuery<{ pn: any }>(
      `
      MATCH (pn:PipelineNode {id: $nodeId})
      RETURN pn
      `,
      { nodeId }
    );

    if (result.length === 0) return null;

    const node = result[0]!.pn.properties;
    return {
      id: node.id,
      pipelineId: node.pipelineId,
      type: node.type,
      label: node.label,
      status: node.status,
      input: node.input ? JSON.parse(node.input) : undefined,
      output: node.output ? JSON.parse(node.output) : undefined,
      errorMessage: node.errorMessage,
      errorStack: node.errorStack,
      duration: node.duration,
      startTime: node.startTime?.toString(),
      endTime: node.endTime?.toString(),
      metadata: node.metadata ? JSON.parse(node.metadata) : undefined,
    };
  }

  /**
   * Get full pipeline with nodes and edges
   */
  async getPipeline(pipelineId: string): Promise<Pipeline | null> {
    const pipelineResult = await neo4jService.executeQuery<{ p: any }>(
      `
      MATCH (p:Pipeline {id: $pipelineId})
      RETURN p
      `,
      { pipelineId }
    );

    if (pipelineResult.length === 0) return null;

    const p = pipelineResult[0]!.p.properties;

    // Get nodes
    const nodesResult = await neo4jService.executeQuery<{ pn: any }>(
      `
      MATCH (p:Pipeline {id: $pipelineId})-[:HAS_NODE]->(pn:PipelineNode)
      RETURN pn
      ORDER BY pn.startTime
      `,
      { pipelineId }
    );

    const nodes: PipelineNode[] = nodesResult.map((r) => {
      const node = r.pn.properties;
      return {
        id: node.id,
        pipelineId: node.pipelineId,
        type: node.type,
        label: node.label,
        status: node.status,
        input: node.input ? JSON.parse(node.input) : undefined,
        output: node.output ? JSON.parse(node.output) : undefined,
        errorMessage: node.errorMessage,
        errorStack: node.errorStack,
        duration: node.duration,
        startTime: node.startTime?.toString(),
        endTime: node.endTime?.toString(),
        metadata: node.metadata ? JSON.parse(node.metadata) : undefined,
      };
    });

    // Get edges
    const edgesResult = await neo4jService.executeQuery<{ r: any; sourceId: string; targetId: string; type: string }>(
      `
      MATCH (p:Pipeline {id: $pipelineId})-[:HAS_NODE]->(source:PipelineNode)
      MATCH (source)-[r]->(target:PipelineNode)
      WHERE target.pipelineId = $pipelineId
      RETURN r, source.id as sourceId, target.id as targetId, type(r) as type
      `,
      { pipelineId }
    );

    const edges: PipelineEdge[] = edgesResult.map((r) => ({
      id: r.r.properties.id,
      source: r.sourceId,
      target: r.targetId,
      type: r.type.toLowerCase() as PipelineEdge['type'],
      label: r.r.properties.label,
    }));

    return {
      id: p.id,
      userId: p.userId,
      projectUrl: p.projectUrl,
      projectName: p.projectName,
      status: p.status,
      createdAt: p.createdAt?.toString(),
      updatedAt: p.updatedAt?.toString(),
      completedAt: p.completedAt?.toString(),
      environment: p.environment,
      nodes,
      edges,
      errorCount: p.errorCount || 0,
      metadata: p.metadata ? JSON.parse(p.metadata) : undefined,
    };
  }

  /**
   * Get user's pipelines
   */
  async getUserPipelines(userId: string, limit: number = 20): Promise<Pipeline[]> {
    const result = await neo4jService.executeQuery<{ p: any }>(
      `
      MATCH (p:Pipeline {userId: $userId})
      RETURN p
      ORDER BY p.createdAt DESC
      LIMIT $limit
      `,
      { userId, limit }
    );

    const pipelines: Pipeline[] = [];
    for (const r of result) {
      const pipeline = await this.getPipeline(r.p.properties.id);
      if (pipeline) pipelines.push(pipeline);
    }

    return pipelines;
  }

  /**
   * Update pipeline status based on node statuses
   */
  private async updatePipelineStatus(pipelineId: string): Promise<void> {
    const nodesResult = await neo4jService.executeQuery<{ status: string }>(
      `
      MATCH (p:Pipeline {id: $pipelineId})-[:HAS_NODE]->(pn:PipelineNode)
      RETURN pn.status as status
      `,
      { pipelineId }
    );

    const statuses = nodesResult.map((r) => r.status);
    let pipelineStatus: Pipeline['status'] = 'pending';

    if (statuses.some((s) => s === 'failed')) {
      pipelineStatus = 'failed';
    } else if (statuses.some((s) => s === 'running')) {
      pipelineStatus = 'running';
    } else if (statuses.length > 0 && statuses.every((s) => s === 'completed' || s === 'skipped')) {
      pipelineStatus = 'completed';
    } else if (statuses.some((s) => s === 'completed')) {
      pipelineStatus = 'running';
    }

    const now = new Date().toISOString();
    await neo4jService.executeQuery(
      `
      MATCH (p:Pipeline {id: $pipelineId})
      SET p.status = $status, p.updatedAt = datetime($updatedAt)
      ${pipelineStatus === 'completed' || pipelineStatus === 'failed' ? ', p.completedAt = datetime($completedAt)' : ''}
      RETURN p
      `,
      { pipelineId, status: pipelineStatus, updatedAt: now, completedAt: now }
    );
  }

  /**
   * Update pipeline error count
   */
  private async updatePipelineErrorCount(pipelineId: string): Promise<void> {
    await neo4jService.executeQuery(
      `
      MATCH (p:Pipeline {id: $pipelineId})-[:HAS_NODE]->(pn:PipelineNode)
      WHERE pn.status = 'failed'
      WITH p, count(pn) as errorCount
      SET p.errorCount = errorCount
      RETURN p
      `,
      { pipelineId }
    );
  }

  /**
   * Record error pattern for future warnings
   */
  private async recordErrorPattern(
    node: PipelineNode,
    errorMessage: string,
    errorStack?: string
  ): Promise<void> {
    // Create a normalized input pattern for matching
    const inputPattern = this.normalizeInput(node.input || {});
    const errorType = this.classifyError(errorMessage);
    const patternId = crypto.createHash('md5').update(`${node.type}:${inputPattern}:${errorType}`).digest('hex');

    await neo4jService.executeQuery(
      `
      MERGE (ep:ErrorPattern {id: $patternId})
      ON CREATE SET
        ep.inputPattern = $inputPattern,
        ep.nodeType = $nodeType,
        ep.errorType = $errorType,
        ep.errorMessage = $errorMessage,
        ep.errorStack = $errorStack,
        ep.occurrences = 1,
        ep.lastOccurred = datetime($now),
        ep.createdAt = datetime($now)
      ON MATCH SET
        ep.occurrences = ep.occurrences + 1,
        ep.lastOccurred = datetime($now),
        ep.errorMessage = $errorMessage
      RETURN ep
      `,
      {
        patternId,
        inputPattern,
        nodeType: node.type,
        errorType,
        errorMessage,
        errorStack: errorStack || null,
        now: new Date().toISOString(),
      }
    );

    // Link error pattern to pipeline node
    await neo4jService.executeQuery(
      `
      MATCH (pn:PipelineNode {id: $nodeId})
      MATCH (ep:ErrorPattern {id: $patternId})
      MERGE (pn)-[:MATCHED_PATTERN]->(ep)
      RETURN pn, ep
      `,
      { nodeId: node.id, patternId }
    );

    logger.info('Error pattern recorded', { patternId, errorType, nodeType: node.type });
  }

  /**
   * Check if input pattern might lead to error
   */
  async checkForPotentialErrors(
    nodeType: string,
    input: Record<string, any>
  ): Promise<ErrorPattern[]> {
    const inputPattern = this.normalizeInput(input);

    const result = await neo4jService.executeQuery<{ ep: any }>(
      `
      MATCH (ep:ErrorPattern)
      WHERE ep.nodeType = $nodeType
        AND ep.inputPattern CONTAINS $inputPattern
        AND ep.occurrences >= 2
      RETURN ep
      ORDER BY ep.occurrences DESC
      LIMIT 5
      `,
      { nodeType, inputPattern }
    );

    return result.map((r) => ({
      id: r.ep.properties.id,
      inputPattern: r.ep.properties.inputPattern,
      errorType: r.ep.properties.errorType,
      errorMessage: r.ep.properties.errorMessage,
      occurrences: r.ep.properties.occurrences,
      lastOccurred: r.ep.properties.lastOccurred?.toString(),
      suggestedFix: r.ep.properties.suggestedFix,
      resolution: r.ep.properties.resolution,
    }));
  }

  /**
   * Add resolution to error pattern
   */
  async addErrorResolution(patternId: string, resolution: string, suggestedFix?: string): Promise<void> {
    await neo4jService.executeQuery(
      `
      MATCH (ep:ErrorPattern {id: $patternId})
      SET ep.resolution = $resolution, ep.suggestedFix = $suggestedFix
      RETURN ep
      `,
      { patternId, resolution, suggestedFix: suggestedFix || null }
    );

    logger.info('Error resolution added', { patternId });
  }

  /**
   * Get common error patterns
   */
  async getCommonErrorPatterns(limit: number = 10): Promise<ErrorPattern[]> {
    const result = await neo4jService.executeQuery<{ ep: any }>(
      `
      MATCH (ep:ErrorPattern)
      WHERE ep.occurrences >= 2
      RETURN ep
      ORDER BY ep.occurrences DESC
      LIMIT $limit
      `,
      { limit }
    );

    return result.map((r) => ({
      id: r.ep.properties.id,
      inputPattern: r.ep.properties.inputPattern,
      errorType: r.ep.properties.errorType,
      errorMessage: r.ep.properties.errorMessage,
      occurrences: r.ep.properties.occurrences,
      lastOccurred: r.ep.properties.lastOccurred?.toString(),
      suggestedFix: r.ep.properties.suggestedFix,
      resolution: r.ep.properties.resolution,
    }));
  }

  /**
   * Normalize input for pattern matching
   */
  private normalizeInput(input: Record<string, any>): string {
    const normalized: Record<string, string> = {};
    for (const [key, value] of Object.entries(input)) {
      if (typeof value === 'string') {
        // Remove specific values, keep structure
        if (key.toLowerCase().includes('url') || key.toLowerCase().includes('path')) {
          normalized[key] = '[URL/PATH]';
        } else if (key.toLowerCase().includes('token') || key.toLowerCase().includes('secret')) {
          normalized[key] = '[SECRET]';
        } else {
          normalized[key] = String(value).substring(0, 50);
        }
      } else if (typeof value === 'object') {
        normalized[key] = '[OBJECT]';
      } else {
        normalized[key] = String(value);
      }
    }
    return JSON.stringify(normalized);
  }

  /**
   * Classify error type from message
   */
  private classifyError(errorMessage: string): string {
    const lowerMessage = errorMessage.toLowerCase();

    if (lowerMessage.includes('authentication') || lowerMessage.includes('unauthorized') || lowerMessage.includes('401')) {
      return 'AUTH_ERROR';
    }
    if (lowerMessage.includes('not found') || lowerMessage.includes('404')) {
      return 'NOT_FOUND';
    }
    if (lowerMessage.includes('permission') || lowerMessage.includes('403') || lowerMessage.includes('access denied')) {
      return 'PERMISSION_ERROR';
    }
    if (lowerMessage.includes('timeout') || lowerMessage.includes('timed out')) {
      return 'TIMEOUT';
    }
    if (lowerMessage.includes('network') || lowerMessage.includes('connection') || lowerMessage.includes('econnrefused')) {
      return 'NETWORK_ERROR';
    }
    if (lowerMessage.includes('build') || lowerMessage.includes('compile') || lowerMessage.includes('syntax')) {
      return 'BUILD_ERROR';
    }
    if (lowerMessage.includes('test') || lowerMessage.includes('assertion')) {
      return 'TEST_ERROR';
    }
    if (lowerMessage.includes('deploy') || lowerMessage.includes('kubernetes') || lowerMessage.includes('docker')) {
      return 'DEPLOY_ERROR';
    }

    return 'UNKNOWN_ERROR';
  }
}

export const pipelineGraphService = new PipelineGraphService();
