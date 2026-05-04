jest.mock('kafkajs', () => ({ Kafka: jest.fn() }));
jest.mock('../../jenkins/JenkinsClient', () => ({ JenkinsClient: jest.fn() }));
jest.mock('../../kafka/KafkaPublisher', () => ({ KafkaPublisher: jest.fn() }));
jest.mock('../../audit/AuditLogger', () => ({ AuditLogger: jest.fn() }));
jest.mock('../../cache/CacheClient', () => ({ CacheClient: jest.fn() }));
jest.mock('../../mcp/mcp-worker-integration', () => ({
  makeBuildDecision: jest.fn(),
  storeBuildResult: jest.fn(),
  publishBuildEvent: jest.fn(),
  getBuildInstructions: jest.fn(),
}));
jest.mock('../../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { Kafka } from 'kafkajs';
import { AuditLogger } from '../../audit/AuditLogger';
import { CacheClient } from '../../cache/CacheClient';
import { JenkinsClient } from '../../jenkins/JenkinsClient';
import { KafkaPublisher } from '../../kafka/KafkaPublisher';
import { BuildWorker } from '../../worker/BuildWorker';

describe('BuildWorker (more cases)', () => {
  const baseConfig = {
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
    redis: { host: 'localhost', port: 6379 },
    worker: { maxConcurrentBuilds: 2, buildTimeout: 1000, healthCheckInterval: 1000 },
  } as any;

  let jenkinsClientMock: any;
  let kafkaPublisherMock: any;
  let auditLoggerMock: any;
  let cacheClientMock: any;
  let consumerMock: any;

  beforeEach(() => {
    jenkinsClientMock = { healthCheck: jest.fn().mockResolvedValue(true) };
    kafkaPublisherMock = { healthCheck: jest.fn().mockResolvedValue(true) };
    auditLoggerMock = {};
    cacheClientMock = { healthCheck: jest.fn().mockResolvedValue(true) };
    consumerMock = { connect: jest.fn(), disconnect: jest.fn(), subscribe: jest.fn(), run: jest.fn() };

    (JenkinsClient as jest.Mock).mockImplementation(() => jenkinsClientMock);
    (KafkaPublisher as jest.Mock).mockImplementation(() => kafkaPublisherMock);
    (AuditLogger as jest.Mock).mockImplementation(() => auditLoggerMock);
    (CacheClient as jest.Mock).mockImplementation(() => cacheClientMock);
    (Kafka as jest.Mock).mockImplementation(() => ({ consumer: jest.fn(() => consumerMock) }));
    jest.clearAllMocks();
  });

  it.each([
    ['production', 'high', ['high_priority_task', 'production_environment']],
    ['production', 'normal', ['production_environment']],
    ['staging', 'high', ['high_priority_task']],
    ['staging', undefined, []],
  ] as const)('makeAgentDecision includes expected hints (%s, %s)', async (environment, priority, expectedHints) => {
    const worker = new BuildWorker(baseConfig);
    const decision = await (worker as any).makeAgentDecision(
      {
        taskId: 't',
        serviceName: 'svc',
        commitHash: 'abc',
        environment,
        priority,
        timestamp: Date.now(),
        source: 'kafka',
      },
      { shouldSkip: false, confidence: 0.2, reason: 'miss' }
    );

    for (const hint of expectedHints) {
      expect(decision.factors).toEqual(expect.arrayContaining([hint]));
    }
    expect(['trigger_build', 'skip_build']).toContain(decision.decision);
  });

  it('health is healthy when all components pass', async () => {
    const worker = new BuildWorker(baseConfig);
    const health = await worker.getHealthStatus();
    expect(health.status).toBe('healthy');
    expect(health.components).toEqual({ jenkins: true, kafka: true, redis: true });
  });

  it('health is degraded when one component fails', async () => {
    cacheClientMock.healthCheck.mockResolvedValueOnce(false);
    const worker = new BuildWorker(baseConfig);
    const health = await worker.getHealthStatus();
    expect(health.status).toBe('degraded');
  });

  it('health is unhealthy when two components fail', async () => {
    jenkinsClientMock.healthCheck.mockResolvedValueOnce(false);
    kafkaPublisherMock.healthCheck.mockResolvedValueOnce(false);
    const worker = new BuildWorker(baseConfig);
    const health = await worker.getHealthStatus();
    expect(health.status).toBe('unhealthy');
  });

  it('computes avgProcessingTime as integer mean', async () => {
    const worker = new BuildWorker(baseConfig);
    (worker as any).processingTimes = [10, 20, 30];
    const health = await worker.getHealthStatus();
    expect(health.metrics.avgProcessingTime).toBe(20);
  });

  it('start connects and subscribes consumer', async () => {
    const worker = new BuildWorker(baseConfig);
    (worker as any).connectServices = jest.fn().mockResolvedValue(undefined);
    (worker as any).startHealthChecks = jest.fn();

    await worker.start();

    expect(consumerMock.subscribe).toHaveBeenCalledWith({ topic: baseConfig.kafka.buildTaskTopic });
    expect(consumerMock.run).toHaveBeenCalledTimes(1);
  });

  it('stop disconnects services when running', async () => {
    const worker = new BuildWorker(baseConfig);
    (worker as any).isRunning = true;
    (worker as any).disconnectServices = jest.fn().mockResolvedValue(undefined);

    await worker.stop();
    expect((worker as any).disconnectServices).toHaveBeenCalled();
  });
});

