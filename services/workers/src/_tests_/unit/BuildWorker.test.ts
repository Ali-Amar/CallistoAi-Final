jest.mock('kafkajs', () => ({
  Kafka: jest.fn(),
}));

jest.mock('../../jenkins/JenkinsClient', () => ({
  JenkinsClient: jest.fn(),
}));

jest.mock('../../kafka/KafkaPublisher', () => ({
  KafkaPublisher: jest.fn(),
}));

jest.mock('../../audit/AuditLogger', () => ({
  AuditLogger: jest.fn(),
}));

jest.mock('../../cache/CacheClient', () => ({
  CacheClient: jest.fn(),
}));

jest.mock('../../mcp/mcp-worker-integration', () => ({
  makeBuildDecision: jest.fn(),
  storeBuildResult: jest.fn(),
  publishBuildEvent: jest.fn(),
  getBuildInstructions: jest.fn(),
}));

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { Kafka } from 'kafkajs';
import { AuditLogger } from '../../audit/AuditLogger';
import { CacheClient } from '../../cache/CacheClient';
import { JenkinsClient } from '../../jenkins/JenkinsClient';
import { KafkaPublisher } from '../../kafka/KafkaPublisher';
import { getBuildInstructions, makeBuildDecision, publishBuildEvent, storeBuildResult } from '../../mcp/mcp-worker-integration';
import { BuildWorker } from '../../worker/BuildWorker';

describe('BuildWorker', () => {
  const config = {
    jenkins: {
      url: 'http://jenkins',
      username: 'admin',
      apiToken: 'secret',
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 2000,
      defaultJobToken: 'job-token',
    },
    kafka: {
      brokers: ['localhost:9092'],
      clientId: 'callisto-worker',
      buildEventTopic: 'build_events',
      buildTaskTopic: 'build_tasks',
      consumerGroupId: 'build-workers',
      retryOptions: {},
    },
    audit: {},
    redis: {
      host: 'localhost',
      port: 6379,
    },
    worker: {
      maxConcurrentBuilds: 2,
      buildTimeout: 1000,
      healthCheckInterval: 1000,
    },
  } as any;

  let jenkinsClientMock: any;
  let kafkaPublisherMock: any;
  let auditLoggerMock: any;
  let cacheClientMock: any;
  let consumerMock: any;

  beforeEach(() => {
    jenkinsClientMock = {
      healthCheck: jest.fn().mockResolvedValue(true),
      ensureJobExists: jest.fn(),
      triggerBuild: jest.fn(),
      getQueueItemStatus: jest.fn(),
      getBuildStatus: jest.fn(),
      pollBuildCompletion: jest.fn(),
    };
    kafkaPublisherMock = {
      connect: jest.fn(),
      disconnect: jest.fn(),
      publishBuildSkipped: jest.fn(),
      publishBuildStarted: jest.fn(),
      publishBuildCompleted: jest.fn(),
      healthCheck: jest.fn().mockResolvedValue(true),
    };
    auditLoggerMock = {
      logSystemEvent: jest.fn(),
      logError: jest.fn(),
      logBuildTrigger: jest.fn(),
      logBuildCompletion: jest.fn(),
    };
    cacheClientMock = {
      connect: jest.fn(),
      disconnect: jest.fn(),
      healthCheck: jest.fn().mockResolvedValue(true),
      cacheBuildResult: jest.fn(),
    };
    consumerMock = {
      connect: jest.fn(),
      disconnect: jest.fn(),
      subscribe: jest.fn(),
      run: jest.fn(),
    };

    (JenkinsClient as jest.Mock).mockImplementation(() => jenkinsClientMock);
    (KafkaPublisher as jest.Mock).mockImplementation(() => kafkaPublisherMock);
    (AuditLogger as jest.Mock).mockImplementation(() => auditLoggerMock);
    (CacheClient as jest.Mock).mockImplementation(() => cacheClientMock);
    (Kafka as jest.Mock).mockImplementation(() => ({ consumer: jest.fn(() => consumerMock) }));
    jest.clearAllMocks();
  });

  it('skips builds when MCP reports a confident cache hit', async () => {
    (makeBuildDecision as jest.Mock).mockResolvedValueOnce({
      serviceName: 'billing-service',
      commitHash: 'abc123',
      environment: 'staging',
      isCached: true,
      shouldProceed: false,
      reason: 'cached build',
      dependencies: { upstream: [], downstream: [] },
    });
    (getBuildInstructions as jest.Mock).mockResolvedValueOnce('npm test');
    (publishBuildEvent as jest.Mock).mockResolvedValueOnce(undefined);

    const worker = new BuildWorker(config);
    const task = {
      taskId: 'task-1',
      serviceName: 'billing-service',
      commitHash: 'abc123',
      environment: 'staging',
      timestamp: Date.now(),
      source: 'kafka',
    };

    await (worker as any).processBuildTask(task);

    expect(kafkaPublisherMock.publishBuildSkipped).toHaveBeenCalledWith(
      'billing-service-ci',
      'billing-service',
      'abc123',
      'staging',
      'cached build',
      'task-1',
      undefined
    );
    expect(publishBuildEvent).toHaveBeenCalledWith(expect.objectContaining({
      taskId: 'task-1',
      serviceName: 'billing-service',
      status: 'completed',
    }));
    expect(auditLoggerMock.logSystemEvent).toHaveBeenCalledWith('process_build_task', 'build-worker', 'started', expect.any(Object));
    expect(auditLoggerMock.logSystemEvent).toHaveBeenCalledWith('process_build_task', 'build-worker', 'completed', expect.any(Object));
  });

  it('records a processing error when MCP decision fails', async () => {
    (makeBuildDecision as jest.Mock).mockRejectedValueOnce(new Error('decision failed'));

    const worker = new BuildWorker(config);
    const task = {
      taskId: 'task-2',
      serviceName: 'billing-service',
      commitHash: 'abc123',
      environment: 'production',
      timestamp: Date.now(),
      source: 'kafka',
    };

    await (worker as any).processBuildTask(task);

    expect(auditLoggerMock.logError).toHaveBeenCalledWith(
      'billing-service',
      'production',
      'abc123',
      'TaskProcessingError',
      expect.stringContaining('Failed to process build task'),
      expect.any(String),
      { taskId: 'task-2' }
    );
    expect((worker as any).failedTasks).toBe(1);
  });

  it('computes a build decision with cache and environment hints', async () => {
    const worker = new BuildWorker(config);
    const decision = await (worker as any).makeAgentDecision(
      {
        taskId: 'task-3',
        serviceName: 'billing-service',
        commitHash: 'abc123',
        environment: 'production',
        priority: 'high',
        timestamp: Date.now(),
        source: 'kafka',
      },
      { shouldSkip: false, confidence: 0.4, reason: 'cache miss' }
    );

    expect(decision.decision).toBe('trigger_build');
    expect(decision.factors).toEqual(expect.arrayContaining(['high_priority_task', 'production_environment', 'no_valid_cache_entry']));
  });

  it('aggregates worker health from component checks', async () => {
    const worker = new BuildWorker(config);
    (worker as any).activeTasks.set('task-1', { taskId: 'task-1', startTime: Date.now() });
    (worker as any).processedTasks = 5;
    (worker as any).failedTasks = 2;
    (worker as any).processingTimes = [100, 300];
    jenkinsClientMock.healthCheck.mockResolvedValueOnce(true);
    kafkaPublisherMock.healthCheck.mockResolvedValueOnce(true);
    cacheClientMock.healthCheck.mockResolvedValueOnce(false);

    const health = await worker.getHealthStatus();

    expect(health.status).toBe('degraded');
    expect(health.components).toEqual({ jenkins: true, kafka: true, redis: false });
    expect(health.metrics.activeBuildTasks).toBe(1);
    expect(health.metrics.avgProcessingTime).toBe(200);
  });

  it('marks the worker unhealthy when only one dependency is available', async () => {
    const worker = new BuildWorker(config);
    jenkinsClientMock.healthCheck.mockResolvedValueOnce(false);
    kafkaPublisherMock.healthCheck.mockResolvedValueOnce(false);
    cacheClientMock.healthCheck.mockResolvedValueOnce(true);

    const health = await worker.getHealthStatus();

    expect(health.status).toBe('unhealthy');
  });
});