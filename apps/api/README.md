# CallistoAI API

> Intelligent CI/CD Build Orchestration with LangGraph AI Agents

## 🎯 Overview

CallistoAI API is an advanced build orchestration system that uses AI agents powered by LangGraph and OpenRouter to make intelligent decisions about CI/CD pipeline execution. The system integrates with Kafka for event streaming and communicates with the Workers service to trigger Jenkins builds.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     CallistoAI API                          │
│                                                             │
│  ┌─────────────┐     ┌──────────────┐     ┌────────────┐  │
│  │   Express   │────▶│  LangGraph   │────▶│   Kafka    │  │
│  │   Server    │     │  AI Agent    │     │  Producer  │  │
│  └─────────────┘     └──────────────┘     └────────────┘  │
│         │                    │                    │         │
│         │                    ▼                    │         │
│         │            ┌──────────────┐             │         │
│         │            │  OpenRouter  │             │         │
│         │            │   LLM API    │             │         │
│         │            └──────────────┘             │         │
│         │                                         │         │
│         ▼                                         ▼         │
│  ┌─────────────┐                         ┌────────────┐    │
│  │    Redis    │                         │   Workers  │    │
│  │   Cache     │                         │  Consumer  │    │
│  └─────────────┘                         └────────────┘    │
└─────────────────────────────────────────────────────────────┘
```

## 🚀 Features

### AI-Powered Build Orchestration
- **Intelligent Decision Making**: LangGraph agents analyze build requests and decide whether to trigger builds
- **Cache Optimization**: AI-driven decisions on using cached builds vs. triggering new ones
- **Priority Assessment**: Automatic priority assignment based on context analysis
- **Risk Analysis**: Identifies potential issues before builds are triggered

### Event-Driven Architecture
- **Kafka Integration**: Publishes build tasks to Kafka for worker consumption
- **Event Streaming**: Real-time build event monitoring and tracking
- **Asynchronous Processing**: Non-blocking build orchestration

### Intelligent Caching
- **Redis-Based**: Fast caching layer for build results and agent decisions
- **Smart Cache Strategy**: AI determines when to use cached builds
- **Decision Persistence**: Stores agent analysis for auditing

## 📁 Project Structure

```
api/
├── src/
│   ├── agents/                    # AI Agent Implementation
│   │   ├── llm/
│   │   │   └── openrouter.ts      # OpenRouter LLM client
│   │   └── orchestrator/
│   │       └── build-agent.ts     # LangGraph build orchestration agent
│   ├── config/
│   │   └── config.ts              # Configuration management
│   ├── routes/
│   │   ├── builds.routes.ts       # Build API endpoints
│   │   ├── agent.routes.ts        # Agent interaction endpoints
│   │   └── health.routes.ts       # Health check endpoints
│   ├── services/
│   │   ├── kafka.service.ts       # Kafka producer/consumer
│   │   └── redis.service.ts       # Redis client
│   ├── utils/
│   │   └── logger.ts              # Winston logger
│   ├── index.ts                   # Express server entry point
│   └── pipeline.ts                # Pipeline orchestration utilities
├── .env.example                   # Environment variables template
├── package.json
├── tsconfig.json
└── README.md
```

## 🛠️ Installation

### Prerequisites
- Node.js 18+ 
- Docker & Docker Compose
- Kafka (via docker-compose in workers/)
- Redis (via docker-compose in workers/)

### Setup

1. **Install Dependencies**
   ```powershell
   cd api
   npm install
   ```

2. **Configure Environment**
   ```powershell
   cp .env.example .env
   ```

3. **Edit `.env` file**
   ```env
   # OpenRouter API Key (get from https://openrouter.ai)
   OPENROUTER_API_KEY=your_api_key_here
   
   # Kafka Configuration
   KAFKA_BROKERS=localhost:9092
   
   # Redis Configuration
   REDIS_HOST=localhost
   REDIS_PORT=6379
   ```

4. **Start Infrastructure Services** (from workers directory)
   ```powershell
   cd ../workers
   docker-compose up -d kafka zookeeper redis
   ```

5. **Start API Server**
   ```powershell
   cd ../api
   npm run dev
   ```

## 📡 API Endpoints

### Health Checks

#### GET `/api/health`
Complete health status with service checks
```json
{
  "status": "healthy",
  "timestamp": "2025-10-27T10:00:00.000Z",
  "services": {
    "kafka": true,
    "redis": true
  },
  "uptime": 3600,
  "memory": { ... }
}
```

#### GET `/api/health/ready`
Readiness probe for Kubernetes
```json
{ "ready": true }
```

#### GET `/api/health/live`
Liveness probe for Kubernetes
```json
{ "alive": true }
```

### Build Orchestration

#### POST `/api/builds`
Trigger a new build using AI agent

**Request:**
```json
{
  "serviceName": "sample-service",
  "commitHash": "main",
  "environment": "development",
  "parameters": {
    "DOCKER_TAG": "v1.0.0",
    "SKIP_TESTS": "false"
  },
  "requestedBy": "john.doe@example.com"
}
```

**Response (Build Queued):**
```json
{
  "status": "queued",
  "taskId": "uuid-here",
  "buildTask": {
    "taskId": "uuid-here",
    "serviceName": "sample-service",
    "commitHash": "main",
    "environment": "development",
    "priority": "normal",
    "timestamp": 1698412800000
  },
  "analysis": {
    "shouldBuild": true,
    "reason": "New commit detected, no cache available",
    "priority": "normal",
    "estimatedDuration": 5
  },
  "messages": [ ... ]
}
```

**Response (Build Skipped):**
```json
{
  "status": "skipped",
  "reason": "Recent successful build found in cache",
  "cacheHit": true,
  "messages": [ ... ]
}
```

#### POST `/api/builds/batch`
Trigger multiple builds at once

**Request:**
```json
{
  "builds": [
    {
      "serviceName": "service-1",
      "commitHash": "main",
      "environment": "development"
    },
    {
      "serviceName": "service-2",
      "commitHash": "feature-branch",
      "environment": "staging"
    }
  ]
}
```

**Response:**
```json
{
  "total": 2,
  "successful": 2,
  "failed": 0,
  "results": [ ... ]
}
```

#### GET `/api/builds/status/:taskId`
Get build status by task ID

**Response:**
```json
{
  "taskId": "uuid-here",
  "status": "Check workers service for detailed status",
  "message": "Build status tracking will be implemented in the workers service"
}
```

### Agent Interaction

#### POST `/api/agent/chat`
Chat with the AI agent

**Request:**
```json
{
  "message": "Should I build service-X on main branch?",
  "systemPrompt": "You are a CI/CD expert"
}
```

**Response:**
```json
{
  "response": "AI agent response here...",
  "timestamp": "2025-10-27T10:00:00.000Z"
}
```

#### POST `/api/agent/analyze`
Get AI analysis of a build scenario

**Request:**
```json
{
  "serviceName": "sample-service",
  "commitHash": "main",
  "environment": "production",
  "context": "This is a hotfix deployment"
}
```

**Response:**
```json
{
  "serviceName": "sample-service",
  "commitHash": "main",
  "environment": "production",
  "analysis": "Detailed AI analysis...",
  "timestamp": "2025-10-27T10:00:00.000Z"
}
```

## 🤖 AI Agent Architecture

### LangGraph Build Agent

The Build Agent uses LangGraph to create a stateful workflow:

```
┌──────────────┐
│   Analyze    │  ← Entry: Analyze build request with LLM
│   Request    │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Check Cache  │  ← Check Redis for previous builds
└──────┬───────┘
       │
       ▼
   ┌───────────┐
   │ Decision? │
   └─────┬─────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
  Skip    Create Build
           Task
              │
              ▼
          Publish to
           Kafka
              │
              ▼
            END
```

### Agent Workflow Steps

1. **Analyze Request**: LLM analyzes the build request for:
   - Validity
   - Priority level
   - Potential issues
   - Estimated duration

2. **Check Cache**: 
   - Queries Redis for similar builds
   - LLM decides if cache should be used
   - Considers build age and success status

3. **Create Build Task**:
   - Generates unique task ID
   - Stores agent decision
   - Prepares Kafka message

4. **Publish Task**:
   - Sends to Kafka `build_task` topic
   - Workers service consumes and triggers Jenkins

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | API server port | 3000 |
| `NODE_ENV` | Environment mode | development |
| `OPENROUTER_API_KEY` | OpenRouter API key | *required* |
| `OPENROUTER_MODEL` | LLM model to use | minimax/minimax-m2:free |
| `KAFKA_BROKERS` | Kafka broker addresses | localhost:9092 |
| `REDIS_HOST` | Redis host | localhost |
| `REDIS_PORT` | Redis port | 6379 |
| `AGENT_MAX_ITERATIONS` | Max agent iterations | 10 |
| `AGENT_TIMEOUT` | Agent timeout (ms) | 60000 |
| `LOG_LEVEL` | Logging level | info |

### OpenRouter Models

You can use different AI models by setting `OPENROUTER_MODEL`:

- `minimax/minimax-m2:free` (Free tier)
- `openai/gpt-4-turbo`
- `anthropic/claude-3-opus`
- `google/gemini-pro`

See [OpenRouter Documentation](https://openrouter.ai/docs) for more models.

## 🧪 Testing

### Manual API Testing

```powershell
# Health check
curl http://localhost:3000/api/health

# Trigger a build
curl -X POST http://localhost:3000/api/builds `
  -H "Content-Type: application/json" `
  -d '{
    "serviceName": "sample-service",
    "commitHash": "main",
    "environment": "development"
  }'

# Chat with agent
curl -X POST http://localhost:3000/api/agent/chat `
  -H "Content-Type: application/json" `
  -d '{
    "message": "What factors should I consider before deploying to production?"
  }'
```

## 🔌 Integration with Workers

The API publishes build tasks to Kafka, which the Workers service consumes:

**API → Kafka:**
```json
{
  "taskId": "uuid",
  "serviceName": "sample-service",
  "commitHash": "main",
  "environment": "development",
  "priority": "normal",
  "source": "callisto-api-agent",
  "metadata": {
    "estimatedDuration": 5,
    "analysisReason": "New commit, no cache"
  }
}
```

**Workers → Jenkins:**
- Consumes from Kafka
- Triggers Jenkins build
- Publishes status events back to Kafka

## 📊 Monitoring

### Logs

Logs are stored in `./logs/`:
- `api.log` - All logs
- `api-error.log` - Error logs only

### Metrics

Monitor agent performance:
- Response times
- Cache hit rates
- Build trigger rates
- LLM token usage

## 🚀 Deployment

### Docker (Coming Soon)

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY dist ./dist
CMD ["node", "dist/index.js"]
```

### Kubernetes

Use health check endpoints for liveness and readiness probes:

```yaml
livenessProbe:
  httpGet:
    path: /api/health/live
    port: 3000
readinessProbe:
  httpGet:
    path: /api/health/ready
    port: 3000
```

## 🤝 Contributing

1. Follow TypeScript best practices
2. Add JSDoc comments for public APIs
3. Write unit tests for new features
4. Update documentation

## 📄 License

ISC

## 🔗 Related Services

- **Workers**: Consumes build tasks and triggers Jenkins
- **UI**: Dashboard for visualizing builds
- **Jenkins**: Executes actual build pipelines

---

**Built with ❤️ using LangGraph, OpenRouter, and TypeScript**
