# CallistoAI Jenkins Build Worker

A TypeScript/Node.js worker service that intelligently orchestrates Jenkins builds based on Kafka events, with advanced caching and audit logging capabilities.

## Features

- **Kafka Integration**: Subscribes to build task events and publishes build status events
- **Jenkins API**: Full Jenkins REST API integration with CSRF protection and error handling
- **Intelligent Caching**: Redis-based build artifact caching with skip logic
- **Audit Logging**: Comprehensive audit trail for compliance and debugging
- **Health Monitoring**: Built-in health checks and metrics collection
- **Graceful Shutdown**: Proper cleanup and task completion on shutdown

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Kafka Topic   │    │  Build Worker   │    │   Jenkins API   │
│   build_task    │───▶│                 │───▶│                 │
└─────────────────┘    │                 │    └─────────────────┘
                       │                 │    
┌─────────────────┐    │                 │    ┌─────────────────┐
│   Kafka Topic   │◀───│                 │    │   Redis Cache   │
│  build_events   │    │                 │◀──▶│                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example environment file and configure it:

```bash
cp .env.example .env
```

Update `.env` with your actual values:

```env
# Jenkins Configuration (Docker-based)
JENKINS_URL=http://localhost:8080
JENKINS_USERNAME=admin
JENKINS_API_TOKEN=your-api-token-here

# Kafka Configuration
KAFKA_BROKERS=localhost:9092

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
```

### 3. Start Required Services

Using Docker Compose (recommended):

```bash
# Start Jenkins, Kafka, and Redis
docker-compose up -d jenkins kafka redis zookeeper

# Wait for Jenkins to initialize (~30 seconds)
# Then install required Pipeline plugins
docker exec -it callisto-jenkins jenkins-plugin-cli --plugins workflow-job workflow-cps pipeline-stage-view

# Restart Jenkins to load plugins
docker restart callisto-jenkins
```

**Note:** The docker-compose.yml is configured with:
- CSRF protection disabled (development/testing only)
- Auto-skip setup wizard
- Required for automated job creation via API

Or start services individually:

**Jenkins:**
```bash
docker run -d -p 8080:8080 -p 50000:50000 \
  --name jenkins \
  -v jenkins_home:/var/jenkins_home \
  jenkins/jenkins:lts
```

**Kafka:**
```bash
docker run -d -p 9092:9092 \
  --name kafka \
  -e KAFKA_ZOOKEEPER_CONNECT=zookeeper:2181 \
  -e KAFKA_ADVERTISED_LISTENERS=PLAINTEXT://localhost:9092 \
  confluentinc/cp-kafka:latest
```

**Redis:**
```bash
docker run -d -p 6379:6379 --name redis redis:alpine
```

### 4. Build and Run

```bash
# Development mode with hot reload
npm run dev

# Production build and start
npm run build
npm start
```

## Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `JENKINS_URL` | ✅ | - | Jenkins server URL |
| `JENKINS_USERNAME` | ✅ | - | Jenkins username |
| `JENKINS_API_TOKEN` | ✅ | - | Jenkins API token |
| `KAFKA_BROKERS` | ✅ | `localhost:9092` | Comma-separated Kafka brokers |
| `REDIS_HOST` | ✅ | `localhost` | Redis host |
| `REDIS_PORT` | ❌ | `6379` | Redis port |
| `LOG_LEVEL` | ❌ | `info` | Logging level |

See `.env.example` for complete configuration options.

### Jenkins Setup

**Required Pipeline Plugins:**
The worker requires Jenkins Pipeline plugins for automated job creation:
- `workflow-job` - Pipeline job type support
- `workflow-cps` - Pipeline Groovy CPS execution
- `pipeline-stage-view` - Pipeline visualization (optional)

**Installation (Docker):**
```bash
docker exec -it callisto-jenkins jenkins-plugin-cli --plugins workflow-job workflow-cps pipeline-stage-view
docker restart callisto-jenkins
```

**CSRF Configuration:**
- For development/testing: CSRF is disabled in docker-compose.yml
- For production: Remove CSRF disable flag and ensure proper crumb handling

**API Token Setup:**
1. Create Jenkins API token:
   - Jenkins → User Settings → Configure → API Token → Add new Token

2. Add token to `.env` file:
   ```
   JENKINS_API_TOKEN=your_jenkins_api_token_here
   ```

**Job Configuration:**
The worker can automatically create Jenkins pipeline jobs via REST API. Jobs will include parameters:
   - `SERVICE`: Service name being built
   - `COMMIT_HASH`: Git commit hash or branch
   - `ENVIRONMENT`: Target environment (development/staging/production)
   - `DOCKER_TAG`: Docker image tag
   - `SKIP_TESTS`: Boolean to skip tests
   - `BUILD_AGENT`: CallistoAI build agent identifier

## Usage

### Sending Build Tasks

Send a message to the Kafka `build_task` topic:

```json
{
  "taskId": "task_123",
  "serviceName": "auth-service",
  "commitHash": "abc123def456",
  "environment": "staging",
  "jobName": "auth-service-ci",
  "parameters": {
    "BRANCH": "main",
    "DEPLOY_ENV": "staging"
  },
  "priority": "normal",
  "timestamp": 1698765432000,
  "source": "callisto-api"
}
```

### Build Events

The worker publishes these events to `build_events` topic:

- `build_started`: Build has been triggered
- `build_completed`: Build finished successfully
- `build_failed`: Build finished with failure
- `build_skipped`: Build was skipped due to cache
- `build_cancelled`: Build was cancelled

### Health Check

If enabled, health endpoint is available:

```bash
curl http://localhost:3001/health
```

Response:
```json
{
  "status": "healthy",
  "components": {
    "jenkins": true,
    "kafka": true,
    "redis": true
  },
  "metrics": {
    "activeBuildTasks": 2,
    "processedTasksLast24h": 45,
    "failedTasksLast24h": 3,
    "avgProcessingTime": 125000
  },
  "lastHealthCheck": 1698765432000
}
```

## Agent Decision Logic

The worker implements intelligent build skip logic:

1. **Cache Check**: Query Redis for existing successful builds with same commit+parameters
2. **Priority Override**: High priority tasks bypass cache
3. **Environment Priority**: Production environment gets higher priority
4. **Confidence Threshold**: Only skip if cache confidence > 80%

## Audit Trail

All operations are logged for compliance:

- Agent decisions with reasoning and confidence scores
- Build triggers with parameters and timing
- Build completions with results and duration
- Cache operations (hits/misses)
- Errors with full context

Audit logs are written to:
- Application logs (Winston)
- Structured audit file (`logs/audit.log`)
- Optional database storage (configurable)

## Monitoring

### Metrics

- Active build tasks count
- Processed tasks in last 24h
- Failed tasks in last 24h
- Average processing time
- Cache hit/miss ratios

### Logs

Logs are written to:
- Console (development)
- File (`logs/combined.log`, `logs/error.log`)
- Structured audit file (`logs/audit.log`)

### Health Checks

- Jenkins API connectivity
- Kafka broker connectivity
- Redis connectivity
- Component-level health status

## Development

### Running Tests

The project includes comprehensive integration tests for Jenkins API:

```bash
# Run all integration tests
npm test

# Run with test:jenkins alias
npm run test:jenkins
```

**Test Coverage:**
- ✅ Jenkins connectivity and authentication
- ✅ CSRF crumb handling
- ✅ Automated job creation via XML API
- ✅ Parameterized build triggering
- ✅ Build status retrieval
- ✅ Kafka producer integration
- ✅ End-to-end workflow validation

**Current Status:** All tests passing at 100% success rate

See `src/test/README.md` and `TEST_REORGANIZATION.md` for detailed test documentation.

### Project Structure

```
src/
├── index.ts              # Main entry point
├── test/                 # Integration tests
│   ├── jenkins-integration.test.ts  # Jenkins API test suite
│   └── README.md                    # Test documentation
├── worker/
│   └── BuildWorker.ts    # Main worker orchestrator
├── jenkins/
│   └── JenkinsClient.ts  # Jenkins API client
├── kafka/
│   └── KafkaPublisher.ts # Kafka event publisher
├── cache/
│   └── CacheClient.ts    # Redis cache client
├── audit/
│   └── AuditLogger.ts    # Audit logging system
├── config/
│   └── config.ts         # Configuration management
└── utils/
    └── logger.ts         # Logging utility
```

### Running in Development

```bash
# Install dependencies
npm install

# Start with hot reload
npm run dev:watch

# Build TypeScript
npm run build

# Clean build artifacts
npm run clean
```

### Docker Support

Build Docker image:

```bash
docker build -t callisto-workers .
```

Run with Docker:

```bash
docker run -d --name callisto-workers \
  --env-file .env \
  -p 3001:3001 \
  callisto-workers
```

## Integration with CallistoAI

This worker is designed to integrate with the broader CallistoAI ecosystem:

- **API Server**: Receives build requests from the main API
- **UI Dashboard**: Displays build status and metrics
- **Agent System**: Provides intelligent decision-making
- **Graph Database**: Stores build relationships and dependencies

## Troubleshooting

### Common Issues

1. **Jenkins Connection Failed**
   - Verify JENKINS_URL is accessible
   - Check username/API token are correct
   - Ensure Jenkins allows API access
   - **Verify Pipeline plugins are installed** (see Jenkins Setup section)

2. **Job Creation Fails with HTTP 500**
   - **Solution:** Install Pipeline plugins:
     ```bash
     docker exec -it callisto-jenkins jenkins-plugin-cli --plugins workflow-job workflow-cps
     docker restart callisto-jenkins
     ```
   - Verify plugins loaded: Check Jenkins → Manage Plugins → Installed

3. **Kafka Connection Failed**
   - Verify Kafka brokers are running
   - Check KAFKA_BROKERS configuration
   - Ensure topics exist

3. **Redis Connection Failed**
   - Verify Redis is running
   - Check REDIS_HOST and REDIS_PORT
   - Test Redis connectivity

4. **Build Timeouts**
   - Increase WORKER_BUILD_TIMEOUT
   - Check Jenkins job performance
   - Monitor system resources

### Logs

Check logs for detailed error information:

```bash
# Application logs
tail -f logs/combined.log

# Error logs only
tail -f logs/error.log

# Audit trail
tail -f logs/audit.log
```

## Contributing

1. Follow TypeScript best practices
2. Add tests for new functionality
3. Update documentation
4. Ensure proper error handling
5. Include audit logging for new operations

## License

MIT License - see LICENSE file for details.