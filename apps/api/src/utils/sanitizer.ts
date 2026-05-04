/**
 * Input sanitization utilities for CallistoAI API
 * Prevents injection attacks and malicious input
 */

import { logger } from './logger.js';

/**
 * Sanitize string input to prevent injection attacks
 * Removes dangerous characters and limits length
 */
export function sanitizeString(input: string, maxLength: number = 1000): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  // Trim whitespace
  let sanitized = input.trim();

  // Limit length
  sanitized = sanitized.substring(0, maxLength);

  // Remove potentially dangerous characters
  sanitized = sanitized.replace(/[<>\"'`;\\]/g, '');

  return sanitized;
}

/**
 * Sanitize service name (alphanumeric + hyphens only)
 * Enforces strict naming convention
 */
export function sanitizeServiceName(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  return input
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .substring(0, 100);
}

/**
 * Sanitize commit hash (hexadecimal only)
 * Ensures valid git commit hash format
 */
export function sanitizeCommitHash(input: string): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  return input.replace(/[^a-f0-9]/g, '').substring(0, 40);
}

/**
 * Sanitize object recursively
 * Cleans all string values in an object
 */
export function sanitizeObject(
  obj: Record<string, any>
): Record<string, any> {
  const sanitized: Record<string, any> = {};

  for (const [key, value] of Object.entries(obj)) {
    // Sanitize key
    const cleanKey = sanitizeString(key, 100);
    if (!cleanKey) continue;

    // Sanitize value based on type
    if (typeof value === 'string') {
      sanitized[cleanKey] = sanitizeString(value, 1000);
    } else if (typeof value === 'number') {
      sanitized[cleanKey] = value;
    } else if (typeof value === 'boolean') {
      sanitized[cleanKey] = value;
    } else if (value === null || value === undefined) {
      sanitized[cleanKey] = null;
    } else if (Array.isArray(value)) {
      sanitized[cleanKey] = value.map(item =>
        typeof item === 'string' ? sanitizeString(item, 500) : item
      );
    }
  }

  return sanitized;
}

/**
 * Log when sanitization is applied
 * Helps track potential security attempts
 */
export function logSanitization(
  original: string,
  sanitized: string,
  context: string
): void {
  if (original !== sanitized) {
    logger.warn('Input sanitization applied', {
      context,
      originalLength: original.length,
      sanitizedLength: sanitized.length,
    });
  }
}

/**
 * Validate and sanitize a URL
 * Prevents protocol attacks
 */
export function sanitizeUrl(input: string, allowedProtocols: string[] = ['http', 'https']): string {
  try {
    const url = new URL(input);
    if (!allowedProtocols.includes(url.protocol.slice(0, -1))) {
      return '';
    }
    return url.toString();
  } catch {
    return '';
  }
}
