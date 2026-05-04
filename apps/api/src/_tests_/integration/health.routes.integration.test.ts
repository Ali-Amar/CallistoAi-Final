import express from 'express';
import request from 'supertest';

const kafkaServiceMock = {
  isProducerConnected: jest.fn(() => true),
};

const redisServiceMock = {
  connected: jest.fn(() => true),
};

const loggerMock = {
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
};

jest.mock('../../services/kafka.service', () => ({ kafkaService: kafkaServiceMock }));
jest.mock('../../services/kafka.service.js', () => ({ kafkaService: kafkaServiceMock }));
jest.mock('../../services/redis.service', () => ({ redisService: redisServiceMock }));
jest.mock('../../services/redis.service.js', () => ({ redisService: redisServiceMock }));
jest.mock('../../utils/logger', () => ({ logger: loggerMock }));
jest.mock('../../utils/logger.js', () => ({ logger: loggerMock }));

import healthRouter from '../../routes/health.routes';

function createApp(): express.Express {
  const app = express();
  app.use('/api/health', healthRouter);
  return app;
}

describe('health.routes integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    kafkaServiceMock.isProducerConnected.mockReturnValue(true);
    redisServiceMock.connected.mockReturnValue(true);
  });

  it('returns a healthy payload when both dependencies are connected', async () => {
    const response = await request(createApp()).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      status: 'healthy',
      services: { kafka: true, redis: true },
    }));
    expect(typeof response.body.timestamp).toBe('string');
    expect(response.body.uptime).toEqual(expect.any(Number));
    expect(response.body.memory).toEqual(expect.objectContaining({ rss: expect.any(Number) }));
  });

  it.each([
    ['kafka', false, true],
    ['redis', true, false],
  ] as const)('returns degraded health when %s is unavailable', async (_service, kafkaConnected, redisConnected) => {
    kafkaServiceMock.isProducerConnected.mockReturnValue(kafkaConnected);
    redisServiceMock.connected.mockReturnValue(redisConnected);

    const response = await request(createApp()).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('degraded');
    expect(response.body.services).toEqual({ kafka: kafkaConnected, redis: redisConnected });
  });

  it('returns unhealthy when the health handler throws unexpectedly', async () => {
    kafkaServiceMock.isProducerConnected.mockImplementationOnce(() => {
      throw new Error('kafka unavailable');
    });

    const response = await request(createApp()).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: 'unhealthy',
      error: 'Health check failed',
    });
    expect(loggerMock.error).toHaveBeenCalled();
  });

  it('returns ready when all dependencies are available', async () => {
    const response = await request(createApp()).get('/api/health/ready');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ready: true });
  });

  it.each([
    ['kafka', false, true],
    ['redis', true, false],
  ] as const)('returns not ready when %s is down', async (_service, kafkaConnected, redisConnected) => {
    kafkaServiceMock.isProducerConnected.mockReturnValue(kafkaConnected);
    redisServiceMock.connected.mockReturnValue(redisConnected);

    const response = await request(createApp()).get('/api/health/ready');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ ready: false });
  });

  it('returns alive for the live probe without checking dependencies', async () => {
    const response = await request(createApp()).get('/api/health/live');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ alive: true });
    expect(kafkaServiceMock.isProducerConnected).not.toHaveBeenCalled();
    expect(redisServiceMock.connected).not.toHaveBeenCalled();
  });
});

