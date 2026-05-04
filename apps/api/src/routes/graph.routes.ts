import type { Request, Response, NextFunction } from 'express';
import express from 'express';
import { logger } from '../utils/logger.js';
import { neo4jService } from '../services/neo4j.service.js';

const router = express.Router();

export interface GraphNode {
  id: string;
  label: string;
  type: 'Service' | 'Build' | 'Environment' | 'Error' | 'Dependency';
  properties: Record<string, any>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  type: string;
}

export interface FullGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    totalNodes: number;
    totalEdges: number;
    nodeTypes: Record<string, number>;
    edgeTypes: Record<string, number>;
  };
}

/**
 * GET /api/graph/full
 * Get complete graph with all nodes and edges from Neo4j
 */
router.get('/full', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const session = (neo4jService as any).getSession();
    
    // Fetch all nodes
    const nodesQuery = `
      MATCH (n)
      RETURN {
        id: id(n),
        label: COALESCE(n.name, n.taskId, n.serviceName, labels(n)[0]),
        type: labels(n)[0],
        properties: properties(n)
      } as node
    `;

    const nodesResult = await session.run(nodesQuery);
    const nodes: GraphNode[] = nodesResult.records.map((record: any) => {
      const node = record.get('node');
      return {
        id: `node_${node.id}`,
        label: node.label || 'Unknown',
        type: node.type,
        properties: node.properties,
      };
    });

    // Fetch all relationships
    const edgesQuery = `
      MATCH (s)-[r]->(t)
      RETURN {
        id: id(r),
        source: id(s),
        target: id(t),
        type: type(r),
        properties: properties(r)
      } as edge
    `;

    const edgesResult = await session.run(edgesQuery);
    const edges: GraphEdge[] = edgesResult.records.map((record: any) => {
      const edge = record.get('edge');
      return {
        id: `edge_${edge.id}`,
        source: `node_${edge.source}`,
        target: `node_${edge.target}`,
        label: edge.type,
        type: edge.type,
      };
    });

    await session.close();

    // Calculate metadata
    const nodeTypes: Record<string, number> = {};
    const edgeTypes: Record<string, number> = {};

    nodes.forEach(node => {
      nodeTypes[node.type] = (nodeTypes[node.type] || 0) + 1;
    });

    edges.forEach(edge => {
      edgeTypes[edge.type] = (edgeTypes[edge.type] || 0) + 1;
    });

    const graph: FullGraph = {
      nodes,
      edges,
      metadata: {
        totalNodes: nodes.length,
        totalEdges: edges.length,
        nodeTypes,
        edgeTypes,
      },
    };

    logger.info('Full graph fetched', { 
      nodes: nodes.length, 
      edges: edges.length,
      nodeTypes,
      edgeTypes,
    });

    res.json(graph);
  } catch (error) {
    logger.error('Failed to fetch full graph', error);
    next(error);
  }
});

/**
 * GET /api/graph/subgraph/:serviceName
 * Get subgraph for a specific service with its dependencies
 */
router.get('/subgraph/:serviceName', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { serviceName } = req.params;
    const session = (neo4jService as any).getSession();
    
    // Fetch service node and all connected nodes
    const nodesQuery = `
      MATCH (service:Service {name: $serviceName})
      OPTIONAL MATCH (service)-[*1..2]-(n)
      WITH COLLECT(DISTINCT n) + [service] as nodes
      UNWIND nodes as node
      RETURN {
        id: id(node),
        label: COALESCE(node.name, node.taskId, node.serviceName, labels(node)[0]),
        type: labels(node)[0],
        properties: properties(node)
      } as nodeData
    `;

    const nodesResult = await session.run(nodesQuery, { serviceName });
    const nodes: GraphNode[] = nodesResult.records.map((record: any) => {
      const node = record.get('nodeData');
      return {
        id: `node_${node.id}`,
        label: node.label || 'Unknown',
        type: node.type,
        properties: node.properties,
      };
    });

    // Fetch relationships between these nodes
    const nodeIds = nodes.map(n => n.id.replace('node_', '')).join(',');
    const edgesQuery = `
      MATCH (s)-[r]->(t)
      WHERE id(s) IN [${nodeIds}] AND id(t) IN [${nodeIds}]
      RETURN {
        id: id(r),
        source: id(s),
        target: id(t),
        type: type(r),
        properties: properties(r)
      } as edge
    `;

    const edgesResult = await session.run(edgesQuery);
    const edges: GraphEdge[] = edgesResult.records.map((record: any) => {
      const edge = record.get('edge');
      return {
        id: `edge_${edge.id}`,
        source: `node_${edge.source}`,
        target: `node_${edge.target}`,
        label: edge.type,
        type: edge.type,
      };
    });

    await session.close();

    // Calculate metadata
    const nodeTypes: Record<string, number> = {};
    const edgeTypes: Record<string, number> = {};

    nodes.forEach(node => {
      nodeTypes[node.type] = (nodeTypes[node.type] || 0) + 1;
    });

    edges.forEach(edge => {
      edgeTypes[edge.type] = (edgeTypes[edge.type] || 0) + 1;
    });

    const graph: FullGraph = {
      nodes,
      edges,
      metadata: {
        totalNodes: nodes.length,
        totalEdges: edges.length,
        nodeTypes,
        edgeTypes,
      },
    };

    logger.info('Subgraph fetched', { serviceName, nodes: nodes.length, edges: edges.length });

    res.json(graph);
  } catch (error) {
    logger.error('Failed to fetch subgraph', error);
    next(error);
  }
});

router.get('/pipeline/:taskId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { taskId } = req.params;
    const session = (neo4jService as any).getSession();

    const query = `
      MATCH (b:Build {taskId: $taskId})
      OPTIONAL MATCH (b)-[r1:BUILT_FROM]->(s:Service)
      OPTIONAL MATCH (b)-[r2:DEPLOYED_TO]->(e:Environment)
      OPTIONAL MATCH (b)-[r3:HAS_ERROR]->(err:Error)
      OPTIONAL MATCH (b)<-[r4:DEPENDS_ON]-(dep:Service)
      WITH b, s, e, COLLECT(DISTINCT err) as errors, COLLECT(DISTINCT dep) as deps
      RETURN {
        nodes: [
          {id: b.taskId, type: 'build', label: b.serviceName + ' Build', status: b.status, timestamp: b.createdAt},
          {id: s.name, type: 'service', label: s.name, status: 'active'}
        ] + [x IN errors | {id: x.id, type: 'error', label: x.message, status: 'failed'}]
          + CASE WHEN e IS NOT NULL THEN [{id: e.name, type: 'deploy', label: e.name, status: 'completed'}] ELSE [] END,
        edges: [
          {id: 'e1', source: b.taskId, target: s.name, label: 'BUILT_FROM'}
        ] + CASE WHEN e IS NOT NULL THEN [{id: 'e2', source: b.taskId, target: e.name, label: 'DEPLOYED_TO'}] ELSE [] END
          + [idx IN RANGE(0, SIZE(errors)-1) | {id: 'err' + idx, source: b.taskId, target: errors[idx].id, label: 'HAS_ERROR'}]
      } as pipeline
    `;

    const result = await session.run(query, { taskId });
    
    if (result.records.length === 0) {
      const fallbackNodes = [
        { id: taskId, type: 'build', label: 'Build Task', status: 'pending', timestamp: new Date().toISOString() },
      ];
      const fallbackEdges: { id: string; source: string; target: string; label: string }[] = [];
      
      await session.close();
      res.json({ nodes: fallbackNodes, edges: fallbackEdges });
      return;
    }

    const pipeline = result.records[0].get('pipeline');
    const nodes = (pipeline.nodes || []).filter((n: unknown) => n !== null);
    const edges = (pipeline.edges || []).filter((e: unknown) => e !== null);

    await session.close();

    logger.info('Pipeline graph fetched', { taskId, nodes: nodes.length, edges: edges.length });

    res.json({ nodes, edges });
  } catch (error) {
    logger.error('Failed to fetch pipeline graph', error);
    
    res.json({
      nodes: [
        { id: req.params.taskId, type: 'build', label: 'Build Task', status: 'pending' },
      ],
      edges: [],
    });
  }
});

export default router;
