const kafkaServiceMock = { isProducerConnected: jest.fn(() => true) };
const redisServiceMock = { connected: jest.fn(() => true) };

function kafkaModule() {
  return { kafkaService: kafkaServiceMock };
}
function redisModule() {
  return { redisService: redisServiceMock };
}
function loggerModule() {
  return { logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } };
}

jest.mock('../../services/kafka.service', kafkaModule);
jest.mock('../../services/kafka.service.js', kafkaModule);
jest.mock('../../services/redis.service', redisModule);
jest.mock('../../services/redis.service.js', redisModule);
jest.mock('../../utils/logger', loggerModule);
jest.mock('../../utils/logger.js', loggerModule);

describe('health.routes import', () => {
  it('imports the router module', async () => {
    const mod = await import('../../routes/health.routes');
    expect(typeof mod.default).toBe('function');
  });
});

