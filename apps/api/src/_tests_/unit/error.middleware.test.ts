import express from 'express';
import request from 'supertest';

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { asyncHandler, createApiError, errorHandler, notFoundHandler } from '../../middleware/error.middleware';

describe('error middleware', () => {
  it('createApiError attaches statusCode and details', () => {
    const err = createApiError('bad', 418, { a: 1 });
    expect(err.message).toBe('bad');
    expect(err.statusCode).toBe(418);
    expect(err.details).toEqual({ a: 1 });
  });

  it('notFoundHandler forwards a 404 error', async () => {
    const app = express();
    app.use(notFoundHandler);
    app.use((err: any, _req: any, res: any, _next: any) => res.status(err.statusCode || 500).json({ msg: err.message }));

    const res = await request(app).get('/missing');
    expect(res.status).toBe(404);
    expect(res.body.msg).toContain('Route not found');
  });

  it('asyncHandler forwards rejected async errors', async () => {
    const app = express();
    app.get('/boom', asyncHandler(async () => {
      throw createApiError('nope', 400);
    }));
    app.use((err: any, req: any, res: any, next: any) => errorHandler(err, req, res, next));

    const res = await request(app).get('/boom');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('nope');
  });

  it('errorHandler hides stack in production', async () => {
    const prior = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const app = express();
    app.get('/e', (_req, _res, next) => next(createApiError('x', 500, { secret: true })));
    app.use((err: any, req: any, res: any, next: any) => errorHandler(err, req, res, next));

    const res = await request(app).get('/e');
    expect(res.status).toBe(500);
    expect(res.body.error).toBe('x');
    expect(res.body.details).toBeUndefined();
    expect(res.body.stack).toBeUndefined();

    process.env.NODE_ENV = prior;
  });
});

