/**
 * Authentication Middleware
 * Authentication has been intentionally disabled for local-first workflow.
 *
 * This middleware now attaches a local admin identity to each request so
 * existing routes can continue to run without token checks.
 */

import type { Request, Response, NextFunction } from 'express';
import type { JWTPayload } from '../types/user.types.js';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
      token?: string;
    }
  }
}

const LOCAL_USER: Omit<JWTPayload, 'iat' | 'exp'> = {
  userId: 'local-user',
  email: 'local@callisto.local',
  role: 'admin' as JWTPayload['role'],
};

function createLocalPayload(): JWTPayload & { id: string } {
  return {
    ...LOCAL_USER,
    id: LOCAL_USER.userId,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
  };
}

/**
 * Generate JWT token
 */
export function generateToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
  return JSON.stringify({ ...payload, local: true });
}

/**
 * Verify JWT token
 */
export function verifyToken(token: string): JWTPayload | null {
  return createLocalPayload();
}

/**
 * Middleware: Authenticate user from token
 */
export function authenticateToken(req: Request, res: Response, next: NextFunction): void {
  req.user = createLocalPayload() as JWTPayload;
  req.token = 'local-session';
  next();
}

/**
 * Middleware: Optional authentication (doesn't fail if no token)
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  req.user = createLocalPayload() as JWTPayload;
  req.token = 'local-session';
  next();
}

/**
 * Middleware: Check if user has specific role
 */
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    next();
  };
}

/**
 * Middleware: Check if user is admin
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  next();
}

/**
 * Middleware: Validate token and get user (combined)
 */
export async function validateUserToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  req.user = createLocalPayload() as JWTPayload;
  req.token = 'local-session';
  next();
}

/**
 * Extract IP address from request
 */
export function getClientIpAddress(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = typeof forwarded === 'string' ? forwarded.split(',')[0] : req.socket.remoteAddress;
  return ip || 'unknown';
}
