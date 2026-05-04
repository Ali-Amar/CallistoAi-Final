# CallistoAI System Architecture Diagrams

## 1. Complete System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            CallistoAI MVP Ecosystem                          │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐                                              ┌──────────────┐
│              │                                              │              │
│      UI      │ HTTP                                         │   Jenkins    │
│  (React +    │────────┐                                     │   Pipeline   │
│   Vite)      │        │                                     │   Execution  │
│              │        │                                     │              │
└──────────────┘        │                                     └──────────────┘
                        │                                            ▲
                        │                                            │
                        ▼                                            │ REST API
              ┌─────────────────────┐                                │
              │                     │                                │
              │   API + AI AGENTS   │                                │
              │                     │                                │
              │  ┌───────────────┐  │                                │
              │  │  LangGraph    │  │                                │
              │  │  Build Agent  │  │                                │
              │  └───────────────┘  │                                │
              │         │            │                                │
              │         │            │                                │
              │         ▼            │                                │
              │  ┌───────────────┐  │                                │
              │  │  OpenRouter   │  │                                │
              │  │  LLM Client   │  │                                │
              │  └───────────────┘  │                                │
              │                     │                                │
              └─────────────────────┘                                │
                    │          │                                     │
                    │          │                                     │
           Publish  │          │  Consume                            │
              (1)   │          │  (2)                                │
                    │          │                                     │
                    ▼          ▼                                     │
         ┌─────────────────────────────┐                             │
         │          Kafka               │                             │
         │  ┌────────────────────────┐ │                             │
         │  │  build_task  (topic)   │ │                             │
         │  └────────────────────────┘ │                             │
         │  ┌────────────────────────┐ │                             │
         │  │ build_events (topic)   │ │                             │
         │  └────────────────────────┘ │                             │
         └─────────────────────────────┘                             │
                    │          ▲                                     │
                    │          │                                     │
           Consume  │          │  Publish                            │
              (3)   │          │  (4)                                │
                    │          │                                     │
                    ▼          │                                     │
              ┌─────────────────────┐                                │
              │                     │                                │
              │      WORKERS        │  Trigger Build ────────────────┘
              │  (Build Consumer)   │           (5)
              │                     │
              │  ┌───────────────┐  │
              │  │ BuildWorker   │  │
              │  │  (Kafka→      │  │
              │  │   Jenkins)    │  │
              │  └───────────────┘  │
              │                     │
              └─────────────────────┘
                        │
                        │ Cache
                        ▼
         ┌─────────────────────────────┐
         │           Redis              │
         │  ┌────────────────────────┐ │
         │  │ Build Cache            │ │
         │  │ Agent Decisions        │ │
         │  │ Build Events           │ │
         │  └────────────────────────┘ │
         └─────────────────────────────┘

Data Flow:
(1) API publishes build tasks to Kafka
(2) API consumes build events from Kafka
(3) Workers consume build tasks from Kafka
(4) Workers publish build events to Kafka
(5) Workers trigger Jenkins builds via REST API
```

## 2. API Request Flow (Single Build)

```
User/Client
    │
    │ POST /api/builds
    │ { serviceName, commitHash, environment }
    │
    ▼
┌─────────────────────────────────────────┐
│         Express API Server              │
│  ┌────────────────────────────────┐    │
│  │  Route Handler                 │    │
│  │  (builds.routes.ts)            │    │
│  └────────────────────────────────┘    │
└─────────────────────────────────────────┘
    │
    │ Invoke
    ▼
┌─────────────────────────────────────────┐
│      LangGraph Build Agent              │
│  ┌────────────────────────────────┐    │
│  │  State: BuildAgentState        │    │
│  │  - messages: []                │    │
│  │  - buildRequest: {...}         │    │
│  │  - analysis: null              │    │
│  └────────────────────────────────┘    │
└─────────────────────────────────────────┘
    │
    │ Node 1: analyze_request
    ▼
┌─────────────────────────────────────────┐
│         OpenRouter LLM                  │
│                                         │
│  Prompt: "Analyze this build request"  │
│  Response: {                            │
│    shouldBuild: true,                   │
│    reason: "...",                       │
│    priority: "normal"                   │
│  }                                      │
└─────────────────────────────────────────┘
    │
    │ Node 2: check_cache
    ▼
┌─────────────────────────────────────────┐
│            Redis Cache                  │
│                                         │
│  Key: build:{service}:{commit}:{env}   │
│  Result: null (no cache)                │
└─────────────────────────────────────────┘
    │
    │ Node 3: create_build_task
    ▼
┌─────────────────────────────────────────┐
│       Generate Task                     │
│  - taskId: uuid()                       │
│  - priority: "normal"                   │
│  - metadata: { ... }                    │
└─────────────────────────────────────────┘
    │
    │ Node 4: publish_task
    ▼
┌─────────────────────────────────────────┐
│         Kafka Producer                  │
│                                         │
│  Topic: build_task                      │
│  Message: {                             │
│    taskId: "...",                       │
│    serviceName: "...",                  │
│    priority: "normal"                   │
│  }                                      │
└─────────────────────────────────────────┘
    │
    │ Return Response
    ▼
User/Client
    ← 201 Created
    {
      status: "queued",
      taskId: "...",
      analysis: { ... }
    }
```

## 3. LangGraph Agent State Machine

```
                    ┌─────────────┐
                    │   START     │
                    │ (Entry)     │
                    └──────┬──────┘
                           │
                           │ Initial State:
                           │ - buildRequest
                           │ - messages: []
                           │
                           ▼
            ┌──────────────────────────────┐
            │   Node: analyze_request      │
            │                              │
            │  Actions:                    │
            │  1. Build LLM prompt         │
            │  2. Call OpenRouter          │
            │  3. Parse response           │
            │  4. Store analysis           │
            └──────────────┬───────────────┘
                           │
                           │ Conditional Edge
                           │
                    ┌──────┴──────┐
                    │             │
           error?   │             │  valid?
                    ▼             ▼
        ┌─────────────────┐  ┌──────────────────────┐
        │ handle_error    │  │ Node: check_cache    │
        │                 │  │                      │
        │ Log error       │  │ Actions:             │
        │ Return failure  │  │ 1. Query Redis       │
        └────────┬────────┘  │ 2. LLM cache decision│
                 │           │ 3. Update analysis   │
                 │           └──────────┬───────────┘
                 │                      │
                 │                      │ Conditional Edge
                 │                      │
                 │               ┌──────┴──────┐
                 │               │             │
                 │      cache?   │             │  build?
                 │               ▼             ▼
                 │         ┌─────────┐  ┌──────────────────────┐
                 │         │   END   │  │ create_build_task    │
                 │         │ (skip)  │  │                      │
                 │         └─────────┘  │ Actions:             │
                 │                      │ 1. Generate UUID     │
                 │                      │ 2. Create task obj   │
                 │                      │ 3. Store in Redis    │
                 │                      └──────────┬───────────┘
                 │                                 │
                 │                                 │ Always
                 │                                 │
                 │                                 ▼
                 │                      ┌──────────────────────┐
                 │                      │ Node: publish_task   │
                 │                      │                      │
                 │                      │ Actions:             │
                 │                      │ 1. Send to Kafka     │
                 │                      │ 2. Set completed=true│
                 │                      └──────────┬───────────┘
                 │                                 │
                 │                                 │
                 ▼                                 ▼
            ┌─────────┐                      ┌─────────┐
            │   END   │                      │   END   │
            │ (error) │                      │(success)│
            └─────────┘                      └─────────┘
```

## 4. Kafka Topics & Message Flow

```
┌───────────────────────────────────────────────────────────────────┐
│                        KAFKA CLUSTER                              │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │         Topic: build_task                               │    │
│  │  Partition 0: [msg1] [msg2] [msg3]                      │    │
│  │  Partition 1: [msg4] [msg5]                             │    │
│  │  Partition 2: [msg6]                                    │    │
│  │                                                          │    │
│  │  Message Format:                                        │    │
│  │  {                                                      │    │
│  │    taskId: "uuid",                                      │    │
│  │    serviceName: "sample-service",                       │    │
│  │    commitHash: "main",                                  │    │
│  │    environment: "development",                          │    │
│  │    priority: "normal",                                  │    │
│  │    parameters: { ... },                                 │    │
│  │    metadata: {                                          │    │
│  │      estimatedDuration: 5,                              │    │
│  │      analysisReason: "..."                              │    │
│  │    },                                                   │    │
│  │    source: "callisto-api-agent",                        │    │
│  │    timestamp: 1698412800000                             │    │
│  │  }                                                      │    │
│  └─────────────────────────────────────────────────────────┘    │
│                         ▲                │                        │
│                         │                │                        │
│                  PRODUCE │                │ CONSUME               │
│                         │                │                        │
│                         │                ▼                        │
│                 ┌───────────┐    ┌────────────┐                  │
│                 │    API    │    │  Workers   │                  │
│                 │ (Producer)│    │ (Consumer) │                  │
│                 └───────────┘    └────────────┘                  │
│                         │                │                        │
│                  CONSUME │                │ PRODUCE               │
│                         │                │                        │
│                         ▼                ▼                        │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │         Topic: build_events                             │    │
│  │  Partition 0: [evt1] [evt2]                             │    │
│  │  Partition 1: [evt3]                                    │    │
│  │  Partition 2: [evt4] [evt5]                             │    │
│  │                                                          │    │
│  │  Message Format:                                        │    │
│  │  {                                                      │    │
│  │    taskId: "uuid",                                      │    │
│  │    event: "started|completed|failed",                   │    │
│  │    buildNumber: 42,                                     │    │
│  │    status: "SUCCESS",                                   │    │
│  │    message: "Build completed successfully",             │    │
│  │    timestamp: 1698412900000,                            │    │
│  │    metadata: { ... }                                    │    │
│  │  }                                                      │    │
│  └─────────────────────────────────────────────────────────┘    │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

## 5. Redis Cache Structure

```
┌─────────────────────────────────────────────────────────────────┐
│                         REDIS CACHE                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Key Pattern: build:{taskId}                                   │
│  TTL: 86400 seconds (24 hours)                                 │
│  ┌───────────────────────────────────────────────────────┐    │
│  │ build:uuid-123                                        │    │
│  │ {                                                     │    │
│  │   taskId: "uuid-123",                                 │    │
│  │   buildNumber: 42,                                    │    │
│  │   status: "SUCCESS",                                  │    │
│  │   result: "Build completed",                          │    │
│  │   timestamp: 1698412800000,                           │    │
│  │   metadata: { duration: 300000 }                      │    │
│  │ }                                                     │    │
│  └───────────────────────────────────────────────────────┘    │
│                                                                 │
│  Key Pattern: agent:decision:{taskId}                          │
│  TTL: 3600 seconds (1 hour)                                    │
│  ┌───────────────────────────────────────────────────────┐    │
│  │ agent:decision:uuid-123                               │    │
│  │ {                                                     │    │
│  │   analysis: {                                         │    │
│  │     shouldBuild: true,                                │    │
│  │     reason: "No cache found, new commit",             │    │
│  │     priority: "normal",                               │    │
│  │     estimatedDuration: 5                              │    │
│  │   },                                                  │    │
│  │   buildRequest: { ... },                              │    │
│  │   timestamp: 1698412800000                            │    │
│  │ }                                                     │    │
│  └───────────────────────────────────────────────────────┘    │
│                                                                 │
│  Key Pattern: event:{taskId}:{event}                           │
│  TTL: 3600 seconds (1 hour)                                    │
│  ┌───────────────────────────────────────────────────────┐    │
│  │ event:uuid-123:completed                              │    │
│  │ {                                                     │    │
│  │   taskId: "uuid-123",                                 │    │
│  │   event: "completed",                                 │    │
│  │   buildNumber: 42,                                    │    │
│  │   status: "SUCCESS",                                  │    │
│  │   timestamp: 1698413100000                            │    │
│  │ }                                                     │    │
│  └───────────────────────────────────────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## 6. API Architecture Layers

```
┌─────────────────────────────────────────────────────────────────┐
│                        HTTP REQUEST                             │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    MIDDLEWARE LAYER                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │   CORS   │─▶│   Body   │─▶│  Logger  │─▶│  Error   │       │
│  │          │  │  Parser  │  │          │  │ Handler  │       │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      ROUTE LAYER                                │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐               │
│  │  /health   │  │  /builds   │  │   /agent   │               │
│  │  routes    │  │  routes    │  │   routes   │               │
│  └────────────┘  └────────────┘  └────────────┘               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     AGENT LAYER                                 │
│  ┌────────────────────────────────────────────────────┐        │
│  │         LangGraph Build Agent                      │        │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐        │        │
│  │  │ Analyze  │─▶│  Cache   │─▶│ Publish  │        │        │
│  │  │ Request  │  │  Check   │  │   Task   │        │        │
│  │  └──────────┘  └──────────┘  └──────────┘        │        │
│  └────────────────────────────────────────────────────┘        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    SERVICE LAYER                                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐            │
│  │   Kafka     │  │    Redis    │  │  OpenRouter │            │
│  │  Service    │  │   Service   │  │  LLM Client │            │
│  └─────────────┘  └─────────────┘  └─────────────┘            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                 INFRASTRUCTURE LAYER                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐            │
│  │    Kafka    │  │    Redis    │  │  OpenRouter │            │
│  │   Cluster   │  │   Server    │  │   API       │            │
│  └─────────────┘  └─────────────┘  └─────────────┘            │
└─────────────────────────────────────────────────────────────────┘
```

---

These diagrams provide a visual representation of:
1. Complete system architecture
2. API request flow with agent workflow
3. LangGraph state machine transitions
4. Kafka message flow and topics
5. Redis cache structure and key patterns
6. API architecture layers

Use these to understand and explain the CallistoAI system architecture!
