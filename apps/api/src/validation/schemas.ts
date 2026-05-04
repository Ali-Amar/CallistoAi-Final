/**
 * Zod validation schemas for CallistoAI API
 * Provides input validation and type safety for all endpoints
 */

import { z } from 'zod';

/**
 * ============================================
 * BUILD ENDPOINT SCHEMAS
 * ============================================
 */

export const TriggerBuildSchema = z.object({
  serviceName: z
    .string()
    .min(1, 'Service name is required')
    .max(100, 'Service name too long')
    .regex(/^[a-z0-9-]+$/, 'Service name must contain only lowercase letters, numbers, and hyphens'),
  
  commitHash: z
    .string()
    .min(7, 'Commit hash must be at least 7 characters')
    .max(40, 'Commit hash too long')
    .optional(),
  
  environment: z
    .enum(['development', 'staging', 'production'])
    .default('development'),
  
  parameters: z
    .record(z.string())
    .optional()
    .default({})
});

export type TriggerBuildRequest = z.infer<typeof TriggerBuildSchema>;

export const GetBuildStatusSchema = z.object({
  taskId: z
    .string()
    .uuid('Invalid task ID format')
});

export type GetBuildStatusRequest = z.infer<typeof GetBuildStatusSchema>;

/**
 * ============================================
 * DEPENDENCY ENDPOINT SCHEMAS
 * ============================================
 */

export const GetServiceSchema = z.object({
  serviceName: z
    .string()
    .min(1, 'Service name required')
    .max(100, 'Service name too long')
    .regex(/^[a-z0-9-]+$/, 'Invalid service name format')
});

export type GetServiceRequest = z.infer<typeof GetServiceSchema>;

export const GetInstructionsSchema = z.object({
  serviceName: z
    .string()
    .min(1, 'Service name required')
    .max(100, 'Service name too long'),
  
  task: z.enum(['build', 'test', 'deploy'])
});

export type GetInstructionsRequest = z.infer<typeof GetInstructionsSchema>;

export const GetDependencyGraphSchema = z.object({
  serviceName: z
    .string()
    .min(1, 'Service name required')
    .max(100, 'Service name too long')
    .optional(),
  
  includeHistory: z
    .boolean()
    .optional()
    .default(false)
});

export type GetDependencyGraphRequest = z.infer<typeof GetDependencyGraphSchema>;

/**
 * ============================================
 * INTENT PARSING SCHEMAS
 * ============================================
 */

export const ParseIntentSchema = z.object({
  message: z
    .string()
    .min(1, 'Message is required')
    .max(1000, 'Message too long')
    .trim()
});

export type ParseIntentRequest = z.infer<typeof ParseIntentSchema>;

export const IntentResponseSchema = z.object({
  action: z.enum(['build', 'test', 'deploy', 'status', 'help']),
  serviceName: z.string().optional(),
  environment: z.enum(['development', 'staging', 'production']).optional(),
  confidence: z.number().min(0).max(100)
});

export type IntentResponse = z.infer<typeof IntentResponseSchema>;

/**
 * ============================================
 * UTILITY VALIDATORS
 * ============================================
 */

/**
 * Validate input against a schema
 * Returns validation result with error details
 */
export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { valid: true; data: T } | { valid: false; error: string; details?: any } {
  try {
    const validData = schema.parse(data);
    return { valid: true, data: validData };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const message = error.errors
        .map(e => `${e.path.join('.')}: ${e.message}`)
        .join(', ');
      return { valid: false, error: message, details: error.errors };
    }
    return { valid: false, error: 'Validation failed' };
  }
}

/**
 * Create a validation error response
 */
export function createValidationError(message: string, details?: any) {
  return {
    error: 'Validation Error',
    message,
    ...(details && { details })
  };
}
