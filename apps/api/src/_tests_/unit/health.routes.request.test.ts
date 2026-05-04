import express from 'express';
import request from 'supertest';

const kafkaServiceMock = { isProducerConnected: jest.fn(() => true) };
const redisServiceMock = { connected: jest.fn(() => true) };
const loggerMock = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() };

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

describe('health.routes request', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    kafkaServiceMock.isProducerConnected.mockReturnValue(true);
    redisServiceMock.connected.mockReturnValue(true);
  });

  it('returns the full health payload at /', async () => {
    const response = await request(createApp()).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('healthy');
    expect(response.body.services).toEqual({ kafka: true, redis: true });
    expect(response.body).toEqual(expect.objectContaining({
      uptime: expect.any(Number),
      memory: expect.objectContaining({ heapUsed: expect.any(Number) }),
    }));
  });

  it('returns degraded health at / when redis is down', async () => {
    redisServiceMock.connected.mockReturnValueOnce(false);

    const response = await request(createApp()).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('degraded');
    expect(response.body.services.redis).toBe(false);
  });

  it('returns unhealthy health when the root handler throws', async () => {
    redisServiceMock.connected.mockImplementationOnce(() => {
      throw new Error('redis unavailable');
    });

    const response = await request(createApp()).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'unhealthy', error: 'Health check failed' });
  });

  it.each([
    ['/api/health/ready', 200, { ready: true }],
    ['/api/health/live', 200, { alive: true }],
  ] as const)('responds to %s', async (url, expectedStatus, expectedBody) => {
    const response = await request(createApp()).get(url);

    expect(response.status).toBe(expectedStatus);
    expect(response.body).toEqual(expectedBody);
  });
});

