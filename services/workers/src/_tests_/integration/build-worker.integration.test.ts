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

describe('BuildWorker integration flow', () => {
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

  it('completes a cached build skip path end to end', async () => {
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
    await (worker as any).processBuildTask({
      taskId: 'task-1',
      serviceName: 'billing-service',
      commitHash: 'abc123',
      environment: 'staging',
      timestamp: Date.now(),
      source: 'kafka',
    });

    expect(kafkaPublisherMock.publishBuildSkipped).toHaveBeenCalledTimes(1);
    expect(publishBuildEvent).toHaveBeenCalledWith(expect.objectContaining({ status: 'completed', taskId: 'task-1' }));
    expect((worker as any).processedTasks).toBe(1);
    expect((worker as any).activeTasks.size).toBe(0);
  });

  it('captures a processing failure and records audit telemetry', async () => {
    (makeBuildDecision as jest.Mock).mockRejectedValueOnce(new Error('decision failed'));

    const worker = new BuildWorker(config);
    await (worker as any).processBuildTask({
      taskId: 'task-2',
      serviceName: 'billing-service',
      commitHash: 'abc123',
      environment: 'production',
      timestamp: Date.now(),
      source: 'kafka',
    });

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
    expect((worker as any).activeTasks.size).toBe(0);
  });

  it('stores build and event results through the MCP bridge when requested', async () => {
    (makeBuildDecision as jest.Mock).mockResolvedValueOnce({
      serviceName: 'billing-service',
      commitHash: 'abc123',
      environment: 'staging',
      isCached: false,
      shouldProceed: true,
      reason: 'no cache',
      dependencies: { upstream: [], downstream: [] },
    });
    (getBuildInstructions as jest.Mock).mockResolvedValueOnce('Run integration checks');
    (storeBuildResult as jest.Mock).mockResolvedValueOnce(undefined);
    (publishBuildEvent as jest.Mock).mockResolvedValueOnce(undefined);

    jenkinsClientMock.ensureJobExists.mockResolvedValueOnce(undefined);
    jenkinsClientMock.triggerBuild.mockResolvedValueOnce('http://jenkins/queue/item/42/');
    jenkinsClientMock.getQueueItemStatus.mockResolvedValueOnce({ buildNumber: 7, cancelled: false, stuck: false });
    jenkinsClientMock.pollBuildCompletion.mockResolvedValueOnce({
      id: 7,
      result: 'SUCCESS',
      building: false,
      duration: 1234,
      timestamp: Date.now(),
      url: 'http://jenkins/job/billing-service-ci/7/',
    });

    const worker = new BuildWorker(config);
    await (worker as any).processBuildTask({
      taskId: 'task-3',
      serviceName: 'billing-service',
      commitHash: 'abc123',
      environment: 'staging',
      timestamp: Date.now(),
      source: 'kafka',
    });

    expect(jenkinsClientMock.ensureJobExists).toHaveBeenCalledWith('billing-service-ci', 'billing-service');
    expect(jenkinsClientMock.triggerBuild).toHaveBeenCalledTimes(1);
    expect(storeBuildResult).toHaveBeenCalledWith('task-3', 'billing-service', expect.objectContaining({ status: 'success' }));
    expect(publishBuildEvent).toHaveBeenCalledWith(expect.objectContaining({ status: 'completed', taskId: 'task-3' }));
  });
});