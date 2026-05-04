jest.mock('kafkajs', () => ({
  Kafka: jest.fn(),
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
import { DeployWorkerSimple } from '../../worker/DeployWorkerSimple';

describe('DeployWorkerSimple', () => {
  const baseConfig = {
    kafkaBrokers: ['localhost:9092'],
    groupId: 'deploy-workers',
    deployTopic: 'deploy_tasks',
    resultTopic: 'deploy_results',
  } as const;

  let consumerMock: {
    connect: jest.Mock;
    disconnect: jest.Mock;
    subscribe: jest.Mock;
    run: jest.Mock;
  };

  let producerMock: {
    send: jest.Mock;
  };

  let setTimeoutSpy: jest.SpyInstance;

  beforeEach(() => {
    consumerMock = {
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
      subscribe: jest.fn().mockResolvedValue(undefined),
      run: jest.fn().mockResolvedValue(undefined),
    };

    producerMock = {
      send: jest.fn().mockResolvedValue(undefined),
    };

    (Kafka as jest.Mock).mockImplementation(() => ({ consumer: jest.fn(() => consumerMock) }));

    setTimeoutSpy = jest.spyOn(global, 'setTimeout').mockImplementation(((handler: any, _timeout?: number, ...args: any[]) => {
      if (typeof handler === 'function') {
        handler(...args);
      }
      return 0 as any;
    }) as any);

    jest.clearAllMocks();
  });

  afterEach(() => {
    setTimeoutSpy.mockRestore();
  });

  it('starts the consumer on the configured deploy topic', async () => {
    const worker = new DeployWorkerSimple(baseConfig, { producer: producerMock } as any);

    await worker.start();

    expect(consumerMock.connect).toHaveBeenCalledTimes(1);
    expect(consumerMock.subscribe).toHaveBeenCalledWith({ topic: 'deploy_tasks', fromBeginning: false });
    expect(consumerMock.run).toHaveBeenCalledTimes(1);
  });

  it('processes a deploy task and publishes the result payload', async () => {
    const worker = new DeployWorkerSimple(baseConfig, { producer: producerMock } as any);

    await (worker as any).handleDeployTask({
      message: {
        value: Buffer.from(JSON.stringify({
          taskId: 'deploy-task-1',
          serviceName: 'web-service',
          version: '1.2.3',
          environment: 'staging',
          platform: 'kubernetes',
        })),
      },
    });

    expect(producerMock.send).toHaveBeenCalledTimes(1);
    const sendCall = producerMock.send.mock.calls[0]?.[0];
    expect(sendCall.topic).toBe('deploy_results');
    expect(sendCall.messages[0].key).toBe('deploy-task-1');

    const payload = JSON.parse(sendCall.messages[0].value as string);
    expect(payload).toEqual(expect.objectContaining({
      taskId: 'deploy-task-1',
      serviceName: 'web-service',
      result: 'SUCCESS',
      eventType: 'deploy_completed',
    }));
  });

  it('skips empty deploy messages without publishing', async () => {
    const worker = new DeployWorkerSimple(baseConfig, { producer: producerMock } as any);

    await (worker as any).handleDeployTask({
      message: { value: undefined },
    });

    expect(producerMock.send).not.toHaveBeenCalled();
  });

  it('disconnects the consumer when stopped', async () => {
    const worker = new DeployWorkerSimple(baseConfig, { producer: producerMock } as any);
    (worker as any).isRunning = true;

    await worker.stop();

    expect(consumerMock.disconnect).toHaveBeenCalledTimes(1);
    expect((worker as any).isRunning).toBe(false);
  });
});