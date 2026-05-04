/**
 * Chat MCP Tools
 * MCP tools for Callisto chat session operations
 */

import { z } from 'zod';

export const chatTools = {
  create_chat_session: {
    name: 'create_chat_session',
    description: 'Create a new chat session bound to a project.',
    inputSchema: z.object({
      projectId: z.string().describe('Project identifier to bind the session to'),
      projectName: z.string().optional().describe('Optional display name for the project'),
    }),
  },

  list_chat_sessions: {
    name: 'list_chat_sessions',
    description: 'List chat sessions for the authenticated user.',
    inputSchema: z.object({}),
  },

  get_chat_session: {
    name: 'get_chat_session',
    description: 'Get metadata for a single chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
    }),
  },

  get_chat_history: {
    name: 'get_chat_history',
    description: 'Get the persisted message history for a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
      limit: z.number().int().positive().max(500).default(100).describe('Maximum number of messages to return'),
    }),
  },

  get_chat_pipeline_context: {
    name: 'get_chat_pipeline_context',
    description: 'Get pipeline context, recent history, and filtered logs for a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
      limit: z.number().int().positive().max(200).default(30).describe('Maximum number of events to return'),
    }),
  },

  get_chat_filtered_logs: {
    name: 'get_chat_filtered_logs',
    description: 'Get filtered pipeline logs for a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
      limit: z.number().int().positive().max(200).default(30).describe('Maximum number of logs to return'),
      sinceMinutes: z.number().int().positive().optional().describe('Only return logs newer than this many minutes'),
      statuses: z.array(z.string()).optional().describe('Filter by step statuses'),
      eventTypes: z.array(z.string()).optional().describe('Filter by event types'),
      sources: z.array(z.enum(['sqlite', 'neo4j'])).optional().describe('Filter by log source'),
    }),
  },

  update_chat_pipeline_context: {
    name: 'update_chat_pipeline_context',
    description: 'Update pipeline context for a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
      pipelineId: z.string().optional().describe('Pipeline ID'),
      currentStep: z.string().optional().describe('Current pipeline step'),
      currentAgent: z.string().optional().describe('Current agent name'),
      pipelineStatus: z.enum(['pending', 'running', 'paused', 'completed', 'failed']).optional().describe('Pipeline status'),
      context: z.record(z.unknown()).optional().describe('Structured pipeline context object'),
      event: z.object({
        stepName: z.string(),
        status: z.enum(['pending', 'running', 'completed', 'failed', 'info']),
        agent: z.string().optional(),
        message: z.string().optional(),
        metadata: z.record(z.unknown()).optional(),
      }).optional().describe('Pipeline event payload'),
    }),
  },

  append_chat_message: {
    name: 'append_chat_message',
    description: 'Append a message to a chat session history.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
      role: z.enum(['user', 'assistant', 'system']).describe('Message role'),
      content: z.string().describe('Message content'),
      metadata: z.record(z.unknown()).optional().describe('Optional message metadata'),
    }),
  },

  clear_chat_history: {
    name: 'clear_chat_history',
    description: 'Clear the stored message history for a chat session without deleting the session itself.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
    }),
  },

  delete_chat_session: {
    name: 'delete_chat_session',
    description: 'Delete a chat session and all associated CI/CD state.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
    }),
  },

  list_user_chats: {
    name: 'list_user_chats',
    description: 'List the current user chat history with summaries and metadata.',
    inputSchema: z.object({
      limit: z.number().int().positive().max(200).default(50).describe('Maximum number of chats to return'),
      offset: z.number().int().min(0).default(0).describe('Pagination offset'),
    }),
  },

  lock_chat_project: {
    name: 'lock_chat_project',
    description: 'Lock a project to a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
      projectId: z.string().describe('Project identifier to lock'),
    }),
  },

  unlock_chat_project: {
    name: 'unlock_chat_project',
    description: 'Remove the project lock from a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
    }),
  },

  get_chat_project_lock: {
    name: 'get_chat_project_lock',
    description: 'Get the current project lock for a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
    }),
  },

  get_chat_graph: {
    name: 'get_chat_graph',
    description: 'Get the graph view for a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
    }),
  },

  add_chat_graph_node: {
    name: 'add_chat_graph_node',
    description: 'Add graph nodes or relationships for a chat session.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
      nodes: z.array(z.record(z.unknown())).describe('Graph nodes to add'),
      edges: z.array(z.record(z.unknown())).optional().describe('Graph edges to add'),
    }),
  },

  stream_chat_session: {
    name: 'stream_chat_session',
    description: 'Stream chat responses for a session and return the raw event stream payload.',
    inputSchema: z.object({
      sessionId: z.string().describe('Chat session ID'),
      message: z.string().describe('User message to stream through the chat agent'),
      projectContext: z.string().optional().describe('Optional project context prompt'),
    }),
  },
};

export type ChatToolName = keyof typeof chatTools;