# Docker MCP Gateway - Test Suite Documentation

## Overview

The Docker MCP Gateway includes a comprehensive test suite covering:
- **HTTP endpoint testing** (health, status, tools, execution)
- **Connection pooling** (acquisition, release, health checks)
- **Caching behavior** (hit/miss, invalidation, TTL)
- **Error handling** (validation, sanitization, recovery)
- **Metrics collection** (HTTP, tool calls, pool, cache, MCP)

## Test Structure

```
__tests__/
├── gateway.test.js        # HTTP endpoint tests
├── pool.test.js          # Connection pool unit tests
├── cache.test.js         # Cache manager tests
├── errors.test.js        # Error handling tests
├── metrics.test.js       # Metrics collection tests
└── setup.js             # Jest configuration and global utilities
```

## Running Tests

### Run all tests
```bash
npm test
```

### Run specific test file
```bash
npm test -- __tests__/gateway.test.js
```

### Run with coverage
```bash
npm test -- --coverage
```

### Run in watch mode
```bash
npm test -- --watch
```

### Run a single test suite
```bash
npm test -- --testNamePattern="HTTP Request Metrics"
```

## Test Coverage

### gateway.test.js (200+ lines)

**Health & Status Endpoints**
- `/health` returns proper status
- `/status` returns detailed metrics and pool stats
- Timestamps included in all responses

**Tools Endpoint**
- `/tools` lists all available tools
- Tool categories (Jenkins, Neo4j, Kafka, Redis)
- Caching behavior for repeated requests
- `/tools/:name` returns tool details
- 404 for unknown tools
- Input validation (invalid characters, length limits)

**Tool Execution**
- `/call` validates required parameters
- Validates tool names
- Validates argument format and size
- Request body size limits
- Error handling for invalid requests

**Error Handling**
- 404 for unknown routes
- Proper error response format
- Stack traces excluded in production
- Error timestamps included

**Metrics Endpoint**
- `/metrics` returns Prometheus format
- Metrics contain expected metric names
- Text format with proper encoding

**Cache Behavior**
- Tools list caching
- Cache statistics tracking
- Cache message in response

**Content Type & Encoding**
- JSON responses for API endpoints
- Text format for metrics endpoint

**Response Format**
- Consistent success format (success, message, data, timestamp)
- Consistent error format (success, error code/message/timestamp)

**Performance**
- Health check responds quickly (<100ms)
- Status endpoint responds within limits

### pool.test.js (300+ lines)

**MCPConnection Tests**
- Connection creation and state tracking
- Request statistics
- Health check validation
- Graceful disconnect
- Command execution support

**MCPConnectionPool Tests**

*Initialization*
- Pool creation with configuration
- Minimum connections setup
- Pool statistics available

*Connection Acquisition*
- Acquire method exists and works
- Available connection tracking
- Pool exhaustion handling

*Connection Release*
- Release returns connections to pool
- Invalid connection handling
- Pool size maintenance

*Health Checking*
- Health checks run periodically
- Unhealthy connection replacement
- Health checks stop on shutdown

*Queue Management*
- Queue requests when pool exhausted
- Queue timeout handling
- FIFO queue processing

*Statistics*
- Pool stats tracking (total, active, available, waiting)
- Connection metrics accuracy
- Idle connection tracking
- Waiting request tracking

*Graceful Shutdown*
- Shutdown closes all connections
- Rejects new connections
- Waits for active connections
- Proper cleanup

*Error Handling*
- Handles connection failures
- Recovers from transient failures

**Pool Integration**
- Rapid acquire/release cycles
- Pool invariant maintenance
- Demand-based scaling

### cache.test.js (300+ lines)

**Initialization**
- Cache manager creation
- Configuration reading
- Support for disabled caching

**Key Generation**
- Keys from tool + arguments
- Consistent key generation
- Order-independent object keys
- Different keys for different tools/args

**Cache Operations**
- Set and get values
- TTL respect and expiry
- Tool-specific TTL handling
- Default TTL usage

**Cache Invalidation**
- Invalidate specific tool cache
- Clear all cache
- Handle non-existent tool invalidation

**Cacheability Detection**
- Identifies cacheable tools (GET, LIST, DESCRIBE)
- Identifies non-cacheable tools (mutations)
- Whitelist-based detection

**Statistics Tracking**
- Cache stats availability
- Hit/miss counting
- Hit rate calculation
- Error tracking

**Error Handling**
- Graceful get error handling
- Graceful set error handling
- Redis failure graceful degradation

**Shutdown**
- Graceful shutdown
- Stops accepting operations

**Disabled Cache**
- No caching when disabled
- Statistics show disabled status

**Cache Integration**
- Cache stampede prevention
- Concurrent operation handling
- Hit rate accuracy

### errors.test.js (250+ lines)

**APIError Class**
- Custom error creation
- Status code assignment
- Error code and message
- Timestamp inclusion

**Validation Functions**

*validateToolName*
- Accepts valid names (alphanumeric, underscore)
- Rejects invalid characters
- Enforces length limits (max 100)
- Handles null/undefined

*validateToolArguments*
- Accepts valid objects
- Accepts empty objects
- Rejects non-objects
- Enforces size limits (max 100KB)
- Handles deeply nested objects

**Sanitization Functions**

*sanitizeToolName*
- Removes special characters
- Preserves alphanumeric and underscore
- Safe for logging and JSON responses

*sanitizeArguments*
- Redacts passwords
- Redacts tokens and secrets
- Preserves non-sensitive data
- Handles nested objects and arrays

**Response Formatting**

*successResponse*
- Includes success flag, message, data, timestamp
- Uses provided message or default

*errorResponse*
- Includes error code, message, timestamp, status code
- Defaults to 500 status
- Excludes stack traces in production

**Error Code Constants**
- Standard error codes defined
- Proper usage in error creation

### metrics.test.js (350+ lines)

**Initialization**
- Metrics collector creation
- Configuration reading
- Disabled metrics support
- All metric types initialized

**HTTP Request Metrics**
- Records requests with method, route, status, duration
- Tracks by method, route, status code
- Records duration histogram
- Handles multiple requests

**Tool Call Metrics**
- Records tool calls with name, success, duration
- Tracks by tool name
- Tracks success status
- Records call duration

**Tool Error Metrics**
- Records tool errors
- Tracks error type
- Tracks error frequency

**Connection Pool Metrics**
- Records active connections
- Records available connections
- Records waiting requests
- Updates over time

**Cache Metrics**
- Records cache hits by tool
- Records cache misses by tool
- Distinguishes hits from misses

**MCP Ready Metric**
- Records MCP readiness state
- Tracks ready/not-ready

**Metrics Export**
- Exports Prometheus text format
- Includes metric names
- Includes metric types (gauge, counter, histogram)
- Includes help text
- Follows Prometheus text format

**Disabled Metrics**
- No collection when disabled
- Safe handling of all record calls

**Metrics Integration**
- Multiple metrics simultaneously
- Metric accumulation over time
- Error scenario tracking

## Test Execution Flow

### Setup
1. Jest loads configuration from `jest.config.json`
2. Setup file runs and configures test environment:
   - Sets NODE_ENV to 'test'
   - Sets default log level to 'error'
   - Mocks Redis client
   - Increases timeout to 10 seconds
   - Provides global utilities

### Test Run
1. Jest discovers all `.test.js` files in `__tests__/`
2. Tests run sequentially (no parallel by default)
3. Each test file is independent
4. Fixtures and mocks are set up/torn down per test

### Coverage
- Tracks code paths executed by tests
- Requires minimum 70% coverage globally
- Branches, functions, lines, statements tracked

## Key Testing Patterns

### 1. Connection Pool Testing
```javascript
it('should handle rapid acquire/release cycles', async () => {
  await pool.initialize();
  
  const operations = [];
  for (let i = 0; i < 5; i++) {
    operations.push(
      pool.acquire().then(conn => {
        if (conn) {
          setTimeout(() => pool.release(conn), 10);
        }
      })
    );
  }

  await Promise.all(operations);
  
  const stats = pool.getStats();
  expect(stats.active).toBeLessThanOrEqual(config.pool.maxConnections);
});
```

### 2. Cache Testing
```javascript
it('should respect cache TTL', async () => {
  await cache.set('tool', { id: '123' }, { result: 'success' }, 1);
  
  const cached = await cache.get('tool', { id: '123' });
  expect(cached === null || cached === value).toBe(true);

  await new Promise(resolve => setTimeout(resolve, 1500));

  const expired = await cache.get('tool', { id: '123' });
  expect(expired === null).toBe(true);
});
```

### 3. Error Handling Testing
```javascript
it('should redact passwords', () => {
  const args = {
    username: 'user',
    password: 'secret123',
    api_key: 'key123'
  };

  const sanitized = sanitizeArguments(args);

  expect(sanitized.password).toBe('***REDACTED***');
  expect(sanitized.api_key).toBe('***REDACTED***');
});
```

### 4. HTTP Endpoint Testing
```javascript
it('should list all available tools', async () => {
  const response = await request(app)
    .get('/tools')
    .expect(200);

  expect(response.body.success).toBe(true);
  expect(response.body.data).toHaveProperty('tools');
  expect(Array.isArray(response.body.data.categories)).toBe(true);
});
```

## Mocking Strategy

### Redis Mock
- Automatically mocked in `setup.js`
- Provides basic operations: connect, get, set, del, flushDb
- Returns appropriate values for testing

### MCP Process Mock
- Not automatically mocked (requires real MCP server for some tests)
- Can be mocked per test if needed
- Graceful degradation if unavailable

### Express App
- Imported directly in tests
- Runs on test port (3001)
- Uses test configuration

## CI/CD Integration

### GitHub Actions Example
```yaml
- name: Run Tests
  run: npm test -- --coverage

- name: Upload Coverage
  uses: codecov/codecov-action@v3
  with:
    files: ./coverage/lcov.info
```

## Troubleshooting Tests

### Test Timeout
- Default timeout is 10 seconds
- Increase with `jest.setTimeout(20000)` in test
- Check for hanging promises

### Redis Connection Error
- Redis mock is used in tests
- No need for actual Redis server
- Check `__tests__/setup.js` for mock configuration

### Port Already in Use
- Test uses port 3001
- Kill process: `lsof -ti:3001 | xargs kill -9`
- Or change PORT env var

### Coverage Too Low
- Check which lines aren't covered
- Add tests for uncovered code paths
- Run `npm test -- --coverage` to see report

## Best Practices

1. **Test Independence**: Each test should be independent
2. **Clear Names**: Use descriptive test names
3. **Arrange-Act-Assert**: Structure tests logically
4. **Mocking**: Mock external dependencies
5. **Cleanup**: Always cleanup in afterEach
6. **Async Handling**: Use async/await properly
7. **Error Cases**: Test both success and error paths
8. **Edge Cases**: Test boundary conditions

## Performance Benchmarks

Expected test execution times:
- Total suite: < 30 seconds
- Gateway tests: < 5 seconds
- Pool tests: < 5 seconds
- Cache tests: < 5 seconds
- Error tests: < 3 seconds
- Metrics tests: < 3 seconds

## Future Test Additions

- [ ] Load testing with k6/Artillery
- [ ] Performance benchmarking
- [ ] Security testing (OWASP Top 10)
- [ ] Integration tests with real MCP server
- [ ] Chaos engineering tests
- [ ] End-to-end workflow tests
