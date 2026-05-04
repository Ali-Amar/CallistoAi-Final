import { logger } from '../utils/logger.js';

export interface AuditEvent {
  eventId: string;
  timestamp: number;
  eventType: 'agent_decision' | 'build_trigger' | 'build_completion' | 'cache_hit' | 'cache_miss' | 'error' | 'system_event';
  serviceName: string;
  environment: string;
  commitHash: string;
  agentDecision?: {
    decision: 'trigger_build' | 'skip_build' | 'retry_build' | 'cancel_build';
    reasoning: string;
    confidence: number;
    factors: string[];
    dataUsed: Record<string, any>;
  };
  buildInfo?: {
    jobName: string;
    buildNumber?: number;
    queueId?: number;
    parameters: Record<string, string>;
    duration?: number;
    result?: 'SUCCESS' | 'FAILURE' | 'ABORTED' | 'UNSTABLE';
    buildUrl?: string;
  };
  cacheInfo?: {
    operation: 'hit' | 'miss' | 'set' | 'invalidate';
    key: string;
    ttl?: number;
    size?: number;
  };
  errorInfo?: {
    errorType: string;
    errorMessage: string;
    stackTrace?: string;
    context: Record<string, any>;
  };
  systemInfo?: {
    operation: string;
    component: string;
    status: 'started' | 'completed' | 'failed';
    metadata: Record<string, any>;
  };
  metadata: Record<string, any>;
  source: string;
  version: string;
}

export interface AuditLoggerConfig {
  enabled: boolean;
  logToFile: boolean;
  logFilePath?: string;
  logToDatabase?: boolean;
  databaseConfig?: {
    connectionString: string;
    tableName: string;
  };
  retention?: {
    days: number;
    maxEntries: number;
  };
}

export class AuditLogger {
  private config: AuditLoggerConfig;
  private auditEntries: AuditEvent[] = [];

  constructor(config: AuditLoggerConfig) {
    this.config = {
      logFilePath: 'logs/audit.log',
      retention: { days: 90, maxEntries: 100000 },
      ...config
    };
  }

  async logAgentDecision(
    serviceName: string,
    environment: string,
    commitHash: string,
    decision: 'trigger_build' | 'skip_build' | 'retry_build' | 'cancel_build',
    reasoning: string,
    confidence: number,
    factors: string[],
    dataUsed: Record<string, any>,
    metadata: Record<string, any> = {}
  ): Promise<void> {
    if (!this.config.enabled) return;

    const auditEvent: AuditEvent = {
      eventId: this.generateEventId(),
      timestamp: Date.now(),
      eventType: 'agent_decision',
      serviceName,
      environment,
      commitHash,
      agentDecision: {
        decision,
        reasoning,
        confidence,
        factors,
        dataUsed
      },
      metadata: {
        ...metadata,
        userAgent: 'callisto-workers',
        timestamp: new Date().toISOString()
      },
      source: 'callisto-workers',
      version: '1.0'
    };

    await this.writeAuditEvent(auditEvent);
  }

  async logBuildTrigger(
    serviceName: string,
    environment: string,
    commitHash: string,
    jobName: string,
    parameters: Record<string, string>,
    queueId?: number,
    metadata: Record<string, any> = {}
  ): Promise<void> {
    if (!this.config.enabled) return;

    const auditEvent: AuditEvent = {
      eventId: this.generateEventId(),
      timestamp: Date.now(),
      eventType: 'build_trigger',
      serviceName,
      environment,
      commitHash,
      buildInfo: {
        jobName,
        parameters,
        ...(queueId !== undefined && { queueId })
      },
      metadata: {
        ...metadata,
        triggeredBy: 'agent-decision',
        timestamp: new Date().toISOString()
      },
      source: 'callisto-workers',
      version: '1.0'
    };

    await this.writeAuditEvent(auditEvent);
  }

  async logBuildCompletion(
    serviceName: string,
    environment: string,
    commitHash: string,
    jobName: string,
    buildNumber: number,
    result: 'SUCCESS' | 'FAILURE' | 'ABORTED' | 'UNSTABLE',
    duration: number,
    buildUrl?: string,
    parameters?: Record<string, string>,
    metadata: Record<string, any> = {}
  ): Promise<void> {
    if (!this.config.enabled) return;

    const auditEvent: AuditEvent = {
      eventId: this.generateEventId(),
      timestamp: Date.now(),
      eventType: 'build_completion',
      serviceName,
      environment,
      commitHash,
      buildInfo: {
        jobName,
        buildNumber,
        parameters: parameters || {},
        duration,
        result,
        ...(buildUrl !== undefined && { buildUrl })
      },
      metadata: {
        ...metadata,
        completedAt: new Date().toISOString()
      },
      source: 'callisto-workers',
      version: '1.0'
    };

    await this.writeAuditEvent(auditEvent);
  }

  async logCacheOperation(
    serviceName: string,
    environment: string,
    commitHash: string,
    operation: 'hit' | 'miss' | 'set' | 'invalidate',
    key: string,
    ttl?: number,
    size?: number,
    metadata: Record<string, any> = {}
  ): Promise<void> {
    if (!this.config.enabled) return;

    const auditEvent: AuditEvent = {
      eventId: this.generateEventId(),
      timestamp: Date.now(),
      eventType: operation === 'hit' ? 'cache_hit' : 'cache_miss',
      serviceName,
      environment,
      commitHash,
      cacheInfo: {
        operation,
        key,
        ...(ttl !== undefined && { ttl }),
        ...(size !== undefined && { size })
      },
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString()
      },
      source: 'callisto-workers',
      version: '1.0'
    };

    await this.writeAuditEvent(auditEvent);
  }

  async logError(
    serviceName: string,
    environment: string,
    commitHash: string,
    errorType: string,
    errorMessage: string,
    stackTrace?: string,
    context: Record<string, any> = {},
    metadata: Record<string, any> = {}
  ): Promise<void> {
    if (!this.config.enabled) return;

    const auditEvent: AuditEvent = {
      eventId: this.generateEventId(),
      timestamp: Date.now(),
      eventType: 'error',
      serviceName,
      environment,
      commitHash,
      errorInfo: {
        errorType,
        errorMessage,
        ...(stackTrace !== undefined && { stackTrace }),
        context
      },
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString()
      },
      source: 'callisto-workers',
      version: '1.0'
    };

    await this.writeAuditEvent(auditEvent);
  }

  async logSystemEvent(
    operation: string,
    component: string,
    status: 'started' | 'completed' | 'failed',
    systemMetadata: Record<string, any>,
    metadata: Record<string, any> = {}
  ): Promise<void> {
    if (!this.config.enabled) return;

    const auditEvent: AuditEvent = {
      eventId: this.generateEventId(),
      timestamp: Date.now(),
      eventType: 'system_event',
      serviceName: 'system',
      environment: 'all',
      commitHash: 'N/A',
      systemInfo: {
        operation,
        component,
        status,
        metadata: systemMetadata
      },
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString()
      },
      source: 'callisto-workers',
      version: '1.0'
    };

    await this.writeAuditEvent(auditEvent);
  }

  private async writeAuditEvent(event: AuditEvent): Promise<void> {
    try {
      // Always log to application logger for debugging
      logger.info('Audit Event', event);

      // Add to in-memory store
      this.auditEntries.push(event);

      // Cleanup old entries if necessary
      if (this.auditEntries.length > (this.config.retention?.maxEntries || 100000)) {
        this.auditEntries = this.auditEntries.slice(-50000); // Keep last 50k entries
      }

      // TODO: Implement database logging if configured
      if (this.config.logToDatabase && this.config.databaseConfig) {
        await this.writeToDatabasee(event);
      }

    } catch (error) {
      logger.error('Failed to write audit event', {
        eventId: event.eventId,
        error: error
      });
    }
  }

  private async writeToDatabasee(event: AuditEvent): Promise<void> {
    // TODO: Implement database persistence
    // This could be Neo4j, PostgreSQL, or any other audit-compliant database
    logger.debug('Database audit logging not yet implemented', { eventId: event.eventId });
  }

  private generateEventId(): string {
    return `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async getAuditEvents(filters?: {
    serviceName?: string;
    environment?: string;
    eventType?: string;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): Promise<AuditEvent[]> {
    let filteredEvents = [...this.auditEntries];

    if (filters) {
      if (filters.serviceName) {
        filteredEvents = filteredEvents.filter(e => e.serviceName === filters.serviceName);
      }
      if (filters.environment) {
        filteredEvents = filteredEvents.filter(e => e.environment === filters.environment);
      }
      if (filters.eventType) {
        filteredEvents = filteredEvents.filter(e => e.eventType === filters.eventType);
      }
      if (filters.startTime) {
        filteredEvents = filteredEvents.filter(e => e.timestamp >= filters.startTime!);
      }
      if (filters.endTime) {
        filteredEvents = filteredEvents.filter(e => e.timestamp <= filters.endTime!);
      }
    }

    const limit = filters?.limit || 1000;
    return filteredEvents.slice(-limit).reverse(); // Most recent first
  }

  async getAuditSummary(): Promise<{
    totalEvents: number;
    eventsByType: Record<string, number>;
    recentErrors: number;
    agentDecisions: {
      total: number;
      triggers: number;
      skips: number;
      retries: number;
      cancellations: number;
    };
  }> {
    const now = Date.now();
    const last24Hours = now - (24 * 60 * 60 * 1000);

    const eventsByType = this.auditEntries.reduce((acc, event) => {
      acc[event.eventType] = (acc[event.eventType] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const recentErrors = this.auditEntries.filter(e => 
      e.eventType === 'error' && e.timestamp >= last24Hours
    ).length;

    const agentDecisions = this.auditEntries.filter(e => e.eventType === 'agent_decision');
    const agentSummary = {
      total: agentDecisions.length,
      triggers: agentDecisions.filter(e => e.agentDecision?.decision === 'trigger_build').length,
      skips: agentDecisions.filter(e => e.agentDecision?.decision === 'skip_build').length,
      retries: agentDecisions.filter(e => e.agentDecision?.decision === 'retry_build').length,
      cancellations: agentDecisions.filter(e => e.agentDecision?.decision === 'cancel_build').length
    };

    return {
      totalEvents: this.auditEntries.length,
      eventsByType,
      recentErrors,
      agentDecisions: agentSummary
    };
  }

  /**
   * Generic method to log any audit event
   * Useful for custom events like test executions, deployments, etc.
   */
  async logEvent(event: AuditEvent): Promise<void> {
    if (!this.config.enabled) return;

    const enrichedEvent: AuditEvent = {
      ...event,
      eventId: event.eventId || this.generateEventId(),
      timestamp: event.timestamp || Date.now(),
      source: event.source || 'callisto-workers',
      version: event.version || '1.0',
      metadata: {
        ...event.metadata,
        timestamp: new Date().toISOString()
      }
    };

    await this.writeAuditEvent(enrichedEvent);
  }

  /**
   * Generic logger bridge for worker modules that emit simple audit records.
   */
  async log(entry: {
    action: string;
    resource?: string;
    resourceId?: string;
    status?: string;
    metadata?: Record<string, any>;
  }): Promise<void> {
    const normalizedStatus: 'completed' | 'failed' = entry.status === 'failed' ? 'failed' : 'completed';
    await this.logSystemEvent(
      entry.action,
      entry.resource || 'worker',
      normalizedStatus,
      {
        resourceId: entry.resourceId,
        ...(entry.metadata || {}),
      },
      entry.metadata || {}
    );
  }
}