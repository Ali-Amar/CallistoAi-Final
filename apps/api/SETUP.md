# CallistoAI API - Installation & Setup Complete ✅

## 🎉 What Has Been Created

### 📁 Project Structure

```
api/
├── src/
│   ├── agents/                          # 🤖 AI Agent Implementation
│   │   ├── llm/
│   │   │   └── openrouter.ts           # OpenRouter LLM client wrapper
│   │   └── orchestrator/
│   │       └── build-agent.ts          # LangGraph-based build orchestration agent
│   │
│   ├── config/
│   │   └── config.ts                   # Zod-validated configuration
│   │
│   ├── routes/                         # 🛣️ Express API Routes
│   │   ├── builds.routes.ts            # Build orchestration endpoints
│   │   ├── agent.routes.ts             # AI agent interaction endpoints
│   │   └── health.routes.ts            # Health check endpoints
│   │
│   ├── services/                       # 🔌 External Service Integrations
│   │   ├── kafka.service.ts            # Kafka producer/consumer
│   │   └── redis.service.ts            # Redis cache client
│   │
│   ├── utils/
│   │   └── logger.ts                   # Winston logger
│   │
│   ├── index.ts                        # 🚀 Express server entry point
│   ├── pipeline.ts                     # Pipeline orchestration utilities
│   └── examples.ts                     # Usage examples
│
├── .env.example                        # Environment template
├── .gitignore                          # Git ignore rules
├── package.json                        # Dependencies & scripts
├── tsconfig.json                       # TypeScript configuration
├── README.md                           # 📚 Complete documentation
├── QUICKSTART.md                       # 🚀 5-minute setup guide
├── ARCHITECTURE.md                     # 📐 System architecture docs
└── SETUP.md                            # This file
```

## 🎯 Key Features Implemented

### 1. **LangGraph AI Agent** ✅
- **StateGraph workflow** with 5 nodes:
  - `analyze_request` - LLM analyzes build validity
  - `check_cache` - Queries Redis for similar builds
  - `create_build_task` - Generates task with UUID
  - `publish_task` - Sends to Kafka
  - `handle_error` - Error handling
  
- **Conditional edges** for intelligent routing
- **State management** with message history
- **OpenRouter integration** for LLM calls

### 2. **Business API Endpoints** ✅

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/health` | GET | Full health check with service status |
| `/api/health/ready` | GET | Kubernetes readiness probe |
| `/api/health/live` | GET | Kubernetes liveness probe |
| `/api/builds` | POST | Trigger single build with AI analysis |
| `/api/builds/batch` | POST | Trigger multiple builds concurrently |
| `/api/builds/status/:id` | GET | Get build status by task ID |
| `/api/agent/chat` | POST | Chat with AI agent |
| `/api/agent/analyze` | POST | Get AI analysis of build scenario |

### 3. **Service Integrations** ✅

**Kafka Service:**
- Producer for publishing build tasks
- Consumer for receiving build events
- Topic management (auto-creation)
- Connection pooling and retry logic

**Redis Service:**
- Build result caching
- Agent decision persistence
- Generic key-value operations
- Automatic reconnection

### 4. **Pipeline Utilities** ✅
- `executePipeline()` - Single build execution
- `executeBatchPipeline()` - Parallel batch builds
- `createPipelineConfig()` - Config builder
- `validatePipelineConfig()` - Input validation

### 5. **Comprehensive Documentation** ✅
- **README.md** - Full feature documentation with examples
- **QUICKSTART.md** - 5-minute setup guide
- **ARCHITECTURE.md** - System design and data flows
- **examples.ts** - Runnable code examples

## 🔧 Installation Steps

### Prerequisites

```powershell
# Verify Node.js installation
node --version  # Should be 18+

# Verify Docker installation
docker --version
docker-compose --version
```

### Step 1: Install Dependencies

```powershell
cd e:\CallistoAI-projects\Callisto-MVP\api
npm install
```

**Expected installation:**
```
✅ express, cors - Web server
✅ openai - OpenRouter client
✅ @langchain/core, @langchain/langgraph - Agent framework
✅ kafkajs - Kafka client
✅ ioredis - Redis client
✅ winston - Logging
✅ zod - Schema validation
✅ uuid - ID generation
✅ TypeScript & type definitions
```

### Step 2: Configure Environment

```powershell
# Copy environment template
cp .env.example .env

# Edit with your settings
notepad .env
```

**Minimum required configuration:**
```env
OPENROUTER_API_KEY=sk-or-v1-your-key-here  # Get from https://openrouter.ai
KAFKA_BROKERS=localhost:9092
REDIS_HOST=localhost
```

### Step 3: Start Infrastructure Services

From the `workers` directory:

```powershell
cd ..\workers
docker-compose up -d kafka zookeeper redis

# Verify services are running
docker-compose ps

# Expected output:
# NAME                 STATUS
# callisto-kafka       Up
# callisto-zookeeper   Up
# callisto-redis       Up
```

### Step 4: Build TypeScript

```powershell
cd ..\api
npm run build

# This creates ./dist folder with compiled JS
```

### Step 5: Start API Server

**Development mode (with hot reload):**
```powershell
npm run dev
```

**Production mode:**
```powershell
npm start
```

**Expected output:**
```
2025-10-27 10:00:00 [info]: Initializing services...
2025-10-27 10:00:01 [info]: All required Kafka topics exist
2025-10-27 10:00:02 [info]: Kafka producer connected successfully
2025-10-27 10:00:03 [info]: Kafka consumer connected and subscribed to build events
2025-10-27 10:00:03 [info]: Started consuming build events
2025-10-27 10:00:03 [info]: Redis connected successfully
2025-10-27 10:00:04 [info]: All services initialized successfully
2025-10-27 10:00:04 [info]: 🚀 CallistoAI API Server started
2025-10-27 10:00:04 [info]: 📡 Listening on port 3000
2025-10-27 10:00:04 [info]: 🌍 Environment: development
2025-10-27 10:00:04 [info]: 🤖 AI Model: minimax/minimax-m2:free
2025-10-27 10:00:04 [info]: 📊 Health check: http://localhost:3000/api/health
```

## 🧪 Verify Installation

### Test 1: Health Check

```powershell
curl http://localhost:3000/api/health
```

**Expected response:**
```json
{
  "status": "healthy",
  "timestamp": "2025-10-27T10:00:00.000Z",
  "services": {
    "kafka": true,
    "redis": true
  },
  "uptime": 123.456,
  "memory": { ... }
}
```

### Test 2: Trigger a Build

```powershell
curl -X POST http://localhost:3000/api/builds `
  -H "Content-Type: application/json" `
  -d '{
    "serviceName": "sample-service",
    "commitHash": "main",
    "environment": "development"
  }'
```

**Expected response (successful):**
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
    "source": "callisto-api-agent",
    "timestamp": 1698412800000
  },
  "analysis": {
    "shouldBuild": true,
    "reason": "No recent build found, triggering new build",
    "priority": "normal",
    "estimatedDuration": 5
  },
  "messages": [ ... ]
}
```

### Test 3: Chat with Agent

```powershell
curl -X POST http://localhost:3000/api/agent/chat `
  -H "Content-Type: application/json" `
  -d '{
    "message": "What should I consider before deploying to production?"
  }'
```

**Expected response:**
```json
{
  "response": "Before deploying to production, consider: 1. Run comprehensive tests...",
  "timestamp": "2025-10-27T10:00:00.000Z"
}
```

## 🔗 Integration with Workers

### How It Works

```
1. API receives build request
   ↓
2. LangGraph agent analyzes with AI
   ↓
3. Agent decides: build or skip
   ↓
4. (If building) Publish to Kafka topic: build_task
   ↓
5. Workers service consumes from Kafka
   ↓
6. Workers trigger Jenkins build
   ↓
7. Jenkins executes pipeline
   ↓
8. Workers publish to Kafka topic: build_events
   ↓
9. API consumes build events
   ↓
10. Events stored in Redis for tracking
```

### Verify Kafka Integration

**Check topics:**
```powershell
cd ..\workers
docker exec -it callisto-kafka kafka-topics --list --bootstrap-server localhost:9092
```

**Expected output:**
```
build_task
build_events
```

**Consume messages (monitoring):**
```powershell
docker exec -it callisto-kafka kafka-console-consumer `
  --bootstrap-server localhost:9092 `
  --topic build_task `
  --from-beginning
```

## 🎓 Usage Examples

### Example 1: Programmatic API

```typescript
import { executePipeline, createPipelineConfig } from './src/pipeline.js';

const config = createPipelineConfig(
  'sample-service',
  'main',
  'development'
);

const result = await executePipeline(config);
console.log(result);
```

### Example 2: HTTP API with Fetch

```typescript
const response = await fetch('http://localhost:3000/api/builds', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    serviceName: 'my-service',
    commitHash: 'feature-branch',
    environment: 'staging'
  })
});

const data = await response.json();
console.log(data.taskId);
```

### Example 3: Batch Builds

```powershell
curl -X POST http://localhost:3000/api/builds/batch `
  -H "Content-Type: application/json" `
  -d '{
    "builds": [
      { "serviceName": "service-1", "commitHash": "main", "environment": "development" },
      { "serviceName": "service-2", "commitHash": "main", "environment": "staging" }
    ]
  }'
```

## 🐛 Troubleshooting

### Issue: Dependencies not installing

**Solution:**
```powershell
# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
rm -r node_modules
npm install
```

### Issue: Kafka connection refused

**Solution:**
```powershell
# Ensure Kafka is running
cd ..\workers
docker-compose ps kafka

# Restart Kafka
docker-compose restart kafka

# Wait 30 seconds for startup
```

### Issue: Redis connection timeout

**Solution:**
```powershell
# Check Redis status
docker-compose ps redis

# Restart Redis
docker-compose restart redis
```

### Issue: OpenRouter API errors

**Solution:**
- Verify API key is correct in `.env`
- Check OpenRouter account has credits: https://openrouter.ai/credits
- Try a different model in `OPENROUTER_MODEL`

### Issue: TypeScript compilation errors

**Solution:**
```powershell
# Install dependencies (they provide types)
npm install

# Check tsconfig.json has "types": ["node"]
```

## 📊 Monitoring

### View Logs

**API logs:**
```powershell
# Real-time logs (development mode)
npm run dev

# View log files
cat logs/api.log
cat logs/api-error.log
```

**Service logs:**
```powershell
# Kafka logs
docker-compose logs -f kafka

# Redis logs
docker-compose logs -f redis
```

### Monitor Kafka

```powershell
# List consumer groups
docker exec -it callisto-kafka kafka-consumer-groups --list --bootstrap-server localhost:9092

# Check consumer lag
docker exec -it callisto-kafka kafka-consumer-groups `
  --describe `
  --group callisto-api-consumer `
  --bootstrap-server localhost:9092
```

### Monitor Redis

```powershell
# Connect to Redis CLI
docker exec -it callisto-redis redis-cli

# Check cached builds
KEYS build:*

# Check agent decisions
KEYS agent:decision:*

# Check events
KEYS event:*
```

## 🚀 Next Steps

### 1. Start Workers Service

```powershell
cd ..\workers
npm run dev
```

This enables end-to-end flow: API → Kafka → Workers → Jenkins

### 2. Test Full Pipeline

With both API and Workers running:

```powershell
# Trigger build
curl -X POST http://localhost:3000/api/builds `
  -H "Content-Type: application/json" `
  -d '{
    "serviceName": "sample-service",
    "commitHash": "main",
    "environment": "development"
  }'

# Check Jenkins UI
# http://localhost:8080
# You should see a new build triggered!
```

### 3. Explore Documentation

- Read [README.md](./README.md) for full API reference
- Check [ARCHITECTURE.md](./ARCHITECTURE.md) for system design
- Review [examples.ts](./src/examples.ts) for code samples

### 4. Customize Configuration

Edit `.env` to:
- Change LLM model
- Adjust agent timeout
- Configure different Kafka/Redis hosts
- Set log levels

## ✅ Setup Checklist

- [ ] Dependencies installed (`npm install`)
- [ ] Environment configured (`.env` with API key)
- [ ] Docker services running (Kafka, Redis)
- [ ] API server started (`npm run dev`)
- [ ] Health check passes (200 OK)
- [ ] Test build triggered successfully
- [ ] Workers service connected
- [ ] End-to-end pipeline tested

## 🎉 Success!

You now have a fully functional AI-powered CI/CD orchestration API!

**What you've built:**
- ✅ LangGraph-based intelligent build agent
- ✅ RESTful API with Express
- ✅ Kafka event streaming integration
- ✅ Redis caching layer
- ✅ OpenRouter AI integration
- ✅ Complete documentation

**Key capabilities:**
- 🤖 AI decides whether to build or skip
- 📊 Intelligent cache usage
- ⚡ Event-driven architecture
- 🔄 Async build orchestration
- 📈 Real-time build tracking

---

**Need Help?**
- Check [QUICKSTART.md](./QUICKSTART.md) for quick reference
- Read [ARCHITECTURE.md](./ARCHITECTURE.md) for deep dive
- Review [README.md](./README.md) for API docs

**Happy Building! 🚀**
