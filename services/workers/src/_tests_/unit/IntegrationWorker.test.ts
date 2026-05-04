jest.mock('kafkajs', () => ({
  Kafka: jest.fn(),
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

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { Kafka } from 'kafkajs';
import { KafkaPublisher } from '../../kafka/KafkaPublisher';
import { AuditLogger } from '../../audit/AuditLogger';
import { CacheClient } from '../../cache/CacheClient';
import { IntegrationWorker } from '../../worker/IntegrationWorker';

describe('IntegrationWorker', () => {
  const baseConfig = {
    kafka: {
      brokers: ['localhost:9092'],
      clientId: 'integration-worker',
      retryOptions: {},
    },
    audit: {},
    redis: { host: 'localhost', port: 6379 },
  } as any;

  let consumerMock: {
    connect: jest.Mock;
    disconnect: jest.Mock;
    subscribe: jest.Mock;
    run: jest.Mock;
  };

  let kafkaPublisherMock: any;
  let auditLoggerMock: any;
  let cacheClientMock: any;

  beforeEach(() => {
    consumerMock = {
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
      subscribe: jest.fn().mockResolvedValue(undefined),
      run: jest.fn().mockResolvedValue(undefined),
    };

    kafkaPublisherMock = {
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
      publish: jest.fn().mockResolvedValue(undefined),
    };

    auditLoggerMock = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    cacheClientMock = {
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
    };

    (Kafka as jest.Mock).mockImplementation(() => ({ consumer: jest.fn(() => consumerMock) }));
    (KafkaPublisher as jest.Mock).mockImplementation(() => kafkaPublisherMock);
    (AuditLogger as jest.Mock).mockImplementation(() => auditLoggerMock);
    (CacheClient as jest.Mock).mockImplementation(() => cacheClientMock);
    jest.clearAllMocks();
  });

  it('subscribes to the integration topic and dispatches parsed messages', async () => {
    const worker = new IntegrationWorker(baseConfig);
    const processTaskSpy = jest.spyOn(worker as any, 'processTask').mockResolvedValue(undefined);

    await worker.start();

    expect(consumerMock.connect).toHaveBeenCalledTimes(1);
    expect(kafkaPublisherMock.connect).toHaveBeenCalledTimes(1);
    expect(cacheClientMock.connect).toHaveBeenCalledTimes(1);
    expect(consumerMock.subscribe).toHaveBeenCalledWith({ topic: 'integration_tasks', fromBeginning: false });

    const runConfig = consumerMock.run.mock.calls[0]?.[0];
    expect(runConfig).toEqual(expect.objectContaining({ eachMessage: expect.any(Function) }));

    await runConfig.eachMessage({
      topic: 'integration_tasks',
      partition: 0,
      message: {
        value: Buffer.from(JSON.stringify({
          taskId: 'integration-task-1',
          integrationId: 'integration-1',
          action: 'process',
          sourceUrl: 'https://docs.example.com',
          provider: 'github',
          type: 'documentation',
          userId: 'user-1',
          timestamp: Date.now(),
        })),
      },
    });

    expect(processTaskSpy).toHaveBeenCalledWith(expect.objectContaining({
      taskId: 'integration-task-1',
      integrationId: 'integration-1',
      action: 'process',
    }));
  });

  it('logs and ignores malformed integration messages', async () => {
    const worker = new IntegrationWorker(baseConfig);
    await worker.start();

    const runConfig = consumerMock.run.mock.calls[0]?.[0];
    await runConfig.eachMessage({
      topic: 'integration_tasks',
      partition: 0,
      message: { value: Buffer.from('{not-json') },
    });

    expect((await import('../../utils/logger')).logger.error).toHaveBeenCalled();
  });

  it('does not start twice once running', async () => {
    const worker = new IntegrationWorker(baseConfig);

    await worker.start();
    await worker.start();

    expect(consumerMock.connect).toHaveBeenCalledTimes(1);
    expect(consumerMock.run).toHaveBeenCalledTimes(1);
  });

  it('disconnects all components on stop', async () => {
    const worker = new IntegrationWorker(baseConfig);
    (worker as any).isRunning = true;

    await worker.stop();

    expect(consumerMock.disconnect).toHaveBeenCalledTimes(1);
    expect(kafkaPublisherMock.disconnect).toHaveBeenCalledTimes(1);
    expect(cacheClientMock.disconnect).toHaveBeenCalledTimes(1);
  });
});