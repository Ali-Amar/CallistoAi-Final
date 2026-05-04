# CallistoAI MCP Server

Model Context Protocol server for CallistoAI - exposing CI/CD tools to LLMs.

## Overview

The CallistoAI MCP Server transforms the CallistoAI platform from a traditional API-based system into an LLM-native tool ecosystem. Instead of manually orchestrating builds through API endpoints, LLMs can now directly call 32 specialized tools across Jenkins, Neo4j, Kafka, and Redis.

## Features

- **32 Tools Across 4 Categories:**
  - 12 Jenkins tools for CI/CD operations
  - 10 Neo4j GraphRAG tools for knowledge graph queries
  - 6 Kafka tools for task orchestration
  - 4 Redis tools for caching

- **Docker Native:** Runs in Docker alongside other CallistoAI services

- **Intelligent Orchestration:** LLMs can autonomously:
  - Retrieve build instructions from GraphRAG
  - Analyze dependencies before building
  - Cache results to avoid redundant work
  - Diagnose failures using historical patterns
  - Learn from every build outcome

## Quick Start

### Build and Run

```bash
# Build the MCP server
cd mcp-server
npm install
npm run build

# Start via Docker Compose (from workers directory)
cd ../workers
docker-compose up -d mcp-server

# Verify it's running
docker logs callisto-mcp-server
```

### Test with MCP Inspector

```bash
# Install MCP Inspector
npm install -g @modelcontextprotocol/inspector

# Test the server
npx @modelcontextprotocol/inspector docker exec -it callisto-mcp-server node dist/index.js
```

## Architecture

```
┌──────────────────┐
│   LLM Client     │
│ (Claude, GPT, etc)│
└────────┬─────────┘
         │ MCP Protocol (stdio)
         ↓
┌──────────────────┐
│  MCP Server      │
│  - Tools (32)    │
│  - Handlers (4)  │
│  - Clients (4)   │
└────────┬─────────┘
         │
   ┌─────┴─────┬──────────┬─────────┐
   ↓           ↓          ↓         ↓
┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
│Jenkins │ │ Neo4j  │ │ Kafka  │ │ Redis  │
│ Client │ │ Client │ │ Client │ │ Client │
└────────┘ └────────┘ └────────┘ └────────┘
```

## Project Structure

```
mcp-server/
├── src/
│   ├── index.ts              # Entry point
│   ├── server.ts             # MCP server core
│   ├── tools/                # Tool definitions
│   │   ├── jenkins.tools.ts  # 12 Jenkins tools
│   │   ├── neo4j.tools.ts    # 10 GraphRAG tools
│   │   ├── kafka.tools.ts    # 6 Kafka tools
│   │   ├── redis.tools.ts    # 4 Redis tools
│   │   └── index.ts          # Tool exports
│   ├── handlers/             # Tool execution logic
│   │   ├── jenkins.handler.ts
│   │   ├── graph.handler.ts
│   │   ├── kafka.handler.ts
│   │   ├── redis.handler.ts
│   │   └── index.ts
│   ├── clients/              # Infrastructure clients
│   │   ├── jenkins-client.ts
│   │   ├── neo4j-client.ts
│   │   ├── kafka-client.ts
│   │   ├── redis-client.ts
│   │   └── index.ts
│   ├── prompts/              # LLM system prompts
│   │   ├── system-prompt.ts  # Capabilities overview
│   │   └── graph-schema.ts   # Neo4j schema docs
│   └── utils/
│       └── logger.ts         # Winston logger
├── package.json
├── tsconfig.json
├── Dockerfile
├── .env.example
└── README.md
```

## Configuration

### Environment Variables

Copy `.env.example` to `.env` and configure:

```env
# Server
MCP_SERVER_PORT=3002
NODE_ENV=development

# Jenkins
JENKINS_URL=http://jenkins:8080
JENKINS_USERNAME=admin
JENKINS_API_TOKEN=your-token-here

# Neo4j
NEO4J_URI=bolt://neo4j:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=callistoai123

# Kafka
KAFKA_BROKERS=kafka:9092

# Redis
REDIS_HOST=redis
REDIS_PORT=6379
```

## Available Tools

### Jenkins Tools (12)

1. **trigger_build** - Start a Jenkins build job
2. **get_build_status** - Check build progress
3. **get_build_logs** - Retrieve console output
4. **cancel_build** - Stop a running build
5. **list_jobs** - List all Jenkins jobs
6. **get_job_config** - View job configuration
7. **get_build_artifacts** - List build artifacts
8. **get_build_parameters** - View build parameters
9. **get_queue_info** - Check Jenkins queue
10. **replay_build** - Re-run a previous build
11. **get_build_test_results** - Get test results
12. **get_build_history** - View historical builds

### Neo4j GraphRAG Tools (10)

1. **get_build_instructions** - Retrieve build steps from knowledge graph
2. **query_dependency_graph** - Analyze service dependencies
3. **find_circular_dependencies** - Detect dependency cycles
4. **analyze_failure_patterns** - Identify recurring failures
5. **get_service_metadata** - Get service information
6. **find_similar_failures** - Find similar error patterns
7. **get_build_timeline** - View build history timeline
8. **get_dependency_impact** - Analyze dependency changes
9. **store_build_result** - Save build results for learning
10. **search_knowledge_graph** - Full-text search graph data

### Kafka Tools (6)

1. **publish_build_task** - Queue a build task
2. **publish_test_task** - Queue a test task
3. **get_worker_status** - Check worker status
4. **get_task_queue_depth** - See pending tasks
5. **get_recent_build_events** - View build events
6. **get_task_status** - Check task status

### Redis Tools (4)

1. **check_build_cache** - Check cached builds
2. **get_build_status_from_cache** - Get cached status
3. **invalidate_cache** - Clear cache
4. **get_cache_statistics** - View cache stats

## Development

### Install Dependencies

```bash
npm install
```

### Development Mode

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Lint

```bash
npm run lint
```

## Docker Deployment

### Build Image

```bash
docker build -t callisto-mcp-server .
```

### Run Container

```bash
docker run -d \
  --name callisto-mcp-server \
  --network callisto-network \
  -e JENKINS_URL=http://jenkins:8080 \
  -e NEO4J_URI=bolt://neo4j:7687 \
  -e KAFKA_BROKERS=kafka:9092 \
  -e REDIS_HOST=redis \
  -p 3002:3002 \
  callisto-mcp-server
```

### Using Docker Compose

```bash
cd workers
docker-compose up -d mcp-server
```

## Usage Examples

### Basic Tool Call

```typescript
// LLM calls trigger_build tool
{
  "tool": "trigger_build",
  "arguments": {
    "service": "api",
    "branch": "main",
    "environment": "development"
  }
}

// Response
{
  "buildUrl": "http://jenkins:8080/job/api-development/42",
  "queueId": 123,
  "message": "Build triggered for api (main) in development environment"
}
```

### GraphRAG Query

```typescript
// LLM calls get_build_instructions tool
{
  "tool": "get_build_instructions",
  "arguments": {
    "service": "api",
    "task": "build"
  }
}

// Response
{
  "found": true,
  "service": "api",
  "task": "build",
  "steps": [
    "npm ci",
    "npm run lint",
    "npm run test",
    "npm run build"
  ],
  "prerequisites": ["Node.js 18+"],
  "environment": {
    "NODE_ENV": "production"
  }
}
```

## Monitoring

### View Logs

```bash
# Real-time logs
docker logs -f callisto-mcp-server

# Last 100 lines
docker logs --tail 100 callisto-mcp-server
```

### Health Check

```bash
docker ps | grep callisto-mcp-server
# Should show "Up" and "healthy" status
```

## Troubleshooting

### Connection Issues

```bash
# Test infrastructure connectivity
docker exec -it callisto-mcp-server ping neo4j
docker exec -it callisto-mcp-server ping jenkins
docker exec -it callisto-mcp-server ping kafka
docker exec -it callisto-mcp-server ping redis
```

### Tool Execution Failures

Check logs for detailed error messages:

```bash
docker logs callisto-mcp-server | grep ERROR
```

### Rebuild Container

```bash
cd workers
docker-compose down mcp-server
docker-compose build --no-cache mcp-server
docker-compose up -d mcp-server
```

## Contributing

1. Add new tools in `src/tools/`
2. Implement handlers in `src/handlers/`
3. Update system prompt in `src/prompts/system-prompt.ts`
4. Test with MCP Inspector
5. Update documentation

## License

ISC

## Support

For questions or issues:
- See main documentation: `../INSTRUCTIONS.md`
- Check integration guide: `../MCP_INTEGRATION_GUIDE.md`
- Review CallistoAI architecture: `../CALLISTO_REF.md`
