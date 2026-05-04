import express from 'express';
import request from 'supertest';

const redisServiceMock = {
  get: jest.fn(),
};

const testAgentMock = {
  execute: jest.fn(),
  analyzeTestResults: jest.fn(),
};

jest.mock('../../services/redis.service', () => ({ redisService: redisServiceMock }));
jest.mock('../../services/redis.service.js', () => ({ redisService: redisServiceMock }));
jest.mock('../../agents/orchestrator/test-agent.js', () => ({ testAgent: testAgentMock }));
jest.mock('../../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import testRouter from '../../routes/test.routes';

describe('Test Routes Integration', () => {
  let app: express.Express;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use('/api/tests', testRouter);
    redisServiceMock.get.mockReset();
    testAgentMock.execute.mockReset();
    testAgentMock.analyzeTestResults.mockReset();
  });

  describe('POST /api/tests', () => {
    it('returns 400 when required fields are missing', async () => {
      const res = await request(app).post('/api/tests').send({ serviceName: 'svc' });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Missing required fields');
    });

    it('returns 400 for invalid testType', async () => {
      const res = await request(app).post('/api/tests').send({
        serviceName: 'svc',
        testType: 'not-valid',
        environment: 'staging',
      });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid testType');
    });

    it('returns 500 when agent returns an error', async () => {
      testAgentMock.execute.mockResolvedValueOnce({
        error: 'failed',
        messages: [{ content: 'x' }],
      });

      const res = await request(app).post('/api/tests').send({
        serviceName: 'svc',
        testType: 'unit',
        environment: 'staging',
      });
      expect(res.status).toBe(500);
      expect(res.body.error).toBe('failed');
    });

    it('returns 200 skipped when execution is not required', async () => {
      testAgentMock.execute.mockResolvedValueOnce({
        messages: [{ content: 'x' }],
        analysis: { shouldExecute: false, reason: 'not needed', priority: 'low', riskLevel: 'low' },
      });

      const res = await request(app).post('/api/tests').send({
        serviceName: 'svc',
        testType: 'unit',
        environment: 'staging',
      });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('skipped');
      expect(res.body.reason).toContain('not needed');
    });

    it('returns 201 queued when execution is required', async () => {
      testAgentMock.execute.mockResolvedValueOnce({
        taskId: 'task-1',
        messages: [{ content: 'x' }],
        analysis: { shouldExecute: true, priority: 'normal', riskLevel: 'medium', estimatedDuration: 12 },
      });

      const res = await request(app).post('/api/tests').send({
        serviceName: 'svc',
        testType: 'integration',
        environment: 'staging',
      });
      expect(res.status).toBe(201);
      expect(res.body.status).toBe('queued');
      expect(res.body.taskId).toBe('task-1');
    });
  });

  describe('GET /api/tests/:taskId', () => {
    it('returns 404 when the task status is missing', async () => {
      redisServiceMock.get.mockResolvedValueOnce(null);
      const res = await request(app).get('/api/tests/task-1');
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Test task not found');
    });

    it('returns 200 when task status exists and normalizes counters', async () => {
      redisServiceMock.get.mockResolvedValueOnce(JSON.stringify({
        taskId: 'task-1',
        status: 'completed',
        result: 'SUCCESS',
        buildNumber: 7,
        duration: 1200,
        timestamp: 123,
      }));

      const res = await request(app).get('/api/tests/task-1');
      expect(res.status).toBe(200);
      expect(res.body.taskId).toBe('task-1');
      expect(res.body.passed).toBe(0);
      expect(res.body.failed).toBe(0);
      expect(res.body.skipped).toBe(0);
    });
  });

  describe('POST /api/tests/analyze', () => {
    it('returns 400 when required fields are missing', async () => {
      const res = await request(app).post('/api/tests/analyze').send({ serviceName: 'svc' });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Missing required fields');
    });

    it('returns analysis summary for valid requests', async () => {
      testAgentMock.analyzeTestResults.mockResolvedValueOnce({ outcome: 'ok' });
      const res = await request(app).post('/api/tests/analyze').send({
        serviceName: 'svc',
        testType: 'unit',
        passed: 9,
        failed: 1,
        skipped: 0,
      });
      expect(res.status).toBe(200);
      expect(res.body.summary.total).toBe(10);
      expect(res.body.summary.successRate).toBe('90.00%');
    });
  });
});

