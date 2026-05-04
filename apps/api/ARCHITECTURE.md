# CallistoAI API - Architecture Documentation

## 📐 System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CallistoAI Ecosystem                         │
│                                                                      │
│  ┌──────────┐      ┌──────────────┐      ┌─────────────────────┐  │
│  │    UI    │─────▶│   API + AI   │─────▶│      Workers        │  │
│  │ Dashboard│      │    Agents    │      │  (Jenkins Trigger)  │  │
│  └──────────┘      └──────────────┘      └─────────────────────┘  │
│                           │                         │               │
│                           │                         │               │
│                           ▼                         ▼               │
│                    ┌────────────┐           ┌────────────┐         │
│                    │   Kafka    │           │  Jenkins   │         │
│                    │  (Events)  │           │  Pipeline  │         │
│                    └────────────┘           └────────────┘         │
│                           │                                         │
│                           ▼                                         │
│                    ┌────────────┐                                  │
│                    │   Redis    │                                  │
│                    │  (Cache)   │                                  │
│                    └────────────┘                                  │
└─────────────────────────────────────────────────────────────────────┘
```

## 🧠 AI Agent Architecture (LangGraph)

### Agent Workflow State Machine

```mermaid
graph TD
    A[Start: Build Request] --> B[Analyze Request]
    B --> C{Valid Request?}
    C -->|No| X[Error Handler]
    C -->|Yes| D[Check Cache]
    D --> E[LLM Cache Decision]
    E --> F{Use Cache?}
    F -->|Yes| G[Return Cached Result]
    F -->|No| H[Create Build Task]
    H --> I[Store Decision in Redis]
    I --> J[Publish to Kafka]
    J --> K[End: Success]
    X --> L[End: Error]
    G --> L
```

### LangGraph Agent Components

#### 1. **State Definition**
```typescript
interface BuildAgentState {
  messages: BaseMessage[];           // Conversation history
  buildRequest: BuildRequest;        // Input parameters
  analysis: {                        // LLM analysis output
    shouldBuild: boolean;
    reason: string;
    priority: 'low' | 'normal' | 'high';
    estimatedDuration: number;
  };
  taskId: string;                   // Generated UUID
  buildTask: BuildTask;             // Kafka message payload
  error?: string;                   // Error state
  completed: boolean;               // Workflow completion flag
}
```

#### 2. **Agent Nodes**

##### **analyze_request**
- **Purpose**: Use LLM to analyze build request validity and priority
- **LLM Prompt**: Analyzes service name, commit, environment, parameters
- **Output**: Decision + reasoning + priority + duration estimate
- **Transition**: Always to `check_cache` (unless error)

##### **check_cache**
- **Purpose**: Query Redis for similar builds, use LLM to decide cache usage
- **Cache Key**: `{serviceName}:{commitHash}:{environment}`
- **LLM Decision**: Compare cached build age/status vs. new request
- **Transition**: 
  - If cache hit → END
  - If no cache → `create_build_task`

##### **create_build_task**
- **Purpose**: Generate build task with UUID and metadata
- **Actions**:
  - Generate unique `taskId`
  - Create `BuildTask` object
  - Store agent decision in Redis
- **Transition**: Always to `publish_task`

##### **publish_task**
- **Purpose**: Send build task to Kafka for worker consumption
- **Topic**: `build_task`
- **Headers**: priority, content-type, source
- **Transition**: Always to END

##### **handle_error**
- **Purpose**: Log and format error responses
- **Transition**: Always to END

#### 3. **Graph Compilation**

The LangGraph workflow is compiled into an executable state machine that:
- Manages state transitions
- Handles conditional branching
- Preserves message history
- Enables rollback/retry capabilities

## 🔌 Integration Points

### 1. **Kafka Integration**

#### Producer (API → Workers)
```typescript
Topic: build_task
Message Format: {
  taskId: string;
  serviceName: string;
  commitHash: string;
  environment: string;
  priority: 'low' | 'normal' | 'high';
  parameters?: Record<string, string>;
  metadata: {
    estimatedDuration: number;
    analysisReason: string;
  };
  source: 'callisto-api-agent';
  timestamp: number;
}
```

#### Consumer (Workers → API)
```typescript
Topic: build_events
Message Format: {
  taskId: string;
  event: 'started' | 'completed' | 'failed' | 'queued';
  buildNumber?: number;
  status?: string;
  message?: string;
  timestamp: number;
}
```

### 2. **Redis Integration**

#### Cache Keys

| Pattern | Description | TTL | Example |
|---------|-------------|-----|---------|
| `build:{taskId}` | Build results | 24h | Cached Jenkins output |
| `agent:decision:{taskId}` | Agent analysis | 1h | LLM reasoning |
| `event:{taskId}:{event}` | Build events | 1h | Status tracking |

#### Data Structures

**Build Cache:**
```typescript
{
  taskId: string;
  buildNumber: number;
  status: string;
  result: 'SUCCESS' | 'FAILURE';
  timestamp: number;
  metadata: any;
}
```

**Agent Decision:**
```typescript
{
  analysis: {
    shouldBuild: boolean;
    reason: string;
    priority: string;
    estimatedDuration: number;
  };
  buildRequest: BuildRequest;
  timestamp: number;
}
```

### 3. **OpenRouter LLM Integration**

#### Configuration
```typescript
{
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
  defaultHeaders: {
    "HTTP-Referer": process.env.SITE_URL,
    "X-Title": "CallistoAI"
  }
}
```

#### Models Supported
- `minimax/minimax-m2:free` - Free tier, fast responses
- `openai/gpt-4-turbo` - Advanced reasoning
- `anthropic/claude-3-opus` - Long context
- Any OpenRouter-compatible model

#### Usage Patterns

1. **Synchronous Completion:**
   ```typescript
   const response = await callLLM(messages, { temperature: 0.3 });
   ```

2. **Streaming:**
   ```typescript
   for await (const chunk of streamLLM(messages)) {
     // Handle streaming response
   }
   ```

## 🗂️ Service Layer Architecture

### KafkaService

**Responsibilities:**
- Maintain Kafka producer/consumer connections
- Ensure topic existence
- Publish build tasks
- Consume build events
- Handle connection errors and retries

**Key Methods:**
- `connectProducer()` - Initialize producer
- `connectConsumer(groupId)` - Initialize consumer
- `publishBuildTask(task)` - Send to build_task topic
- `startConsuming(callback)` - Listen to build_events
- `ensureTopics()` - Create topics if missing
- `disconnect()` - Graceful shutdown

### RedisService

**Responsibilities:**
- Maintain Redis connection pool
- Cache build results
- Store agent decisions
- Generic key-value operations
- Automatic reconnection

**Key Methods:**
- `cacheBuildResult(taskId, data, ttl)` - Store build output
- `getCachedBuild(taskId)` - Retrieve cached build
- `storeAgentDecision(taskId, decision, ttl)` - Save LLM output
- `getAgentDecision(taskId)` - Retrieve LLM reasoning
- `set/get/delete(key, value, ttl)` - Generic operations

## 🛣️ API Routes Architecture

### Route Structure

```
/api
├── /health               # Health checks
│   ├── GET /            # Full health status
│   ├── GET /ready       # Readiness probe
│   └── GET /live        # Liveness probe
│
├── /builds              # Build orchestration
│   ├── POST /           # Trigger single build
│   ├── POST /batch      # Trigger multiple builds
│   └── GET /status/:id  # Get build status
│
└── /agent               # AI agent interaction
    ├── POST /chat       # Chat with agent
    └── POST /analyze    # Build scenario analysis
```

### Middleware Stack

```
Request
  ↓
CORS
  ↓
Body Parser (JSON)
  ↓
Request Logger
  ↓
Route Handler
  ↓
Error Handler
  ↓
Response
```

## 🔒 Security Considerations

### API Security
- [ ] TODO: Add API key authentication
- [ ] TODO: Rate limiting per client
- [ ] TODO: Request validation middleware
- [ ] TODO: HTTPS in production

### LLM Security
- ✅ API keys stored in environment variables
- ✅ Sanitized user inputs before LLM calls
- [ ] TODO: Token usage limits
- [ ] TODO: Content filtering

### Kafka Security
- [ ] TODO: TLS encryption
- [ ] TODO: SASL authentication
- [ ] TODO: ACL for topic permissions

### Redis Security
- [ ] TODO: Password authentication
- [ ] TODO: TLS encryption
- ✅ Input sanitization for cache keys

## 📊 Performance Considerations

### Caching Strategy
- **L1 Cache**: Redis (millisecond latency)
- **L2 Cache**: LLM output caching (avoid redundant calls)
- **Cache Invalidation**: Time-based TTL

### Concurrency
- **Kafka**: Parallel message processing with consumer groups
- **Express**: Non-blocking async/await patterns
- **LangGraph**: Stateful workflow with retry capabilities

### Scalability
- **Horizontal Scaling**: Stateless API instances
- **Load Balancing**: Nginx/HAProxy for API
- **Kafka Partitioning**: Scale consumers by partition count
- **Redis Clustering**: Multi-node for high availability

## 🧪 Testing Strategy

### Unit Tests (Planned)
- Agent node logic
- Service layer methods
- Route handlers
- Validation functions

### Integration Tests (Planned)
- End-to-end agent workflow
- Kafka pub/sub
- Redis caching
- API endpoints

### Load Tests (Planned)
- Concurrent build requests
- LLM call rate limits
- Kafka throughput
- Redis connection pool

## 📈 Monitoring & Observability

### Metrics to Track
1. **Agent Performance**
   - LLM response time
   - Cache hit rate
   - Decision accuracy

2. **API Performance**
   - Request latency (p50, p95, p99)
   - Error rate
   - Request throughput

3. **Infrastructure**
   - Kafka lag
   - Redis memory usage
   - Connection pool stats

### Logging Levels
- `debug`: Detailed flow information
- `info`: Normal operations, API calls
- `warn`: Degraded performance, retries
- `error`: Failures, exceptions

### Log Aggregation
- Winston → File logs
- TODO: ELK Stack integration
- TODO: CloudWatch/Datadog

## 🚀 Deployment Architecture

### Development
```
Developer Machine
├── API (npm run dev)
├── Workers (npm run dev)
├── Docker Compose (Kafka, Redis, Jenkins)
└── UI (npm run dev)
```

### Production (Planned)
```
Kubernetes Cluster
├── API Pods (3 replicas)
├── Workers Pods (5 replicas)
├── Kafka StatefulSet (3 brokers)
├── Redis StatefulSet (3 nodes)
├── Jenkins StatefulSet (1 master)
└── Ingress (Load Balancer)
```

## 🔄 Data Flow Examples

### Scenario 1: New Build Request

```
1. User → API POST /builds
2. API → LangGraph Agent (analyze request)
3. Agent → OpenRouter LLM (should we build?)
4. LLM → Agent (yes, priority: normal)
5. Agent → Redis (check cache)
6. Redis → Agent (no cache found)
7. Agent → Redis (store decision)
8. Agent → Kafka (publish build_task)
9. API → User (201 Created, taskId)
10. Workers → Kafka (consume build_task)
11. Workers → Jenkins (trigger build)
12. Jenkins → Workers (build complete)
13. Workers → Kafka (publish build_event)
14. API → Kafka (consume build_event)
15. API → Redis (store event)
```

### Scenario 2: Cache Hit

```
1. User → API POST /builds
2. API → Agent (analyze)
3. Agent → LLM (analyze)
4. Agent → Redis (check cache)
5. Redis → Agent (cache hit: build #42, 5 min ago, SUCCESS)
6. Agent → LLM (use cache or rebuild?)
7. LLM → Agent (use cache, recent and successful)
8. Agent → API (skip build, cache hit)
9. API → User (200 OK, cached result)
```

## 🎯 Future Enhancements

1. **Advanced Agent Capabilities**
   - Multi-agent collaboration
   - Predictive build failure detection
   - Auto-rollback on failures

2. **Enhanced Caching**
   - ML-based cache eviction
   - Cross-service cache sharing
   - Distributed cache warming

3. **Improved Observability**
   - Distributed tracing (Jaeger)
   - Real-time dashboards
   - Anomaly detection

4. **Security Hardening**
   - OAuth2/OIDC integration
   - Audit logging
   - Secrets management (Vault)

---

**Last Updated:** October 27, 2025  
**Version:** 1.0.0  
**Maintained By:** CallistoAI Team
