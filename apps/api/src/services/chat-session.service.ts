import { neo4jService } from './neo4j.service.js';
import { chatMemoryService } from './chat-memory.service.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

export interface DependencyNode {
  id: string;
  label: string;
  type: 'service' | 'package' | 'tool' | 'environment' | 'step';
  status: 'unknown' | 'healthy' | 'error' | 'pending';
  metadata?: Record<string, any>;
}

export interface DependencyEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  type: 'depends_on' | 'triggers' | 'uses' | 'produces';
}

export interface ProjectDependencyGraph {
  projectId: string;
  sessionId: string;
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  lastUpdated: string;
}

export interface ChatSessionWithGraph {
  sessionId: string;
  userId: string;
  projectId: string;
  projectName?: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  summary?: string;
  graph: ProjectDependencyGraph;
}

class ChatSessionService {
  async createSessionWithGraph(userId: string, projectId: string, projectName?: string): Promise<ChatSessionWithGraph> {
    const session = await chatMemoryService.createSession(userId, projectId);
    const graph = await this.initializeProjectGraph(session.sessionId, projectId);

    await this.persistProjectLinkInNeo4j(session.sessionId, userId, projectId, projectName);

    return {
      ...session,
      projectName,
      graph,
    };
  }

  async getSessionWithGraph(sessionId: string): Promise<ChatSessionWithGraph | null> {
    const session = await chatMemoryService.getSession(sessionId);
    if (!session) return null;
    const graph = await this.getProjectGraph(sessionId, session.projectId);
    return { ...session, graph };
  }

  async getUserSessionsWithGraphs(userId: string): Promise<ChatSessionWithGraph[]> {
    const sessions = await chatMemoryService.getUserSessions(userId);
    const result: ChatSessionWithGraph[] = [];
    for (const s of sessions) {
      const graph = await this.getProjectGraph(s.sessionId, s.projectId);
      result.push({ ...s, graph });
    }
    return result;
  }

  async addDependencyNode(sessionId: string, projectId: string, node: Omit<DependencyNode, 'id'>): Promise<DependencyNode> {
    const fullNode: DependencyNode = { ...node, id: uuidv4() };
    try {
      await neo4jService.executeQuery(
        `MERGE (n:DepNode {id: $id})
         SET n.label = $label,
             n.type = $type,
             n.status = $status,
             n.metadata = $metadata,
             n.sessionId = $sessionId,
             n.projectId = $projectId,
             n.updatedAt = datetime()
         ON CREATE SET n.createdAt = datetime()`,
        {
          id: fullNode.id,
          label: fullNode.label,
          type: fullNode.type,
          status: fullNode.status,
          metadata: JSON.stringify(fullNode.metadata || {}),
          sessionId,
          projectId,
        }
      );
      logger.info('Dependency node added', { nodeId: fullNode.id, sessionId });
    } catch (error) {
      logger.warn('Failed to persist dependency node to Neo4j', { error });
    }
    return fullNode;
  }

  async addDependencyEdge(sessionId: string, projectId: string, edge: Omit<DependencyEdge, 'id'>): Promise<DependencyEdge> {
    const fullEdge: DependencyEdge = { ...edge, id: uuidv4() };
    try {
      await neo4jService.executeQuery(
        `MATCH (src:DepNode {id: $source, sessionId: $sessionId})
         MATCH (tgt:DepNode {id: $target, sessionId: $sessionId})
         MERGE (src)-[r:${fullEdge.type.toUpperCase()} {edgeId: $edgeId}]->(tgt)
         SET r.label = $label, r.updatedAt = datetime()
         ON CREATE SET r.createdAt = datetime()`,
        {
          source: fullEdge.source,
          target: fullEdge.target,
          sessionId,
          edgeId: fullEdge.id,
          label: fullEdge.label,
        }
      );
    } catch (error) {
      logger.warn('Failed to persist dependency edge to Neo4j', { error });
    }
    return fullEdge;
  }

  async getProjectGraph(sessionId: string, projectId: string): Promise<ProjectDependencyGraph> {
    try {
      const nodeRecords = await neo4jService.executeQuery<any>(
        `MATCH (n:DepNode {sessionId: $sessionId})
         RETURN n.id as id, n.label as label, n.type as type, n.status as status, n.metadata as metadata`,
        { sessionId }
      );

      const edgeRecords = await neo4jService.executeQuery<any>(
        `MATCH (src:DepNode {sessionId: $sessionId})-[r]->(tgt:DepNode {sessionId: $sessionId})
         RETURN r.edgeId as id, src.id as source, tgt.id as target, r.label as label, type(r) as rtype`,
        { sessionId }
      );

      const nodes: DependencyNode[] = nodeRecords.map((r: any) => ({
        id: r.id,
        label: r.label,
        type: r.type,
        status: r.status,
        metadata: r.metadata ? JSON.parse(r.metadata) : {},
      }));

      const edges: DependencyEdge[] = edgeRecords.map((r: any) => ({
        id: r.id,
        source: r.source,
        target: r.target,
        label: r.label,
        type: (r.rtype as string).toLowerCase() as DependencyEdge['type'],
      }));

      return { projectId, sessionId, nodes, edges, lastUpdated: new Date().toISOString() };
    } catch (error) {
      logger.warn('Failed to get project graph from Neo4j', { sessionId, error });
      return { projectId, sessionId, nodes: [], edges: [], lastUpdated: new Date().toISOString() };
    }
  }

  async updateNodeStatus(sessionId: string, nodeId: string, status: DependencyNode['status']): Promise<void> {
    try {
      await neo4jService.executeQuery(
        `MATCH (n:DepNode {id: $nodeId, sessionId: $sessionId})
         SET n.status = $status, n.updatedAt = datetime()`,
        { nodeId, sessionId, status }
      );
    } catch (error) {
      logger.warn('Failed to update node status', { nodeId, error });
    }
  }

  private async initializeProjectGraph(sessionId: string, projectId: string): Promise<ProjectDependencyGraph> {
    return { projectId, sessionId, nodes: [], edges: [], lastUpdated: new Date().toISOString() };
  }

  private async persistProjectLinkInNeo4j(sessionId: string, userId: string, projectId: string, projectName?: string): Promise<void> {
    try {
      await neo4jService.executeQuery(
        `MERGE (cs:ChatSession {sessionId: $sessionId})
         ON CREATE SET cs.createdAt = datetime()
         SET cs.userId = $userId, cs.projectId = $projectId, cs.projectName = $projectName, cs.updatedAt = datetime()
         WITH cs
         MERGE (proj:Project {id: $projectId})
         ON CREATE SET proj.name = $projectName, proj.createdAt = datetime()
         MERGE (cs)-[:BELONGS_TO]->(proj)`,
        { sessionId, userId, projectId, projectName: projectName || projectId }
      );
    } catch (error) {
      logger.warn('Failed to persist project link in Neo4j', { sessionId, error });
    }
  }
}

export const chatSessionService = new ChatSessionService();
