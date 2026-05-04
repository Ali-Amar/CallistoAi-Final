jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import { logSanitization, sanitizeCommitHash, sanitizeObject, sanitizeServiceName, sanitizeString, sanitizeUrl } from '../../utils/sanitizer';

describe('sanitizer utils', () => {
  it('sanitizeString trims, removes dangerous characters, and enforces maxLength', () => {
    expect(sanitizeString('  hello<>  ')).toBe('hello');
    expect(sanitizeString("a'b\"c`d;e\\f")).toBe('abcdef');
    expect(sanitizeString('1234567890', 5)).toBe('12345');
  });

  it('sanitizeString returns empty string for non-strings', () => {
    expect(sanitizeString('' as any)).toBe('');
    expect(sanitizeString(null as any)).toBe('');
    expect(sanitizeString(undefined as any)).toBe('');
    expect(sanitizeString(123 as any)).toBe('');
  });

  it('sanitizeServiceName lowercases and keeps only a-z, 0-9, hyphen', () => {
    expect(sanitizeServiceName('My_Service@Name!')).toBe('myservicename');
    expect(sanitizeServiceName('A-B-C')).toBe('a-b-c');
  });

  it('sanitizeCommitHash keeps only lowercase hex and clamps to 40 chars', () => {
    expect(sanitizeCommitHash('ABCdef0123!!')).toBe('def0123');
    expect(sanitizeCommitHash('a'.repeat(100))).toBe('a'.repeat(40));
  });

  it('sanitizeObject sanitizes keys and string values and preserves primitives', () => {
    const input = {
      " bad<key> ": "  value'<>  ",
      num: 123,
      ok: true,
      nil: null,
      arr: [' a< ', 5],
    };

    const out = sanitizeObject(input as any);
    expect(out).toEqual({
      badkey: 'value',
      num: 123,
      ok: true,
      nil: null,
      arr: ['a', 5],
    });
  });

  it('logSanitization logs only when original differs', () => {
    const { logger } = require('../../utils/logger') as typeof import('../../utils/logger');
    logSanitization('same', 'same', 'ctx');
    expect(logger.warn).not.toHaveBeenCalled();

    logSanitization('a', 'b', 'ctx');
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  it('sanitizeUrl allows http/https and rejects others', () => {
    expect(sanitizeUrl('https://example.com/path')).toContain('https://example.com/path');
    expect(sanitizeUrl('http://example.com')).toContain('http://example.com');
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('not a url')).toBe('');
  });

  it('sanitizeUrl can be configured to allow additional protocols', () => {
    expect(sanitizeUrl('ftp://example.com', ['ftp'])).toContain('ftp://example.com');
  });
});

