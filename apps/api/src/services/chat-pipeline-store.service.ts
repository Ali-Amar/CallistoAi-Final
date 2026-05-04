import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import neo4j from 'neo4j-driver';
import { neo4jService } from './neo4j.service.js';
import { logger } from '../utils/logger.js';

export type PipelineStatus = 'idle' | 'running' | 'completed' | 'failed' | 'paused';
export type PipelineStepStatus = 'pending' | 'running' | 'completed' | 'failed' | 'info';

interface PipelineContextRow {
  session_id: string;
  project_id: string;
  pipeline_id: string | null;
  current_step: string | null;
  current_agent: string | null;
  pipeline_status: string;
  context_json: string;
  updated_at: string;
  neo4j_synced_at: string | null;
}

interface PipelineHistoryRow {
  id: number;
  session_id: string;
  project_id: string;
  pipeline_id: string | null;
  event_type: string;
  step_name: string | null;
  step_agent: string | null;
  step_status: string | null;
  role: string | null;
  content: string | null;
  metadata_json: string;
  created_at: string;
}

export interface PipelineStepEvent {
  stepName: string;
  status: PipelineStepStatus;
  agent?: string;
  message?: string;
  metadata?: Record<string, unknown>;
}

export interface PipelineContextUpdate {
  pipelineId?: string;
  currentStep?: string;
  currentAgent?: string;
  pipelineStatus?: PipelineStatus;
  context?: Record<string, unknown>;
  event?: PipelineStepEvent;
}

export interface ChatPipelineContext {
  sessionId: string;
  projectId: string;
  pipelineId?: string;
  currentStep?: string;
  currentAgent?: string;
  pipelineStatus: PipelineStatus;
  context: Record<string, unknown>;
  updatedAt: string;
  neo4jSyncedAt?: string;
}

export interface ChatPipelineHistoryEntry {
  id: number;
  sessionId: string;
  projectId: string;
  pipelineId?: string;
  eventType: string;
  stepName?: string;
  stepAgent?: string;
  stepStatus?: string;
  role?: string;
  content?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PipelineLogFilter {
  limit?: number;
  statuses?: string[];
  eventTypes?: string[];
  messageRoles?: Array<'user' | 'assistant' | 'system'>;
  sinceMinutes?: number;
  sources?: Array<'sqlite' | 'neo4j'>;
}

export interface FilteredPipelineLog {
  source: 'sqlite' | 'neo4j';
  eventType: string;
  timestamp: string;
  stepName?: string;
  stepStatus?: string;
  stepAgent?: string;
  role?: string;
  content?: string;
  metadata: Record<string, unknown>;
}

interface MessageSnapshot {
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: Record<string, unknown>;
}

class ChatPipelineStoreService {
  private readonly db: Database.Database;
  private readonly dbPath: string;

  constructor() {
    const configuredPath = process.env.CALLISTO_CHAT_SQLITE_PATH;
    this.dbPath = configuredPath
      ? path.resolve(configuredPath)
      : path.join(process.cwd(), 'storage', 'callisto-chat-history.db');

    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });

    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.initializeSchema();

    logger.info('Chat pipeline SQLite store initialized', { dbPath: this.dbPath });
  }

  getDatabasePath(): string {
    return this.dbPath;
  }

  initializeSession(sessionId: string, projectId: string): void {
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO chat_pipeline_context (
          session_id,
          project_id,
          pipeline_status,
          context_json,
          updated_at
        ) VALUES (
          @session_id,
          @project_id,
          @pipeline_status,
          @context_json,
          @updated_at
        )
        ON CONFLICT(session_id) DO UPDATE SET
          project_id = excluded.project_id,
          updated_at = excluded.updated_at`
      )
      .run({
        session_id: sessionId,
        project_id: projectId,
        pipeline_status: 'idle',
        context_json: '{}',
        updated_at: now,
      });
  }

  recordMessage(sessionId: string, projectId: string, message: MessageSnapshot): void {
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO chat_pipeline_history (
          session_id,
          project_id,
          event_type,
          role,
          content,
          metadata_json,
          created_at
        ) VALUES (
          @session_id,
          @project_id,
          @event_type,
          @role,
          @content,
          @metadata_json,
          @created_at
        )`
      )
      .run({
        session_id: sessionId,
        project_id: projectId,
        event_type: 'message',
        role: message.role,
        content: message.content,
        metadata_json: JSON.stringify(message.metadata || {}),
        created_at: now,
      });
  }

  async updatePipelineContext(
    sessionId: string,
    projectId: string,
    update: PipelineContextUpdate
  ): Promise<ChatPipelineContext> {
    const existing = this.getPipelineContext(sessionId);
    const now = new Date().toISOString();

    const mergedContext: Record<string, unknown> = {
      ...(existing?.context || {}),
      ...(update.context || {}),
    };

    const nextContext: ChatPipelineContext = {
      sessionId,
      projectId,
      pipelineId: update.pipelineId ?? existing?.pipelineId,
      currentStep: update.currentStep ?? existing?.currentStep,
      currentAgent: update.currentAgent ?? existing?.currentAgent,
      pipelineStatus: update.pipelineStatus ?? existing?.pipelineStatus ?? 'idle',
      context: mergedContext,
      updatedAt: now,
      neo4jSyncedAt: existing?.neo4jSyncedAt,
    };

    this.db
      .prepare(
        `INSERT INTO chat_pipeline_context (
          session_id,
          project_id,
          pipeline_id,
          current_step,
          current_agent,
          pipeline_status,
          context_json,
          updated_at
        ) VALUES (
          @session_id,
          @project_id,
          @pipeline_id,
          @current_step,
          @current_agent,
          @pipeline_status,
          @context_json,
          @updated_at
        )
        ON CONFLICT(session_id) DO UPDATE SET
          project_id = excluded.project_id,
          pipeline_id = excluded.pipeline_id,
          current_step = excluded.current_step,
          current_agent = excluded.current_agent,
          pipeline_status = excluded.pipeline_status,
          context_json = excluded.context_json,
          updated_at = excluded.updated_at`
      )
      .run({
        session_id: nextContext.sessionId,
        project_id: nextContext.projectId,
        pipeline_id: nextContext.pipelineId || null,
        current_step: nextContext.currentStep || null,
        current_agent: nextContext.currentAgent || null,
        pipeline_status: nextContext.pipelineStatus,
        context_json: JSON.stringify(nextContext.context || {}),
        updated_at: nextContext.updatedAt,
      });

    if (update.event) {
      this.recordPipelineEvent(sessionId, projectId, update, now);
    } else {
      this.recordContextUpdate(sessionId, projectId, update, now);
    }

    await this.syncContextToNeo4j(nextContext, update.event).catch((error) => {
      logger.warn('Failed to sync pipeline context to Neo4j', {
        sessionId,
        projectId,
        error,
      });
    });

    const syncedAt = new Date().toISOString();
    this.db
      .prepare('UPDATE chat_pipeline_context SET neo4j_synced_at = @syncedAt WHERE session_id = @sessionId')
      .run({ syncedAt, sessionId });

    return {
      ...nextContext,
      neo4jSyncedAt: syncedAt,
    };
  }

  getPipelineContext(sessionId: string): ChatPipelineContext | null {
    const row = this.db
      .prepare('SELECT * FROM chat_pipeline_context WHERE session_id = ?')
      .get(sessionId) as PipelineContextRow | undefined;

    if (!row) {
      return null;
    }

    return {
      sessionId: row.session_id,
      projectId: row.project_id,
      pipelineId: row.pipeline_id || undefined,
      currentStep: row.current_step || undefined,
      currentAgent: row.current_agent || undefined,
      pipelineStatus: this.normalizePipelineStatus(row.pipeline_status),
      context: this.safeParseJson<Record<string, unknown>>(row.context_json, {}),
      updatedAt: row.updated_at,
      neo4jSyncedAt: row.neo4j_synced_at || undefined,
    };
  }

  getPipelineHistory(sessionId: string, limit: number = 40): ChatPipelineHistoryEntry[] {
    const safeLimit = Number.isFinite(limit) ? Math.max(1, Math.min(limit, 200)) : 40;
    const rows = this.db
      .prepare(
        `SELECT *
         FROM chat_pipeline_history
         WHERE session_id = ?
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(sessionId, safeLimit) as PipelineHistoryRow[];

    return rows
      .reverse()
      .map((row) => ({
        id: row.id,
        sessionId: row.session_id,
        projectId: row.project_id,
        pipelineId: row.pipeline_id || undefined,
        eventType: row.event_type,
        stepName: row.step_name || undefined,
        stepAgent: row.step_agent || undefined,
        stepStatus: row.step_status || undefined,
        role: row.role || undefined,
        content: row.content || undefined,
        metadata: this.safeParseJson<Record<string, unknown>>(row.metadata_json, {}),
        createdAt: row.created_at,
      }));
  }

  async getFilteredLogs(sessionId: string, filter: PipelineLogFilter = {}): Promise<FilteredPipelineLog[]> {
    const safeLimit = Number.isFinite(filter.limit) ? Math.max(1, Math.min(filter.limit || 20, 200)) : 20;
    const allowedSources = new Set(filter.sources && filter.sources.length > 0 ? filter.sources : ['sqlite', 'neo4j']);
    const allowedEventTypes = new Set(filter.eventTypes || []);
    const allowedStatuses = new Set(filter.statuses || []);
    const allowedRoles = new Set(filter.messageRoles || []);
    const sinceDate = Number.isFinite(filter.sinceMinutes)
      ? new Date(Date.now() - Math.max(1, filter.sinceMinutes || 0) * 60 * 1000)
      : null;

    const logs: FilteredPipelineLog[] = [];

    if (allowedSources.has('sqlite')) {
      const history = this.getPipelineHistory(sessionId, Math.max(safeLimit * 3, 40));

      for (const entry of history) {
        if (allowedEventTypes.size > 0 && !allowedEventTypes.has(entry.eventType)) {
          continue;
        }

        if (allowedStatuses.size > 0 && entry.stepStatus && !allowedStatuses.has(entry.stepStatus)) {
          continue;
        }

        if (allowedRoles.size > 0 && entry.role && !allowedRoles.has(entry.role as 'user' | 'assistant' | 'system')) {
          continue;
        }

        const timestamp = new Date(entry.createdAt);
        if (sinceDate && timestamp < sinceDate) {
          continue;
        }

        logs.push({
          source: 'sqlite',
          eventType: entry.eventType,
          timestamp: entry.createdAt,
          stepName: entry.stepName,
          stepStatus: entry.stepStatus,
          stepAgent: entry.stepAgent,
          role: entry.role,
          content: entry.content,
          metadata: entry.metadata,
        });
      }
    }

    if (allowedSources.has('neo4j')) {
      const neo4jLogs = await this.loadNeo4jFilteredLogs(sessionId, safeLimit, allowedStatuses, allowedEventTypes, sinceDate);
      logs.push(...neo4jLogs);
    }

    const deduped = new Map<string, FilteredPipelineLog>();
    for (const item of logs) {
      const key = [
        item.source,
        item.eventType,
        item.timestamp,
        item.stepName || '',
        item.stepStatus || '',
        item.role || '',
        item.content || '',
      ].join('|');

      if (!deduped.has(key)) {
        deduped.set(key, item);
      }
    }

    return Array.from(deduped.values())
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, safeLimit);
  }

  async buildLLMBrainPrompt(sessionId: string, options: PipelineLogFilter = {}): Promise<string | undefined> {
    const context = this.getPipelineContext(sessionId);
    if (!context) {
      return undefined;
    }

    const filteredLogs = await this.getFilteredLogs(sessionId, {
      limit: options.limit || 12,
      statuses: options.statuses || ['failed', 'running', 'completed'],
      eventTypes: options.eventTypes || ['pipeline_step', 'pipeline_outcome', 'context_update'],
      sinceMinutes: options.sinceMinutes || 240,
      sources: options.sources || ['sqlite', 'neo4j'],
    });

    const failedCount = filteredLogs.filter((item) => item.stepStatus === 'failed').length;
    const completedCount = filteredLogs.filter((item) => item.stepStatus === 'completed').length;
    const runningCount = filteredLogs.filter((item) => item.stepStatus === 'running').length;

    const logLines = filteredLogs.length > 0
      ? filteredLogs
          .slice(0, 8)
          .map((item) => {
            const step = item.stepName || item.eventType;
            const status = item.stepStatus || 'info';
            const agent = item.stepAgent ? ` by ${item.stepAgent}` : '';
            const snippet = item.content ? ` | ${item.content.slice(0, 180)}` : '';
            return `- [${item.source}] ${step} (${status})${agent}${snippet}`;
          })
          .join('\n')
      : '- No high-signal logs recorded yet';

    const summaryLines = [
      'Current pipeline state for this chat session:',
      `- Pipeline status: ${context.pipelineStatus}`,
      `- Current step: ${context.currentStep || 'not set'}`,
      `- Current agent: ${context.currentAgent || 'not set'}`,
      `- Pipeline ID: ${context.pipelineId || 'not set'}`,
      `- Filtered signal counts: failed=${failedCount}, running=${runningCount}, completed=${completedCount}`,
      '- High-signal filtered logs for LLM reasoning:',
      logLines,
    ];

    if (Object.keys(context.context).length > 0) {
      summaryLines.push(`- Additional context JSON: ${JSON.stringify(context.context)}`);
    }

    return summaryLines.join('\n');
  }

  buildContextPrompt(sessionId: string): string | undefined {
    const context = this.getPipelineContext(sessionId);
    if (!context) {
      return undefined;
    }

    const stepHistory = this.getPipelineHistory(sessionId, 10)
      .filter((item) => item.eventType === 'pipeline_step')
      .slice(-5);

    const historyLines = stepHistory.length
      ? stepHistory
          .map((item) => {
            const status = item.stepStatus || 'unknown';
            const name = item.stepName || 'unknown-step';
            const agent = item.stepAgent || 'unknown-agent';
            return `- ${name} (${status}) by ${agent}`;
          })
          .join('\n')
      : '- No pipeline steps recorded yet';

    const summaryLines = [
      'Current pipeline state for this chat session:',
      `- Pipeline status: ${context.pipelineStatus}`,
      `- Current step: ${context.currentStep || 'not set'}`,
      `- Current agent: ${context.currentAgent || 'not set'}`,
      `- Pipeline ID: ${context.pipelineId || 'not set'}`,
      '- Recent pipeline steps:',
      historyLines,
    ];

    if (Object.keys(context.context).length > 0) {
      summaryLines.push(`- Additional context JSON: ${JSON.stringify(context.context)}`);
    }

    return summaryLines.join('\n');
  }

  private recordPipelineEvent(
    sessionId: string,
    projectId: string,
    update: PipelineContextUpdate,
    createdAt: string
  ): void {
    const event = update.event;
    if (!event) {
      return;
    }

    this.db
      .prepare(
        `INSERT INTO chat_pipeline_history (
          session_id,
          project_id,
          pipeline_id,
          event_type,
          step_name,
          step_agent,
          step_status,
          content,
          metadata_json,
          created_at
        ) VALUES (
          @session_id,
          @project_id,
          @pipeline_id,
          @event_type,
          @step_name,
          @step_agent,
          @step_status,
          @content,
          @metadata_json,
          @created_at
        )`
      )
      .run({
        session_id: sessionId,
        project_id: projectId,
        pipeline_id: update.pipelineId || null,
        event_type: 'pipeline_step',
        step_name: event.stepName,
        step_agent: event.agent || null,
        step_status: event.status,
        content: event.message || null,
        metadata_json: JSON.stringify(event.metadata || {}),
        created_at: createdAt,
      });
  }

  private recordContextUpdate(
    sessionId: string,
    projectId: string,
    update: PipelineContextUpdate,
    createdAt: string
  ): void {
    this.db
      .prepare(
        `INSERT INTO chat_pipeline_history (
          session_id,
          project_id,
          pipeline_id,
          event_type,
          step_name,
          step_agent,
          step_status,
          metadata_json,
          created_at
        ) VALUES (
          @session_id,
          @project_id,
          @pipeline_id,
          @event_type,
          @step_name,
          @step_agent,
          @step_status,
          @metadata_json,
          @created_at
        )`
      )
      .run({
        session_id: sessionId,
        project_id: projectId,
        pipeline_id: update.pipelineId || null,
        event_type: 'context_update',
        step_name: update.currentStep || null,
        step_agent: update.currentAgent || null,
        step_status: update.pipelineStatus || null,
        metadata_json: JSON.stringify(update.context || {}),
        created_at: createdAt,
      });
  }

  private async syncContextToNeo4j(context: ChatPipelineContext, event?: PipelineStepEvent): Promise<void> {
    await neo4jService.executeQuery(
      `MERGE (pc:ChatPipelineContext {sessionId: $sessionId})
       SET pc.projectId = $projectId,
           pc.pipelineId = $pipelineId,
           pc.currentStep = $currentStep,
           pc.currentAgent = $currentAgent,
           pc.pipelineStatus = $pipelineStatus,
           pc.contextJson = $contextJson,
           pc.updatedAt = datetime($updatedAt),
           pc.neo4jSyncedAt = datetime()
       WITH pc
       MERGE (cs:ChatSession {sessionId: $sessionId})
       MERGE (pc)-[:TRACKS_SESSION]->(cs)
       WITH pc
       MERGE (proj:Project {id: $projectId})
       MERGE (pc)-[:FOR_PROJECT]->(proj)`,
      {
        sessionId: context.sessionId,
        projectId: context.projectId,
        pipelineId: context.pipelineId || null,
        currentStep: context.currentStep || null,
        currentAgent: context.currentAgent || null,
        pipelineStatus: context.pipelineStatus,
        contextJson: JSON.stringify(context.context || {}),
        updatedAt: context.updatedAt,
      }
    );

    if (!event) {
      return;
    }

    const eventId = `${context.sessionId}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

    await neo4jService.executeQuery(
      `MATCH (pc:ChatPipelineContext {sessionId: $sessionId})
       CREATE (step:ChatPipelineStepEvent {
         id: $eventId,
         sessionId: $sessionId,
         projectId: $projectId,
         pipelineId: $pipelineId,
         stepName: $stepName,
         stepStatus: $stepStatus,
         stepAgent: $stepAgent,
         message: $message,
         metadataJson: $metadataJson,
         createdAt: datetime($createdAt)
       })
       MERGE (pc)-[:HAS_EVENT]->(step)`,
      {
        eventId,
        sessionId: context.sessionId,
        projectId: context.projectId,
        pipelineId: context.pipelineId || null,
        stepName: event.stepName,
        stepStatus: event.status,
        stepAgent: event.agent || null,
        message: event.message || null,
        metadataJson: JSON.stringify(event.metadata || {}),
        createdAt: new Date().toISOString(),
      }
    );
  }

  private async loadNeo4jFilteredLogs(
    sessionId: string,
    limit: number,
    allowedStatuses: Set<string>,
    allowedEventTypes: Set<string>,
    sinceDate: Date | null
  ): Promise<FilteredPipelineLog[]> {
    const logs: FilteredPipelineLog[] = [];
    const statusFilter = allowedStatuses.size > 0 ? Array.from(allowedStatuses) : null;
    const sinceIso = sinceDate ? sinceDate.toISOString() : null;

    try {
      const includeStepEvents = allowedEventTypes.size === 0 || allowedEventTypes.has('pipeline_step');
      if (includeStepEvents) {
        const stepRows = await neo4jService.executeQuery<any>(
          `MATCH (pc:ChatPipelineContext {sessionId: $sessionId})-[:HAS_EVENT]->(step:ChatPipelineStepEvent)
           WHERE ($statusFilter IS NULL OR step.stepStatus IN $statusFilter)
             AND ($sinceIso IS NULL OR step.createdAt >= datetime($sinceIso))
           RETURN
             step.stepName AS stepName,
             step.stepStatus AS stepStatus,
             step.stepAgent AS stepAgent,
             step.message AS message,
             step.metadataJson AS metadataJson,
             step.createdAt AS createdAt
           ORDER BY step.createdAt DESC
           LIMIT $limit`,
                { sessionId, statusFilter, sinceIso, limit: neo4j.int(limit) }
        );

        for (const row of stepRows) {
          const timestamp = this.toIsoString(row.createdAt);
          logs.push({
            source: 'neo4j',
            eventType: 'pipeline_step',
            timestamp,
            stepName: row.stepName || undefined,
            stepStatus: row.stepStatus || undefined,
            stepAgent: row.stepAgent || undefined,
            content: row.message || undefined,
            metadata: this.safeParseJson<Record<string, unknown>>(row.metadataJson || '{}', {}),
          });
        }
      }

      const includeOutcomeEvents = allowedEventTypes.size === 0 || allowedEventTypes.has('pipeline_outcome');
      if (includeOutcomeEvents) {
        const outcomeRows = await neo4jService.executeQuery<any>(
          `MATCH (pc:ChatPipelineContext {sessionId: $sessionId})
           MATCH (p:Pipeline {id: pc.pipelineId})-[:HAS_NODE]->(node:PipelineNode)
           WHERE (node.type IN ['success', 'error'] OR node.status IN ['completed', 'failed'])
             AND ($statusFilter IS NULL OR node.status IN $statusFilter)
             AND ($sinceIso IS NULL OR coalesce(node.endTime, node.startTime) >= datetime($sinceIso))
           RETURN
             node.label AS stepName,
             node.status AS stepStatus,
             node.type AS eventType,
             node.errorMessage AS message,
             node.metadata AS metadataJson,
             coalesce(node.endTime, node.startTime) AS createdAt
           ORDER BY coalesce(node.endTime, node.startTime) DESC
           LIMIT $limit`,
                { sessionId, statusFilter, sinceIso, limit: neo4j.int(limit) }
        );

        for (const row of outcomeRows) {
          const timestamp = this.toIsoString(row.createdAt);
          logs.push({
            source: 'neo4j',
            eventType: 'pipeline_outcome',
            timestamp,
            stepName: row.stepName || undefined,
            stepStatus: row.stepStatus || undefined,
            content: row.message || undefined,
            metadata: this.safeParseJson<Record<string, unknown>>(row.metadataJson || '{}', {}),
          });
        }
      }
    } catch (error) {
      logger.warn('Failed to fetch filtered logs from Neo4j', {
        sessionId,
        errorName: error instanceof Error ? error.name : undefined,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined,
      });
    }

    return logs;
  }

  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chat_pipeline_context (
        session_id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        pipeline_id TEXT,
        current_step TEXT,
        current_agent TEXT,
        pipeline_status TEXT NOT NULL DEFAULT 'idle',
        context_json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL,
        neo4j_synced_at TEXT
      );

      CREATE TABLE IF NOT EXISTS chat_pipeline_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        project_id TEXT NOT NULL,
        pipeline_id TEXT,
        event_type TEXT NOT NULL,
        step_name TEXT,
        step_agent TEXT,
        step_status TEXT,
        role TEXT,
        content TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_chat_pipeline_context_project ON chat_pipeline_context(project_id);
      CREATE INDEX IF NOT EXISTS idx_chat_pipeline_history_session ON chat_pipeline_history(session_id, id DESC);
      CREATE INDEX IF NOT EXISTS idx_chat_pipeline_history_pipeline ON chat_pipeline_history(pipeline_id, id DESC);
    `);
  }

  private normalizePipelineStatus(status: string): PipelineStatus {
    if (status === 'running' || status === 'completed' || status === 'failed' || status === 'paused') {
      return status;
    }

    return 'idle';
  }

  private safeParseJson<T>(value: string, fallback: T): T {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  private toIsoString(value: unknown): string {
    if (typeof value === 'string') {
      return value;
    }

    if (value && typeof (value as { toString?: () => string }).toString === 'function') {
      return (value as { toString: () => string }).toString();
    }

    return new Date().toISOString();
  }

  async getSessionPipelineId(sessionId: string): Promise<string | null> {
    try {
      const row = this.db
        .prepare('SELECT pipeline_id FROM chat_pipeline_context WHERE session_id = ?')
        .get(sessionId) as { pipeline_id: string | null } | undefined;
      return row?.pipeline_id || null;
    } catch (error) {
      logger.warn('Failed to get session pipeline ID', { sessionId, error });
      return null;
    }
  }
}

export const chatPipelineStoreService = new ChatPipelineStoreService();
