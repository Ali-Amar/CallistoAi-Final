/**
 * Error handling middleware for Express
 * Provides global error handling and 404 handling
 */

import type { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';

export interface ApiError extends Error {
  statusCode?: number;
  details?: Record<string, any>;
}

/**
 * Global error handler middleware
 * Must be the last middleware in the app
 */
export function errorHandler(
  err: ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  logger.error('Request error', {
    statusCode,
    message,
    path: req.path,
    method: req.method,
    details: err.details,
  });

  // Don't expose internal details in production
  const response: any = {
    error: message,
  };

  if (process.env.NODE_ENV !== 'production') {
    response.details = err.details;
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}

/**
 * 404 handler middleware
 * Should be added before errorHandler
 */
export function notFoundHandler(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const error: ApiError = new Error(`Route not found: ${req.method} ${req.path}`);
  error.statusCode = 404;
  next(error);
}

/**
 * Async error wrapper for route handlers
 * Automatically catches errors from async functions
 */
export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Create a standardized API error
 */
export function createApiError(
  message: string,
  statusCode: number = 500,
  details?: Record<string, any>
): ApiError {
  const error: ApiError = new Error(message);
  error.statusCode = statusCode;
  error.details = details;
  return error;
}
