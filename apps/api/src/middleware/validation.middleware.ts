/**
 * Validation middleware for Express routes
 * Validates request body, params, and query parameters
 */

import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

export interface ValidatedRequest extends Request {
  validatedBody?: Record<string, any>;
  validatedParams?: Record<string, any>;
  validatedQuery?: Record<string, any>;
}

/**
 * Generic validation middleware factory
 * @param schemas - Object containing schemas for body, params, and query
 * @returns Express middleware function
 */
export function validateRequest(schemas: {
  body?: z.ZodSchema;
  params?: z.ZodSchema;
  query?: z.ZodSchema;
}) {
  return async (
    req: ValidatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // Validate body
      if (schemas.body) {
        try {
          req.validatedBody = schemas.body.parse(req.body);
        } catch (error: any) {
          logger.warn('Body validation failed', {
            path: req.path,
            error: error.message,
            body: req.body
          });
          res.status(400).json({
            error: 'Invalid request body',
            details: error.errors || error.message
          });
          return;
        }
      }

      // Validate params
      if (schemas.params) {
        try {
          req.validatedParams = schemas.params.parse(req.params);
        } catch (error: any) {
          logger.warn('Params validation failed', {
            path: req.path,
            error: error.message,
            params: req.params
          });
          res.status(400).json({
            error: 'Invalid request parameters',
            details: error.errors || error.message
          });
          return;
        }
      }

      // Validate query
      if (schemas.query) {
        try {
          req.validatedQuery = schemas.query.parse(req.query);
        } catch (error: any) {
          logger.warn('Query validation failed', {
            path: req.path,
            error: error.message,
            query: req.query
          });
          res.status(400).json({
            error: 'Invalid query parameters',
            details: error.errors || error.message
          });
          return;
        }
      }

      next();
    } catch (error) {
      logger.error('Unexpected validation error', { error });
      res.status(500).json({ error: 'Validation error' });
    }
  };
}

/**
 * Validator for build requests
 */
export const validateBuildRequest = validateRequest({
  body: z.object({
    serviceName: z.string().min(1).max(100),
    commitHash: z.string().optional(),
    environment: z.enum(['development', 'staging', 'production']).default('development'),
    parameters: z.record(z.string()).optional()
  })
});

/**
 * Validator for service name in params
 */
export const validateServiceName = validateRequest({
  params: z.object({
    serviceName: z.string().min(1).max(100)
  })
});

/**
 * Validator for instruction endpoints
 */
export const validateInstruction = validateRequest({
  params: z.object({
    serviceName: z.string().min(1).max(100),
    task: z.enum(['build', 'test', 'deploy'])
  })
});

/**
 * Validator for intent parsing
 */
export const validateIntentMessage = validateRequest({
  body: z.object({
    message: z.string().min(1).max(1000).trim()
  })
});

/**
 * Validator for task ID in params
 */
export const validateTaskId = validateRequest({
  params: z.object({
    taskId: z.string().uuid()
  })
});
