/**
 * Error Handling and Validation Utilities
 * 
 * Provides error handling, validation, and response formatting
 */

import winston from 'winston';

const logger = winston.createLogger ? winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()]
}) : {
  info: (...args) => console.log('[INFO]', ...args),
  error: (...args) => console.error('[ERROR]', ...args),
  warn: (...args) => console.warn('[WARN]', ...args),
  debug: (...args) => console.debug('[DEBUG]', ...args)
};

/**
 * Custom error class for API errors
 */
export class APIError extends Error {
  constructor(message, statusCode = 500, errorCode = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

/**
 * Error handling middleware
 */
export function errorHandler(err, req, res, next) {
  logger.error('Error:', {
    message: err.message,
    statusCode: err.statusCode || 500,
    errorCode: err.errorCode || 'INTERNAL_ERROR',
    stack: err.stack
  });

  const statusCode = err.statusCode || 500;
  const errorCode = err.errorCode || 'INTERNAL_ERROR';

  res.status(statusCode).json({
    error: {
      code: errorCode,
      message: err.message,
      timestamp: new Date().toISOString(),
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    }
  });
}

/**
 * Validate request has required fields
 */
export function validateRequest(requiredFields) {
  return (req, res, next) => {
    const missingFields = requiredFields.filter(field => !req.body[field]);

    if (missingFields.length > 0) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: `Missing required fields: ${missingFields.join(', ')}`,
          missingFields
        }
      });
    }

    next();
  };
}

/**
 * Validate tool name format
 */
export function validateToolName(toolName) {
  if (!toolName || typeof toolName !== 'string') {
    throw new APIError('Invalid tool name', 400, 'INVALID_TOOL_NAME');
  }

  if (!/^[a-zA-Z0-9_]+$/.test(toolName)) {
    throw new APIError('Tool name contains invalid characters', 400, 'INVALID_TOOL_NAME');
  }

  if (toolName.length > 100) {
    throw new APIError('Tool name is too long', 400, 'INVALID_TOOL_NAME');
  }

  return toolName;
}

/**
 * Validate tool arguments
 */
export function validateToolArguments(args) {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    throw new APIError('Tool arguments must be an object', 400, 'INVALID_ARGUMENTS');
  }

  // Check argument size
  const argsSize = JSON.stringify(args).length;
  if (argsSize > 1024 * 100) { // 100KB limit
    throw new APIError('Tool arguments exceed size limit', 400, 'ARGUMENTS_TOO_LARGE');
  }

  return args;
}

/**
 * Sanitize tool name for logging
 */
export function sanitizeToolName(toolName) {
  return toolName
    .replace(/[^a-zA-Z0-9_]/g, '')
    .substring(0, 50);
}

/**
 * Sanitize arguments for logging (remove sensitive data)
 */
export function sanitizeArguments(args) {
  const sensitiveKeys = ['password', 'token', 'key', 'secret', 'apiKey', 'auth'];
  const sanitized = { ...args };

  for (const key of sensitiveKeys) {
    if (key in sanitized) {
      sanitized[key] = '[REDACTED]';
    }
  }

  return sanitized;
}

/**
 * Format successful response
 */
export function successResponse(data, message = 'Success') {
  return {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  };
}

/**
 * Format error response
 */
export function errorResponse(code, message, statusCode = 500) {
  return {
    success: false,
    error: {
      code,
      message,
      timestamp: new Date().toISOString()
    }
  };
}

/**
 * Handle async route errors
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Rate limiting error handler
 */
export function rateLimitHandler(req, res) {
  res.status(429).json(
    errorResponse('RATE_LIMITED', 'Too many requests, please try again later', 429)
  );
}

/**
 * Timeout error handler
 */
export function timeoutHandler(req, res) {
  res.status(504).json(
    errorResponse('GATEWAY_TIMEOUT', 'Request timed out', 504)
  );
}

/**
 * Not found error handler
 */
export function notFoundHandler(req, res) {
  res.status(404).json(
    errorResponse('NOT_FOUND', `Endpoint ${req.path} not found`, 404)
  );
}

export default {
  APIError,
  errorHandler,
  validateRequest,
  validateToolName,
  validateToolArguments,
  sanitizeToolName,
  sanitizeArguments,
  successResponse,
  errorResponse,
  asyncHandler,
  rateLimitHandler,
  timeoutHandler,
  notFoundHandler
};
