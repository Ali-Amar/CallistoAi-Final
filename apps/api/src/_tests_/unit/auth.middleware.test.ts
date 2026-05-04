import type { Request, Response, NextFunction } from 'express';

import { authenticateToken, generateToken, getClientIpAddress, optionalAuth, requireAdmin, requireRole, validateUserToken, verifyToken } from '../../middleware/auth.middleware';

function makeReq(headers: any = {}, remoteAddress: string | undefined = undefined): Request {
  return {
    headers,
    socket: { remoteAddress } as any,
  } as any;
}

describe('auth middleware (local-first)', () => {
  it('generateToken returns a JSON string containing payload', () => {
    const token = generateToken({ userId: 'u', email: 'e', role: 'admin' as any });
    expect(typeof token).toBe('string');
    expect(JSON.parse(token)).toEqual(expect.objectContaining({ userId: 'u', email: 'e' }));
  });

  it('verifyToken returns a local payload', () => {
    const payload = verifyToken('anything');
    expect(payload).not.toBeNull();
    expect(payload?.userId).toBeDefined();
    expect(payload?.role).toBeDefined();
  });

  it('authenticateToken attaches user + token and calls next', () => {
    const req = makeReq();
    const next = jest.fn() as NextFunction;
    authenticateToken(req, {} as Response, next);
    expect((req as any).user).toBeDefined();
    expect((req as any).token).toBe('local-session');
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('optionalAuth also attaches identity and calls next', () => {
    const req = makeReq();
    const next = jest.fn() as NextFunction;
    optionalAuth(req, {} as Response, next);
    expect((req as any).user).toBeDefined();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('requireRole returns middleware that calls next', () => {
    const mw = requireRole('admin');
    const next = jest.fn() as NextFunction;
    mw(makeReq(), {} as Response, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('requireAdmin calls next', () => {
    const next = jest.fn() as NextFunction;
    requireAdmin(makeReq(), {} as Response, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('validateUserToken attaches identity and calls next', async () => {
    const req = makeReq();
    const next = jest.fn() as NextFunction;
    await validateUserToken(req, {} as Response, next);
    expect((req as any).user).toBeDefined();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('getClientIpAddress prefers x-forwarded-for when present', () => {
    const req = makeReq({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' });
    expect(getClientIpAddress(req)).toBe('1.2.3.4');
  });

  it('getClientIpAddress falls back to socket remoteAddress', () => {
    const req = makeReq({}, '9.9.9.9');
    expect(getClientIpAddress(req)).toBe('9.9.9.9');
  });

  it('getClientIpAddress returns unknown if no ip available', () => {
    const req = makeReq({}, undefined as any);
    expect(getClientIpAddress(req)).toBe('unknown');
  });
});

