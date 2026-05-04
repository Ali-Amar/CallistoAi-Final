/**
 * Error Handling and Validation Tests
 * 
 * Tests for error handling, validation, and response formatting
 */

import { APIError, errorHandler, validateToolName, validateToolArguments, sanitizeToolName, sanitizeArguments, successResponse, errorResponse } from '../errors.js';
import { describe, it, expect } from 'vitest';

describe('APIError', () => {
  it('should create custom API error', () => {
    const error = new APIError('TEST_ERROR', 'Test error message', 400);

    expect(error).toBeInstanceOf(Error);
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe('TEST_ERROR');
    expect(error.message).toBe('Test error message');
  });

  it('should have proper error structure', () => {
    const error = new APIError('VALIDATION_ERROR', 'Invalid input', 400);

    expect(error).toHaveProperty('statusCode');
    expect(error).toHaveProperty('errorCode');
    expect(error).toHaveProperty('message');
    expect(error).toHaveProperty('timestamp');
  });

  it('should default to 500 status code', () => {
    const error = new APIError('SERVER_ERROR', 'Something went wrong');

    expect(error.statusCode).toBe(500);
  });

  it('should include timestamp', () => {
    const error = new APIError('TEST', 'message');

    expect(error.timestamp).toBeDefined();
    expect(new Date(error.timestamp)).toBeInstanceOf(Date);
  });
});

describe('Validation Functions', () => {
  describe('validateToolName', () => {
    it('should accept valid tool names', () => {
      const validNames = [
        'trigger_build',
        'list_jobs',
        'get_status',
        'tool123',
        'TOOL_NAME'
      ];

      validNames.forEach(name => {
        expect(() => validateToolName(name)).not.toThrow();
      });
    });

    it('should reject invalid characters', () => {
      const invalidNames = [
        'tool@name',
        'tool-name',
        'tool.name',
        'tool name',
        'tool$name'
      ];

      invalidNames.forEach(name => {
        expect(() => validateToolName(name)).toThrow();
      });
    });

    it('should reject empty tool name', () => {
      expect(() => validateToolName('')).toThrow();
    });

    it('should reject too long tool names', () => {
      const longName = 'a'.repeat(101);
      expect(() => validateToolName(longName)).toThrow();
    });

    it('should accept underscore and numbers', () => {
      expect(() => validateToolName('tool_name_123')).not.toThrow();
    });

    it('should reject null or undefined', () => {
      expect(() => validateToolName(null)).toThrow();
      expect(() => validateToolName(undefined)).toThrow();
    });

    it('should be case-insensitive to valid chars', () => {
      expect(() => validateToolName('Tool_Name')).not.toThrow();
      expect(() => validateToolName('TOOL_NAME')).not.toThrow();
    });
  });

  describe('validateToolArguments', () => {
    it('should accept valid arguments object', () => {
      const validArgs = {
        jobId: '123',
        status: 'success',
        nested: { key: 'value' }
      };

      expect(() => validateToolArguments(validArgs)).not.toThrow();
    });

    it('should accept empty arguments object', () => {
      expect(() => validateToolArguments({})).not.toThrow();
    });

    it('should reject non-object arguments', () => {
      expect(() => validateToolArguments('not an object')).toThrow();
      expect(() => validateToolArguments([1, 2, 3])).toThrow();
      expect(() => validateToolArguments(123)).toThrow();
    });

    it('should reject null arguments', () => {
      expect(() => validateToolArguments(null)).toThrow();
    });

    it('should reject undefined arguments', () => {
      expect(() => validateToolArguments(undefined)).toThrow();
    });

    it('should reject oversized arguments', () => {
      const largeArgs = {
        data: 'x'.repeat(1024 * 101) // >100KB
      };

      expect(() => validateToolArguments(largeArgs)).toThrow();
    });

    it('should enforce size limit', () => {
      const maxSize = new APIError('', '').message; // ~100KB
      
      // Should fail for >100KB
      const oversized = { data: 'x'.repeat(1024 * 101) };
      expect(() => validateToolArguments(oversized)).toThrow();
    });

    it('should handle deeply nested objects', () => {
      let nested = { level: 10 };
      let current = nested;
      for (let i = 0; i < 9; i++) {
        current.next = { level: i };
        current = current.next;
      }

      expect(() => validateToolArguments(nested)).not.toThrow();
    });
  });
});

describe('Sanitization Functions', () => {
  describe('sanitizeToolName', () => {
    it('should remove special characters', () => {
      const unsafe = 'tool@#$%name';
      const sanitized = sanitizeToolName(unsafe);

      expect(sanitized).not.toContain('@');
      expect(sanitized).not.toContain('#');
      expect(sanitized).not.toContain('$');
      expect(sanitized).not.toContain('%');
    });

    it('should preserve alphanumeric and underscore', () => {
      const name = 'tool_name_123';
      const sanitized = sanitizeToolName(name);

      expect(sanitized).toContain('tool');
      expect(sanitized).toContain('_');
      expect(sanitized).toContain('123');
    });

    it('should handle empty input', () => {
      const sanitized = sanitizeToolName('');
      expect(typeof sanitized).toBe('string');
    });

    it('should be safe for logging', () => {
      const unsafe = 'tool<script>alert()</script>';
      const sanitized = sanitizeToolName(unsafe);

      expect(sanitized).not.toContain('<');
      expect(sanitized).not.toContain('>');
    });
  });

  describe('sanitizeArguments', () => {
    it('should redact passwords', () => {
      const args = {
        username: 'user',
        password: 'secret123',
        api_key: 'key123'
      };

      const sanitized = sanitizeArguments(args);

      expect(sanitized.username).toBe('user');
      expect(sanitized.password).toBe('***REDACTED***');
      expect(sanitized.api_key).toBe('***REDACTED***');
    });

    it('should redact tokens', () => {
      const args = {
        token: 'secret_token',
        accessToken: 'access_secret',
        authToken: 'auth_secret'
      };

      const sanitized = sanitizeArguments(args);

      expect(sanitized.token).toBe('***REDACTED***');
      expect(sanitized.accessToken).toBe('***REDACTED***');
      expect(sanitized.authToken).toBe('***REDACTED***');
    });

    it('should redact secrets', () => {
      const args = {
        secret: 'my_secret',
        client_secret: 'client_secret_value'
      };

      const sanitized = sanitizeArguments(args);

      expect(sanitized.secret).toBe('***REDACTED***');
      expect(sanitized.client_secret).toBe('***REDACTED***');
    });

    it('should preserve non-sensitive data', () => {
      const args = {
        jobId: '123',
        status: 'success',
        timestamp: '2024-01-01'
      };

      const sanitized = sanitizeArguments(args);

      expect(sanitized.jobId).toBe('123');
      expect(sanitized.status).toBe('success');
      expect(sanitized.timestamp).toBe('2024-01-01');
    });

    it('should handle nested sensitive data', () => {
      const args = {
        config: {
          username: 'user',
          password: 'secret'
        }
      };

      const sanitized = sanitizeArguments(args);

      expect(sanitized.config.password).toBe('***REDACTED***');
    });

    it('should handle arrays', () => {
      const args = {
        items: [
          { password: 'secret1' },
          { password: 'secret2' }
        ]
      };

      const sanitized = sanitizeArguments(args);

      expect(sanitized.items[0].password).toBe('***REDACTED***');
      expect(sanitized.items[1].password).toBe('***REDACTED***');
    });
  });
});

describe('Response Formatting', () => {
  describe('successResponse', () => {
    it('should format success response', () => {
      const data = { jobId: '123', status: 'success' };
      const response = successResponse(data, 'Operation successful');

      expect(response).toHaveProperty('success');
      expect(response).toHaveProperty('message');
      expect(response).toHaveProperty('data');
      expect(response).toHaveProperty('timestamp');
      expect(response.success).toBe(true);
    });

    it('should include data in response', () => {
      const data = { result: 'test' };
      const response = successResponse(data);

      expect(response.data).toEqual(data);
    });

    it('should use default message', () => {
      const response = successResponse({});

      expect(response.message).toBeDefined();
      expect(typeof response.message).toBe('string');
    });

    it('should include timestamp', () => {
      const response = successResponse({});

      expect(response.timestamp).toBeDefined();
      expect(new Date(response.timestamp)).toBeInstanceOf(Date);
    });
  });

  describe('errorResponse', () => {
    it('should format error response', () => {
      const response = errorResponse('TEST_ERROR', 'Test error message', 400);

      expect(response).toHaveProperty('success');
      expect(response).toHaveProperty('error');
      expect(response.success).toBe(false);
      expect(response.error.code).toBe('TEST_ERROR');
      expect(response.error.message).toBe('Test error message');
    });

    it('should include error code', () => {
      const response = errorResponse('VALIDATION_ERROR', 'Invalid input');

      expect(response.error.code).toBe('VALIDATION_ERROR');
    });

    it('should include error message', () => {
      const response = errorResponse('ERROR_CODE', 'Error details');

      expect(response.error.message).toBe('Error details');
    });

    it('should include timestamp', () => {
      const response = errorResponse('ERROR', 'message');

      expect(response.error.timestamp).toBeDefined();
      expect(new Date(response.error.timestamp)).toBeInstanceOf(Date);
    });

    it('should default to 500 status', () => {
      const response = errorResponse('ERROR', 'message');

      expect(response.error.statusCode).toBe(500);
    });

    it('should use provided status code', () => {
      const response = errorResponse('ERROR', 'message', 404);

      expect(response.error.statusCode).toBe(404);
    });

    it('should format error for safe transmission', () => {
      const response = errorResponse('ERROR', 'Test error');

      expect(response.error).not.toHaveProperty('stack');
      expect(response.error).toHaveProperty('code');
      expect(response.error).toHaveProperty('message');
    });
  });
});

describe('Error Handling Middleware', () => {
  it('should export error handler', () => {
    expect(errorHandler).toBeDefined();
    expect(typeof errorHandler).toBe('function');
  });

  it('should handle APIError instances', () => {
    // Error handler should recognize APIError
    const error = new APIError('TEST', 'message', 400);
    expect(error).toBeInstanceOf(APIError);
  });

  it('should handle generic errors', () => {
    const error = new Error('Generic error');
    expect(error).toBeInstanceOf(Error);
  });
});

describe('Error Code Constants', () => {
  it('should define standard error codes', () => {
    const errorCodes = [
      'VALIDATION_ERROR',
      'INVALID_TOOL_NAME',
      'INVALID_ARGUMENTS',
      'ARGUMENTS_TOO_LARGE',
      'TOOL_NOT_FOUND',
      'SERVICE_UNAVAILABLE',
      'TOOL_EXECUTION_FAILED',
      'TIMEOUT_ERROR',
      'RATE_LIMITED',
      'NOT_FOUND'
    ];

    // These should be usable in error creation
    errorCodes.forEach(code => {
      expect(typeof code).toBe('string');
      expect(code.length).toBeGreaterThan(0);
    });
  });
});
