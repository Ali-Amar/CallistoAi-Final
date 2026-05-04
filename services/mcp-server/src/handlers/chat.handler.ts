/**
 * Chat MCP Handler
 * Handles chat-session related MCP tool calls
 */

import { logger } from '../utils/logger.js';

interface HandlerResult {
  success: boolean;
  [key: string]: unknown;
}

export class ChatHandler {
  private apiBaseUrl: string;
  private apiAuthToken: string | undefined;

  constructor() {
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';
    this.apiAuthToken = process.env.API_AUTH_TOKEN;
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiAuthToken) {
      headers.Authorization = `Bearer ${this.apiAuthToken}`;
    }

    return headers;
  }

  private async requestJson(path: string, init?: RequestInit, failureLabel?: string): Promise<HandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}${path}`, {
        ...init,
        headers: {
          ...this.buildHeaders(),
          ...(init?.headers || {}),
        },
      });

      return await response.json() as HandlerResult;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error(failureLabel || 'Chat request failed', { error: errorMessage, path });
      return { success: false, error: errorMessage };
    }
  }

  async handleCreateChatSession(args: { projectId: string; projectName?: string }): Promise<HandlerResult> {
    return this.requestJson('/api/chat/sessions', {
      method: 'POST',
      body: JSON.stringify(args),
    }, 'Create chat session failed');
  }

  async handleListChatSessions(): Promise<HandlerResult> {
    return this.requestJson('/api/chat/sessions', undefined, 'List chat sessions failed');
  }

  async handleGetChatSession(args: { sessionId: string }): Promise<HandlerResult> {
    return this.requestJson(`/api/chat/sessions/${encodeURIComponent(args.sessionId)}`, undefined, 'Get chat session failed');
  }

  async handleGetChatHistory(args: { sessionId: string; limit?: number }): Promise<HandlerResult> {
    const params = new URLSearchParams();
    if (typeof args.limit === 'number') {
      params.set('limit', String(args.limit));
    }

    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/history${params.size ? `?${params.toString()}` : ''}`,
      undefined,
      'Get chat history failed'
    );
  }

  async handleGetChatPipelineContext(args: { sessionId: string; limit?: number }): Promise<HandlerResult> {
    const params = new URLSearchParams();
    if (typeof args.limit === 'number') {
      params.set('limit', String(args.limit));
    }

    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/pipeline-context${params.size ? `?${params.toString()}` : ''}`,
      undefined,
      'Get chat pipeline context failed'
    );
  }

  async handleGetChatFilteredLogs(args: {
    sessionId: string;
    limit?: number;
    sinceMinutes?: number;
    statuses?: string[];
    eventTypes?: string[];
    sources?: Array<'sqlite' | 'neo4j'>;
  }): Promise<HandlerResult> {
    const params = new URLSearchParams();
    if (typeof args.limit === 'number') params.set('limit', String(args.limit));
    if (typeof args.sinceMinutes === 'number') params.set('sinceMinutes', String(args.sinceMinutes));
    if (args.statuses?.length) params.set('statuses', args.statuses.join(','));
    if (args.eventTypes?.length) params.set('eventTypes', args.eventTypes.join(','));
    if (args.sources?.length) params.set('sources', args.sources.join(','));

    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/filtered-logs${params.size ? `?${params.toString()}` : ''}`,
      undefined,
      'Get chat filtered logs failed'
    );
  }

  async handleUpdateChatPipelineContext(args: Record<string, unknown> & { sessionId: string }): Promise<HandlerResult> {
    const { sessionId, ...body } = args;
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(sessionId)}/pipeline-context`,
      { method: 'POST', body: JSON.stringify(body) },
      'Update chat pipeline context failed'
    );
  }

  async handleAppendChatMessage(args: { sessionId: string; role: 'user' | 'assistant' | 'system'; content: string; metadata?: Record<string, unknown> }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({
          role: args.role,
          content: args.content,
          metadata: args.metadata,
        }),
      },
      'Append chat message failed'
    );
  }

  async handleClearChatHistory(args: { sessionId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/history`,
      { method: 'DELETE' },
      'Clear chat history failed'
    );
  }

  async handleDeleteChatSession(args: { sessionId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}`,
      { method: 'DELETE' },
      'Delete chat session failed'
    );
  }

  async handleListUserChats(args: { limit?: number; offset?: number }): Promise<HandlerResult> {
    const params = new URLSearchParams();
    if (typeof args.limit === 'number') params.set('limit', String(args.limit));
    if (typeof args.offset === 'number') params.set('offset', String(args.offset));

    return this.requestJson(
      `/api/chat/user/chats${params.size ? `?${params.toString()}` : ''}`,
      undefined,
      'List user chats failed'
    );
  }

  async handleLockChatProject(args: { sessionId: string; projectId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/lock-project`,
      { method: 'POST', body: JSON.stringify({ projectId: args.projectId }) },
      'Lock chat project failed'
    );
  }

  async handleUnlockChatProject(args: { sessionId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/unlock-project`,
      { method: 'POST' },
      'Unlock chat project failed'
    );
  }

  async handleGetChatProjectLock(args: { sessionId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/project-lock`,
      undefined,
      'Get chat project lock failed'
    );
  }

  async handleGetChatGraph(args: { sessionId: string }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/graph`,
      undefined,
      'Get chat graph failed'
    );
  }

  async handleAddChatGraphNode(args: { sessionId: string; nodes: Array<Record<string, unknown>>; edges?: Array<Record<string, unknown>> }): Promise<HandlerResult> {
    return this.requestJson(
      `/api/chat/sessions/${encodeURIComponent(args.sessionId)}/graph/nodes`,
      { method: 'POST', body: JSON.stringify({ nodes: args.nodes, edges: args.edges }) },
      'Add chat graph nodes failed'
    );
  }

  async handleStreamChatSession(args: { sessionId: string; message: string; projectContext?: string }): Promise<HandlerResult> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/chat/sessions/${encodeURIComponent(args.sessionId)}/stream`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({ message: args.message, projectContext: args.projectContext }),
      });

      const raw = await response.text();
      if (!response.ok) {
        return { success: false, error: `Chat stream failed: ${response.status}`, raw };
      }

      return { success: true, raw };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Stream chat session failed', { error: errorMessage, sessionId: args.sessionId });
      return { success: false, error: errorMessage };
    }
  }
}