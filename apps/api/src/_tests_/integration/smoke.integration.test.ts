import express from 'express';
import request from 'supertest';

const kafkaServiceMock = { isProducerConnected: jest.fn(() => true) };
const redisServiceMock = { connected: jest.fn(() => true) };

jest.mock('../../services/kafka.service', () => ({ kafkaService: kafkaServiceMock }));
jest.mock('../../services/kafka.service.js', () => ({ kafkaService: kafkaServiceMock }));
jest.mock('../../services/redis.service', () => ({ redisService: redisServiceMock }));
jest.mock('../../services/redis.service.js', () => ({ redisService: redisServiceMock }));
jest.mock('../../utils/logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }));
jest.mock('../../utils/logger.js', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }));

import healthRouter from '../../routes/health.routes';

describe('integration smoke', () => {
  it.each([
    ['/api/health', 200],
    ['/api/health/ready', 200],
    ['/api/health/live', 200],
  ] as const)('mounts and responds at %s', async (url, expectedStatus) => {
    const app = express();
    app.use('/api/health', healthRouter);

    const response = await request(app).get(url);

    expect(response.status).toBe(expectedStatus);
  });
});

