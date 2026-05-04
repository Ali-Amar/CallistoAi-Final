import express from 'express';
import request from 'supertest';
import { z } from 'zod';

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { validateRequest, validateBuildRequest, validateInstruction, validateIntentMessage, validateServiceName, validateTaskId } from '../../middleware/validation.middleware';

function makeApp(mw: any, handler: (req: any, res: any) => any) {
  const app = express();
  app.use(express.json());
  app.post('/x/:serviceName/:task', mw, handler);
  return app;
}

describe('validation middleware', () => {
  it('accepts valid body/params/query and populates validated fields', async () => {
    const mw = validateRequest({
      body: z.object({ a: z.string() }),
      params: z.object({ serviceName: z.string() }),
      query: z.object({ q: z.string().optional() }),
    });

    const app = makeApp(mw, (req, res) => res.json({
      body: req.validatedBody,
      params: req.validatedParams,
      query: req.validatedQuery,
    }));

    const res = await request(app)
      .post('/x/svc/build?q=hello')
      .send({ a: 'ok' });

    expect(res.status).toBe(200);
    expect(res.body.body).toEqual({ a: 'ok' });
    expect(res.body.params).toEqual({ serviceName: 'svc' });
    expect(res.body.query).toEqual({ q: 'hello' });
  });

  it('returns 400 for invalid body', async () => {
    const mw = validateIntentMessage;
    const app = makeApp(mw, (_req, res) => res.json({ ok: true }));

    const res = await request(app).post('/x/svc/build').send({ message: '' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request body');
  });

  it('returns 400 for invalid params', async () => {
    const app = makeApp(validateInstruction, (_req, res) => res.json({ ok: true }));
    const res = await request(app).post('/x/svc/not-a-task').send({ serviceName: 'x', commitHash: 'y', environment: 'development' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request parameters');
  });

  it('returns 400 for invalid query', async () => {
    const mw = validateRequest({
      query: z.object({ limit: z.coerce.number().int().min(1).max(10) }),
    });
    const app = makeApp(mw, (_req, res) => res.json({ ok: true }));

    const res = await request(app).post('/x/svc/build?limit=999').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid query parameters');
  });

  it('validateBuildRequest applies defaults for environment', async () => {
    const app = makeApp(validateBuildRequest, (req, res) => res.json(req.validatedBody));
    const res = await request(app).post('/x/svc/build').send({ serviceName: 'svc' });
    expect(res.status).toBe(200);
    expect(res.body.environment).toBe('development');
  });

  it('validateTaskId rejects non-uuid taskId', async () => {
    const app = express();
    app.get('/t/:taskId', validateTaskId, (_req, res) => res.json({ ok: true }));

    const res = await request(app).get('/t/not-a-uuid');
    expect(res.status).toBe(400);
  });

  it('validateServiceName rejects empty serviceName', async () => {
    const app = express();
    app.get('/s/:serviceName', validateServiceName, (_req, res) => res.json({ ok: true }));
    const res = await request(app).get('/s/');
    expect(res.status).toBe(404);
  });
});

