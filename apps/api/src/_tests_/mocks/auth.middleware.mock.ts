import type { NextFunction, Request, Response } from 'express';

export function authenticateToken(req: Request, res: Response, next: NextFunction): void {
  if (!req.headers.authorization) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  (req as any).user = {
    userId: 'test-user-id',
    email: 'user@example.com',
    role: 'developer',
  };
  (req as any).userId = 'test-user-id';
  next();
}

export function generateToken(): string {
  return 'mock-access-token';
}

export function getClientIpAddress(): string {
  return '127.0.0.1';
}

export function requireAdmin(_req: Request, _res: Response, next: NextFunction): void {
  next();
}

