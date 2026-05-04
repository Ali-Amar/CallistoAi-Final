import { redisService } from './redis.service.js';
import { neo4jService } from './neo4j.service.js';
import { chatPipelineStoreService } from './chat-pipeline-store.service.js';
import { logger } from '../utils/logger.js';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface ChatSession {
  sessionId: string;
  userId: string;
  projectId: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  summary?: string;
}

const SESSION_TTL = 60 * 60 * 24 * 7;
const MAX_CONTEXT_MESSAGES = 20;
const SESSION_KEY = (sessionId: string) => `chat:session:${sessionId}`;
const HISTORY_KEY = (sessionId: string) => `chat:history:${sessionId}`;
const USER_SESSIONS_KEY = (userId: string) => `chat:user:${userId}:sessions`;
const PROJECT_SESSIONS_KEY = (projectId: string) => `chat:project:${projectId}:sessions`;

class ChatMemoryService {
  private get redis() {
    return (redisService as any).client;
  }

  async createSession(userId: string, projectId: string): Promise<ChatSession> {
    const sessionId = `${userId}-${projectId}-${Date.now()}`;
    const session: ChatSession = {
      sessionId,
      userId,
      projectId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messageCount: 0,
    };

    await this.redis.setex(SESSION_KEY(sessionId), SESSION_TTL, JSON.stringify(session));
    await this.redis.sadd(USER_SESSIONS_KEY(userId), sessionId);
    await this.redis.sadd(PROJECT_SESSIONS_KEY(projectId), sessionId);
    await this.redis.expire(USER_SESSIONS_KEY(userId), SESSION_TTL);
    await this.redis.expire(PROJECT_SESSIONS_KEY(projectId), SESSION_TTL);

    await this.persistSessionToNeo4j(session);
    try {
      chatPipelineStoreService.initializeSession(sessionId, projectId);
    } catch (error) {
      logger.warn('Failed to initialize chat pipeline context', { sessionId, projectId, error });
    }
    logger.info('Chat session created', { sessionId, userId, projectId });
    return session;
  }

  async getSession(sessionId: string): Promise<ChatSession | null> {
    try {
      const data = await this.redis.get(SESSION_KEY(sessionId));
      if (!data) return null;
      return JSON.parse(data) as ChatSession;
    } catch (error) {
      logger.warn('Failed to get session from Redis', { sessionId, error });
      return null;
    }
  }

  async getUserSessions(userId: string, limit?: number, offset?: number): Promise<ChatSession[]> {
    try {
      let sessionIds = await this.redis.smembers(USER_SESSIONS_KEY(userId));
      const allSessions: ChatSession[] = [];
      
      for (const sid of sessionIds) {
        const session = await this.getSession(sid);
        if (session) allSessions.push(session);
      }
      
      const sorted = allSessions.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      
      if (limit || offset) {
        const start = offset || 0;
        const end = limit ? start + limit : undefined;
        return sorted.slice(start, end);
      }
      
      return sorted;
    } catch (error) {
      logger.warn('Failed to get user sessions', { userId, error });
      return [];
    }
  }

  async getProjectSessions(projectId: string): Promise<ChatSession[]> {
    try {
      const sessionIds = await this.redis.smembers(PROJECT_SESSIONS_KEY(projectId));
      const sessions: ChatSession[] = [];
      for (const sid of sessionIds) {
        const session = await this.getSession(sid);
        if (session) sessions.push(session);
      }
      return sessions.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } catch (error) {
      logger.warn('Failed to get project sessions', { projectId, error });
      return [];
    }
  }

  async appendMessage(sessionId: string, message: ChatMessage): Promise<void> {
    try {
      await this.redis.rpush(HISTORY_KEY(sessionId), JSON.stringify(message));
      await this.redis.expire(HISTORY_KEY(sessionId), SESSION_TTL);

      let session: ChatSession | null = null;
      const sessionData = await this.redis.get(SESSION_KEY(sessionId));
      if (sessionData) {
        session = JSON.parse(sessionData) as ChatSession;
        session.updatedAt = new Date().toISOString();
        session.messageCount = (session.messageCount || 0) + 1;
        await this.redis.setex(SESSION_KEY(sessionId), SESSION_TTL, JSON.stringify(session));
      }

      if (session?.projectId) {
        try {
          chatPipelineStoreService.recordMessage(sessionId, session.projectId, {
            role: message.role,
            content: message.content,
            metadata: message.metadata,
          });
        } catch (error) {
          logger.warn('Failed to persist chat message in sqlite pipeline history', {
            sessionId,
            projectId: session.projectId,
            error,
          });
        }
      }
    } catch (error) {
      logger.warn('Failed to append message', { sessionId, error });
    }
  }

  async getHistory(sessionId: string, limit: number = MAX_CONTEXT_MESSAGES): Promise<ChatMessage[]> {
    try {
      const total = await this.redis.llen(HISTORY_KEY(sessionId));
      const start = Math.max(0, total - limit);
      const rawMessages = await this.redis.lrange(HISTORY_KEY(sessionId), start, -1);
      return rawMessages.map((m: string) => JSON.parse(m) as ChatMessage);
    } catch (error) {
      logger.warn('Failed to get history', { sessionId, error });
      return [];
    }
  }

  async clearHistory(sessionId: string): Promise<void> {
    await this.redis.del(HISTORY_KEY(sessionId));
    logger.info('Chat history cleared', { sessionId });
  }

  async buildContextMessages(sessionId: string): Promise<Array<{ role: string; content: string }>> {
    const history = await this.getHistory(sessionId);
    return history.map(m => ({ role: m.role, content: m.content }));
  }

  private async persistSessionToNeo4j(session: ChatSession): Promise<void> {
    try {
      await neo4jService.executeQuery(
        `MERGE (cs:ChatSession {sessionId: $sessionId})
         ON CREATE SET cs.userId = $userId,
                       cs.projectId = $projectId,
                       cs.createdAt = $createdAt,
                       cs.messageCount = 0
         SET cs.updatedAt = $updatedAt
         WITH cs
         MATCH (p:Project {id: $projectId})
         MERGE (cs)-[:BELONGS_TO]->(p)`,
        {
          sessionId: session.sessionId,
          userId: session.userId,
          projectId: session.projectId,
          createdAt: session.createdAt,
          updatedAt: session.updatedAt,
        }
      );
    } catch (error) {
      logger.warn('Failed to persist session to Neo4j', { sessionId: session.sessionId, error });
    }
  }

  async updateSessionSummary(sessionId: string, summary: string): Promise<void> {
    try {
      const data = await this.redis.get(SESSION_KEY(sessionId));
      if (data) {
        const session: ChatSession = JSON.parse(data);
        session.summary = summary;
        session.updatedAt = new Date().toISOString();
        await this.redis.setex(SESSION_KEY(sessionId), SESSION_TTL, JSON.stringify(session));
      }
    } catch (error) {
      logger.warn('Failed to update session summary', { sessionId, error });
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    try {
      const session = await this.getSession(sessionId);
      if (session) {
        await this.redis.del(SESSION_KEY(sessionId));
        await this.redis.srem(USER_SESSIONS_KEY(session.userId), sessionId);
        await this.redis.srem(PROJECT_SESSIONS_KEY(session.projectId), sessionId);
        await this.redis.del(HISTORY_KEY(sessionId));
        await this.redis.del(`chat:session:${sessionId}:project-lock`);
        
        try {
          await neo4jService.executeQuery(
            `MATCH (cs:ChatSession {sessionId: $sessionId}) DETACH DELETE cs`,
            { sessionId }
          );
        } catch (error) {
          logger.warn('Failed to delete session from Neo4j', { sessionId, error });
        }
        
        logger.info('Session deleted', { sessionId });
      }
    } catch (error) {
      logger.error('Failed to delete session', { sessionId, error });
    }
  }

  async getSessionSummary(sessionId: string): Promise<{ summary?: string; lastMessage?: string } | null> {
    try {
      const session = await this.getSession(sessionId);
      if (!session) return null;
      
      const history = await this.getHistory(sessionId, 1);
      const lastMessage = history.length > 0 ? history[history.length - 1]!.content.substring(0, 100) : undefined;
      
      return {
        summary: session.summary,
        lastMessage,
      };
    } catch (error) {
      logger.warn('Failed to get session summary', { sessionId, error });
      return null;
    }
  }

  async getMessageCount(sessionId: string): Promise<number> {
    try {
      const count = await this.redis.llen(HISTORY_KEY(sessionId));
      return count || 0;
    } catch (error) {
      logger.warn('Failed to get message count', { sessionId, error });
      return 0;
    }
  }

  async lockProjectToSession(sessionId: string, projectId: string): Promise<void> {
    try {
      const session = await this.getSession(sessionId);
      if (!session) {
        throw new Error('Session not found');
      }
      
      const lockKey = `chat:session:${sessionId}:project-lock`;
      await this.redis.setex(lockKey, SESSION_TTL, JSON.stringify({ projectId, lockedAt: new Date().toISOString() }));
      
      try {
        await neo4jService.executeQuery(
          `MATCH (cs:ChatSession {sessionId: $sessionId})
           SET cs.isProjectLocked = true, cs.lockedProjectId = $projectId, cs.lockedAt = datetime()`,
          { sessionId, projectId }
        );
      } catch (error) {
        logger.warn('Failed to persist project lock to Neo4j', { sessionId, projectId, error });
      }
      
      logger.info('Project locked to session', { sessionId, projectId });
    } catch (error) {
      logger.error('Failed to lock project to session', { sessionId, projectId, error });
      throw error;
    }
  }

  async unlockProjectFromSession(sessionId: string): Promise<void> {
    try {
      const lockKey = `chat:session:${sessionId}:project-lock`;
      await this.redis.del(lockKey);
      
      try {
        await neo4jService.executeQuery(
          `MATCH (cs:ChatSession {sessionId: $sessionId})
           SET cs.isProjectLocked = false, cs.lockedProjectId = null, cs.lockedAt = null`,
          { sessionId }
        );
      } catch (error) {
        logger.warn('Failed to persist project unlock to Neo4j', { sessionId, error });
      }
      
      logger.info('Project unlocked from session', { sessionId });
    } catch (error) {
      logger.error('Failed to unlock project from session', { sessionId, error });
      throw error;
    }
  }

  async getProjectLock(sessionId: string): Promise<{ projectId: string; lockedAt: string } | null> {
    try {
      const lockKey = `chat:session:${sessionId}:project-lock`;
      const lockData = await this.redis.get(lockKey);
      return lockData ? JSON.parse(lockData) : null;
    } catch (error) {
      logger.warn('Failed to get project lock', { sessionId, error });
      return null;
    }
  }
}

export const chatMemoryService = new ChatMemoryService();
