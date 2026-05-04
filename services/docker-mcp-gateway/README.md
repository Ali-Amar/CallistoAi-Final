# Docker MCP Gateway

HTTP gateway for the Model Context Protocol (MCP) server, enabling REST API access to MCP tools with caching, connection pooling, and monitoring.

## Features

- **HTTP REST API**: Expose MCP tools via REST endpoints
- **Connection Pooling**: Manage concurrent connections efficiently
- **Redis Caching**: Cache tool results for improved performance
- **Prometheus Metrics**: Monitor gateway and tool performance
- **Error Handling**: Comprehensive error handling and validation
- **Retry Logic**: Automatic retry with exponential backoff
- **Health Checks**: Built-in health and readiness checks
- **CORS Support**: Configure CORS for web clients
- **API Key Auth**: Optional API key authentication
- **Graceful Shutdown**: Clean shutdown of all connections

## Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose (for containerized deployment)
- Redis (optional, for caching)

### Local Development

1. **Install dependencies**:
```bash
npm install
```

2. **Configure environment**:
```bash
cp .env.example .env
# Edit .env as needed
```

3. **Start the gateway**:
```bash
npm start
```

4. **Test health check**:
```bash
curl http://localhost:3001/health
```

### Docker Deployment

1. **Build Docker image**:
```bash
docker build -t docker-mcp-gateway:latest .
```

2. **Run with Docker Compose**:
```bash
docker-compose up -d
```

3. **Check logs**:
```bash
docker-compose logs -f mcp-gateway
```

## Configuration

Configuration is managed through environment variables in `.env`:

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Gateway listening port | 3001 |
| `NODE_ENV` | Environment (development/production) | development |
| `LOG_LEVEL` | Logging level | info |
| `MCP_SERVER_PATH` | Path to MCP server executable | node |
| `MCP_SERVER_ARGS` | Arguments for MCP server | dist/index.js |
| `CACHE_ENABLED` | Enable Redis caching | true |
| `REDIS_URL` | Redis connection URL | redis://localhost:6379 |
| `CACHE_TTL` | Cache time-to-live (seconds) | 300 |
| `POOL_MAX_CONNECTIONS` | Max pool connections | 10 |
| `POOL_MIN_CONNECTIONS` | Min pool connections | 2 |
| `METRICS_ENABLED` | Enable Prometheus metrics | true |
| `CORS_ENABLED` | Enable CORS | true |
| `API_KEY_AUTH` | Require API key authentication | false |

See `.env.example` for all available options.

## API Endpoints

### Health & Status

**GET `/health`**
- Health check endpoint
- Returns: `{ status: "ready", gateway: "running", mcp: "connected", uptime: number }`

**GET `/status`**
- Detailed gateway status including metrics
- Returns: Gateway, MCP, cache, and memory statistics

### Tools

**GET `/tools`**
- List all available MCP tools
- Returns: Array of tool categories and definitions

**GET `/tools/:toolName`**
- Get details for a specific tool
- Returns: Tool metadata and parameters

### Tool Execution

**POST `/call`**
- Execute an MCP tool
- Request body:
```json
{
  "tool": "trigger_build",
  "arguments": {
    "job": "my-job",
    "branch": "main"
  }
}
```
- Returns: Tool execution result with caching info

**POST `/raw`**
- Send raw JSON-RPC requests to MCP
- Advanced use case for direct protocol access

### Monitoring

**GET `/metrics`**
- Prometheus-format metrics
- Includes: request counts, latency, cache stats, pool metrics

## Usage Examples

### Trigger a Build

```bash
curl -X POST http://localhost:3001/call \
  -H "Content-Type: application/json" \
  -d '{
    "tool": "trigger_build",
    "arguments": {
      "job": "api-build",
      "branch": "main"
    }
  }'
```

### Query Dependencies

```bash
curl -X POST http://localhost:3001/call \
  -H "Content-Type: application/json" \
  -d '{
    "tool": "query_dependency_graph",
    "arguments": {
      "service": "api",
      "depth": 2
    }
  }'
```

### With API Key Authentication

```bash
curl -X GET http://localhost:3001/tools \
  -H "X-API-Key: your_api_key"
```

## Connection Pooling

The gateway maintains a pool of connections to the MCP server:

- **Min connections**: Always maintained and validated
- **Max connections**: Limit to prevent resource exhaustion
- **Idle timeout**: Inactive connections are closed
- **Health checks**: Regular validation of pool connections
- **Graceful degradation**: Queues requests when pool is exhausted

Monitor pool status via `/status` endpoint.

## Caching

Redis caching improves performance for read-only operations:

- **Cache keys**: Generated from tool name and arguments
- **TTL**: Configurable per operation (default: 300s)
- **Cacheable**: GET/LIST/QUERY operations automatically cached
- **Bypass**: Mutations (CREATE/UPDATE/DELETE) not cached
- **Metrics**: Hit rate and statistics available via `/metrics`

## Monitoring & Metrics

### Prometheus Metrics

Available at `/metrics` endpoint:

- `mcp_gateway_http_requests_total` - HTTP request count
- `mcp_gateway_http_request_duration_seconds` - Request latency
- `mcp_gateway_tool_calls_total` - Tool call count
- `mcp_gateway_tool_call_duration_seconds` - Tool execution time
- `mcp_gateway_cache_hits_total` - Cache hit count
- `mcp_gateway_cache_misses_total` - Cache miss count
- `mcp_gateway_pool_connections_active` - Active connections
- `mcp_gateway_mcp_ready` - MCP server readiness (1=ready)

### Grafana Dashboard

Pre-configured Grafana dashboards available when using Docker Compose:

- Access: http://localhost:3000 (default: admin/admin)
- Dashboards: Gateway performance, Tool metrics, Cache statistics

## Error Handling

The gateway returns structured error responses:

```json
{
  "error": {
    "code": "TOOL_EXECUTION_FAILED",
    "message": "Description of what went wrong",
    "timestamp": "2024-12-12T10:30:00Z"
  }
}
```

Common error codes:
- `VALIDATION_ERROR` - Invalid request format
- `SERVICE_UNAVAILABLE` - MCP server not ready
- `TOOL_EXECUTION_FAILED` - Tool execution error
- `RATE_LIMITED` - Too many requests
- `CONNECTION_EXHAUSTED` - No available connections

## Performance Tuning

### For High Throughput

1. Increase pool size: `POOL_MAX_CONNECTIONS=50`
2. Enable caching: `CACHE_ENABLED=true`
3. Tune cache TTL based on your operations
4. Monitor `/metrics` to identify bottlenecks

### For Low Latency

1. Maintain minimum connections: `POOL_MIN_CONNECTIONS=5`
2. Reduce cache TTL for fresh data
3. Use HTTP/2 (requires reverse proxy like Nginx)
4. Deploy close to MCP server (same machine or network)

### For Cost Optimization

1. Use connection pooling to reduce connections
2. Cache aggressively for read-heavy workloads
3. Set appropriate pool timeouts
4. Monitor resource usage via `/metrics`

## Development

### Running Tests

```bash
npm test
npm run test:watch
```

### Linting

```bash
npm run lint
```

### Building Docker Image

```bash
npm run docker:build
npm run docker:run
```

## Troubleshooting

### Gateway won't start

1. Check MCP server is running: `ps aux | grep mcp`
2. Verify Node.js version: `node --version` (need 18+)
3. Check logs: `npm start` (for debug output)
4. Verify ports aren't in use: `netstat -an | grep 3001`

### MCP server not connecting

1. Check MCP server path: `which node && node path/to/mcp-server`
2. Verify MCP server output: `MCP_SERVER_ARGS="--debug" npm start`
3. Increase startup timeout: `MCP_STARTUP_TIMEOUT=30000`
4. Check firewall and permissions

### Slow responses

1. Check cache hit rate: `curl http://localhost:3001/metrics | grep cache`
2. Monitor pool status: `curl http://localhost:3001/status`
3. Review request latency: Check `/metrics`
4. Consider increasing pool size or cache TTL

### Redis connection errors

1. Verify Redis is running: `redis-cli ping`
2. Check connection URL: `REDIS_URL`
3. Try disabling cache: `CACHE_ENABLED=false`
4. Check firewall rules for Redis port

## Production Deployment

### Kubernetes

See `k8s-deployment.yaml` for Kubernetes deployment example.

```bash
kubectl apply -f k8s-deployment.yaml
```

### Environment Variables

For production, set these variables:

```bash
NODE_ENV=production
LOG_LEVEL=warn
CACHE_ENABLED=true
REDIS_URL=redis://redis-cluster:6379
POOL_MAX_CONNECTIONS=50
API_KEY_AUTH=true
API_KEY=<strong-random-key>
```

### Health Checks

Configure health checks for your orchestrator:

```
GET /health - Returns 200 when ready
GET /status - Returns detailed metrics
```

### Monitoring

Set up Prometheus scraping:

```yaml
scrape_configs:
  - job_name: 'mcp-gateway'
    static_configs:
      - targets: ['localhost:3001']
    metrics_path: '/metrics'
```

## Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Submit a pull request

## License

MIT

## Support

For issues and questions:

1. Check [DOCKER_MCP_GATEWAY_SETUP.md](../DOCKER_MCP_GATEWAY_SETUP.md) for detailed setup guide
2. Review [MCP_TOOLS_COHERENCY.md](../MCP_TOOLS_COHERENCY.md) for tool integration
3. Open an issue on GitHub
