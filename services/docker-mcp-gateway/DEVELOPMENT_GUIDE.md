# Docker MCP Gateway - Quick Development Guide

## Project Structure

```
docker-mcp-gateway/
├── index.js                      # Main gateway server
├── config.js                     # Configuration management
├── pool.js                       # Connection pooling
├── cache.js                      # Redis caching
├── metrics.js                    # Prometheus metrics
├── errors.js                     # Error handling
├── package.json                  # Dependencies
├── Dockerfile                    # Container build
├── docker-compose.yml            # Multi-service orchestration
├── .env.example                  # Configuration template
├── jest.config.json              # Test configuration
├── run-tests.js                  # Test runner
├── README.md                     # User documentation
├── TEST_SUITE_GUIDE.md           # Testing documentation
├── TESTING_IMPLEMENTATION.md     # Test implementation details
└── __tests__/                    # Test files
    ├── gateway.test.js           # HTTP endpoint tests
    ├── pool.test.js              # Connection pool tests
    ├── cache.test.js             # Cache tests
    ├── errors.test.js            # Error handling tests
    ├── metrics.test.js           # Metrics tests
    └── setup.js                  # Jest setup
```

## Getting Started

### Prerequisites
- Node.js 18+
- Docker & Docker Compose (optional)
- Redis (optional, for caching)

### Installation
```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env with your settings
nano .env
```

### Development

```bash
# Start server with hot reload
npm run dev

# Start with Docker Compose
npm run docker:compose

# View logs
docker-compose logs -f mcp-gateway
```

### Testing

```bash
# Run all tests
npm test

# Run with coverage report
npm test:coverage

# Watch mode (re-run on changes)
npm test:watch

# Run specific test file
npm test -- __tests__/gateway.test.js

# CI/CD mode
npm test:ci
```

### Building

```bash
# Build Docker image
npm run docker:build

# Run Docker container
npm run docker:run

# Stop all services
npm run docker:compose:down
```

## Key Features

### 1. Connection Pooling
- Manages concurrent MCP tool execution
- Min 2, max 10 connections (configurable)
- Health checks every 10 seconds
- Automatic connection recycling

**Usage**:
```javascript
const connection = await pool.acquire();
try {
  const result = await connection.execute('tool_name', args);
} finally {
  pool.release(connection);
}
```

### 2. Redis Caching
- Intelligent cache key generation
- Automatic TTL management
- Cache hit/miss tracking
- Graceful fallback if Redis unavailable

**Configuration**:
```env
REDIS_URL=redis://localhost:6379
CACHE_ENABLED=true
CACHE_DEFAULT_TTL=300
```

### 3. Prometheus Metrics
- 11 built-in metrics
- HTTP request tracking
- Tool call monitoring
- Pool and cache statistics
- Grafana dashboard integration

**Access**:
```bash
curl http://localhost:3001/metrics
```

### 4. Error Handling
- Input validation
- Sensitive data redaction
- Consistent error responses
- Production-safe error messages

**Validation**:
```javascript
// Tool name validation
validateToolName('my_tool')  // ✓ OK
validateToolName('tool@!')   // ✗ Error

// Arguments validation
validateToolArguments({id: '123'})  // ✓ OK
validateToolArguments('invalid')    // ✗ Error
```

## API Endpoints

### Health & Status
```bash
# Health check
curl http://localhost:3001/health

# Detailed status
curl http://localhost:3001/status
```

### Tools
```bash
# List all tools
curl http://localhost:3001/tools

# Get tool details
curl http://localhost:3001/tools/trigger_build
```

### Execution
```bash
# Execute tool
curl -X POST http://localhost:3001/call \
  -H "Content-Type: application/json" \
  -d '{"tool":"trigger_build","arguments":{"job":"test"}}'
```

### Monitoring
```bash
# Get Prometheus metrics
curl http://localhost:3001/metrics

# Access Grafana dashboard
open http://localhost:3000  # admin/admin
```

## Configuration

### Environment Variables

```env
# Server
NODE_ENV=development
PORT=3001
HOST=0.0.0.0
LOG_LEVEL=info

# MCP Server
MCP_SERVER=node
MCP_ARGS=--version
MCP_STARTUP_TIMEOUT=10000
MCP_CALL_TIMEOUT=30000
MCP_RETRIES=3

# Connection Pool
POOL_MIN_CONNECTIONS=2
POOL_MAX_CONNECTIONS=10
POOL_IDLE_TIMEOUT=30000
POOL_HEALTH_CHECK_INTERVAL=10000

# Cache
CACHE_ENABLED=true
REDIS_URL=redis://localhost:6379
CACHE_DEFAULT_TTL=300

# Metrics
METRICS_ENABLED=true
METRICS_PORT=9090
METRICS_DETAILED=true

# Security
CORS_ENABLED=true
CORS_ORIGIN=*
API_KEY_REQUIRED=false
API_KEY=your-api-key-here
```

## Common Tasks

### View Logs
```bash
# Docker Compose
docker-compose logs -f mcp-gateway

# File system
tail -f logs/gateway.log
```

### Clear Cache
```bash
curl -X POST http://localhost:3001/cache/clear
```

### Get Pool Statistics
```bash
curl http://localhost:3001/status | jq '.data.pool'
```

### Troubleshooting

**Gateway won't start**
- Check port 3001 is available
- Verify Node.js version (18+)
- Check .env file configuration
- View logs: `npm run dev`

**Cache not working**
- Verify Redis is running: `redis-cli ping`
- Check REDIS_URL in .env
- Check CACHE_ENABLED=true

**Tests failing**
- Install dependencies: `npm install`
- Check Node.js version: `node --version`
- Run with verbose: `npm test -- --verbose`
- Check setup.js for mocks

**Metrics not updating**
- Verify METRICS_ENABLED=true
- Check /metrics endpoint
- Verify Prometheus scrape config
- Check port 9090 for Prometheus

### Performance Tuning

**For High Throughput**
```env
POOL_MAX_CONNECTIONS=20
CACHE_DEFAULT_TTL=600
METRICS_DETAILED=false
```

**For Low Latency**
```env
POOL_MIN_CONNECTIONS=5
CACHE_DEFAULT_TTL=300
METRICS_DETAILED=true
```

**For Low Memory**
```env
POOL_MAX_CONNECTIONS=5
CACHE_ENABLED=false
LOG_LEVEL=error
```

## Development Workflow

### 1. Create Feature Branch
```bash
git checkout -b feature/new-feature
```

### 2. Make Changes
```bash
# Edit files
npm run dev

# Run tests
npm test:watch
```

### 3. Test & Lint
```bash
# Run all tests
npm test

# Check coverage
npm test:coverage

# Lint code
npm run lint
```

### 4. Commit & Push
```bash
git add .
git commit -m "feat: new feature"
git push origin feature/new-feature
```

### 5. Create Pull Request
- Link to issue/story
- Describe changes
- Reference test coverage

## Debugging

### Enable Debug Logging
```env
LOG_LEVEL=debug
```

### Inspect Requests
```bash
curl -v http://localhost:3001/health
```

### Monitor Metrics in Real-time
```bash
# Watch metrics
watch -n 1 'curl -s http://localhost:3001/metrics | grep mcp_gateway'
```

### Use Node Debugger
```bash
node --inspect index.js
# Open chrome://inspect
```

## Docker Commands

```bash
# Build image
docker build -t mcp-gateway:latest .

# Run container
docker run -p 3001:3001 mcp-gateway:latest

# Run with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Clean up
docker-compose down -v  # Remove volumes too
```

## Production Deployment

### Environment
```env
NODE_ENV=production
LOG_LEVEL=warn
CORS_ORIGIN=https://yourdomain.com
API_KEY_REQUIRED=true
API_KEY=your-secure-key
```

### Security
- Set API_KEY_REQUIRED=true
- Restrict CORS_ORIGIN
- Use HTTPS in reverse proxy
- Enable request logging

### Monitoring
- Use Prometheus scraping
- Set up Grafana alerts
- Monitor metrics endpoint
- Enable detailed error logging

### Scaling
- Increase POOL_MAX_CONNECTIONS
- Use load balancer for multiple instances
- Configure Redis cluster for caching
- Use Kubernetes for orchestration

## Resources

- **README.md**: User documentation
- **TEST_SUITE_GUIDE.md**: Testing guide
- **TESTING_IMPLEMENTATION.md**: Test details
- **docker-compose.yml**: Service configuration
- **Dockerfile**: Container build

## Support

For issues or questions:
1. Check TEST_SUITE_GUIDE.md for troubleshooting
2. Review logs: `npm run dev`
3. Run tests: `npm test`
4. Check configuration in .env

## Next Steps

After Phase 1 Testing Complete:
1. ✅ Run test suite: `npm test`
2. ✅ Generate coverage: `npm test:coverage`
3. ⏳ Deploy Docker: `npm run docker:compose`
4. ⏳ Monitor metrics in Grafana
5. ⏳ Move to Phase 2: UI Graphs Enhancement

---

**Phase 1 Status**: Testing Infrastructure Complete ✅
**Ready to**: Run tests and validate gateway
