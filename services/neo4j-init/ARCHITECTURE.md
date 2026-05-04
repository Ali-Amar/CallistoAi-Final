# Neo4j Graph - Visual Architecture & Data Model

## 📊 Graph Structure Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                   CallistoAI Neo4j Graph                        │
└─────────────────────────────────────────────────────────────────┘

                         ┌─────────────────┐
                         │   ENVIRONMENT   │
                         └────────┬────────┘
                                  │
                        ┌─────────┴─────────┐
                        ▼                   ▼
                ┌──────────────┐   ┌──────────────┐
                │ development  │   │   staging    │
                └──────────────┘   └──────────────┘
                        ▲
                        │
                   DEPLOYED_TO
                        │
    ┌───────────────────┼───────────────────┐
    │                   │                   │
    ▼                   ▼                   ▼
┌────────────┐   ┌────────────┐   ┌────────────┐
│  Build 1   │   │  Build 2   │   │  Build 3   │
│ (SUCCESS)  │   │ (SUCCESS)  │   │ (FAILURE)  │
└────┬───────┘   └────┬───────┘   └────┬───────┘
     │                │                │
     └────────────────┼────────────────┘
                BUILT_FROM
                      │
    ┌─────────────────┼─────────────────┐
    │                 │                 │
    ▼                 ▼                 ▼
┌─────────┐   ┌───────────┐   ┌──────────────┐
│ Service │   │ Service   │   │   Service    │
│  (API)  │   │  (UI)     │   │  (Workers)   │
└─────┬───┘   └─────┬─────┘   └──────┬───────┘
      │             │                │
      └─────────────┼────────────────┘
            DEPENDS_ON
                  │
    ┌─────────────┴─────────────┐
    │                           │
    ▼                           ▼
┌──────────────┐         ┌──────────────┐
│ Infrastructure      │ Data Services  │
├──────────────┤     ├──────────────┤
│ • Jenkins    │     │ • Database   │
│ • Kafka      │     │ • Redis      │
│ • Neo4j      │     │ • Neo4j      │
└──────────────┘     └──────────────┘
```

---

## 🏗️ Complete Data Model

### Node Types & Properties

```
┌─────────────────────────────────────────────────────────────┐
│                       SERVICE NODE                          │
├─────────────────────────────────────────────────────────────┤
│ id: "service:api"                                          │
│ name: "api"                                                 │
│ type: "backend" | "frontend" | "infrastructure"           │
│ version: "1.0.0"                                           │
│ repository: "https://github.com/CallistoAI/api"          │
│ status: "healthy" | "degraded" | "unhealthy"             │
│ metadata: {                                                │
│   language: "typescript",                                 │
│   framework: "express"                                    │
│ }                                                          │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                       BUILD NODE                            │
├─────────────────────────────────────────────────────────────┤
│ id: "build:build-001"                                      │
│ taskId: "e00a788e-0811-4b75-9bb3-e6cf0e192c7d"           │
│ serviceName: "sample-service"                             │
│ commitHash: "abc1234"                                      │
│ buildNumber: 5                                             │
│ status: "SUCCESS" | "FAILURE" | "PENDING"                │
│ result: "success" | "failure"                             │
│ duration: 2120 (milliseconds)                             │
│ buildUrl: "http://localhost:8080/job/..."                │
│ branch: "main" | "develop" | "feature/..."               │
│ errorMessage: (optional) "npm ERR! ..."                   │
│ startTime: datetime                                        │
│ endTime: datetime                                          │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                    ENVIRONMENT NODE                         │
├─────────────────────────────────────────────────────────────┤
│ id: "environment:development"                              │
│ name: "development" | "staging" | "production"           │
│ tier: "non-production" | "production"                     │
│ region: "local" | "us-east-1" | "eu-west-1"            │
│ kubernetesCluster: (optional)                             │
│ cloudProvider: (optional) "aws" | "gcp" | "azure"        │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                    ARTIFACT NODE                            │
├─────────────────────────────────────────────────────────────┤
│ id: "artifact-001"                                         │
│ buildId: "build-001"                                       │
│ name: "sample-service-1.0.0.tar.gz"                       │
│ type: "docker-image" | "jar" | "zip" | "binary"         │
│ size: 524288000 (bytes)                                    │
│ hash: "sha256:abc123..."                                   │
│ url: "http://registry/artifact/..."                       │
│ createdAt: datetime                                        │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   DEPLOYMENT NODE                           │
├─────────────────────────────────────────────────────────────┤
│ id: "deployment-001"                                       │
│ buildId: "build-001"                                       │
│ serviceName: "sample-service"                             │
│ environment: "development" | "staging" | "production"    │
│ status: "deployed" | "failed" | "rolled_back"           │
│ version: "1.0.0"                                          │
│ deploymentTime: datetime                                  │
│ replicas: 3                                                │
│ healthStatus: "healthy" | "degraded" | "unhealthy"      │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                      PLAN NODE                              │
├─────────────────────────────────────────────────────────────┤
│ id: "plan:sample-service-build"                           │
│ serviceName: "sample-service"                             │
│ task: "build" | "test" | "deploy" | "release"           │
│ steps: [                                                   │
│   "npm install",                                           │
│   "npm run build",                                         │
│   "docker build -t sample-service:latest ."              │
│ ]                                                          │
│ timeout: 3600                                              │
│ retryPolicy: "exponential_backoff"                        │
│ createdAt: datetime                                        │
└─────────────────────────────────────────────────────────────┘
```

### Relationship Types & Properties

```
┌────────────────────────────────────────────────────────────────┐
│                    RELATIONSHIP: BUILT_FROM                    │
├────────────────────────────────────────────────────────────────┤
│ Source: Build                                                  │
│ Target: Service                                                │
│ Properties: {                                                  │
│   timestamp: datetime,                                         │
│   trigger: "webhook" | "manual" | "scheduled"               │
│ }                                                              │
│ Example: BUILD-1 -[BUILT_FROM]-> SERVICE-api                │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│                   RELATIONSHIP: DEPLOYED_TO                    │
├────────────────────────────────────────────────────────────────┤
│ Source: Build                                                  │
│ Target: Environment                                            │
│ Properties: {                                                  │
│   timestamp: datetime,                                         │
│   status: "deployed" | "failed" | "pending",                 │
│   autoDeployed: boolean,                                       │
│   deployedBy: string                                           │
│ }                                                              │
│ Example: BUILD-1 -[DEPLOYED_TO]-> ENV-development          │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│                   RELATIONSHIP: DEPENDS_ON                     │
├────────────────────────────────────────────────────────────────┤
│ Source: Service                                                │
│ Target: Service or Infrastructure                             │
│ Properties: {                                                  │
│   type: "service" | "database" | "cache" | "message-queue", │
│   optional: boolean,                                           │
│   minVersion: "1.0.0",                                         │
│   healthCheck: "http://..." | "tcp://..."                    │
│ }                                                              │
│ Example: SERVICE-ui -[DEPENDS_ON]-> SERVICE-api            │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│                    RELATIONSHIP: HAS_PLAN                      │
├────────────────────────────────────────────────────────────────┤
│ Source: Service                                                │
│ Target: Plan                                                   │
│ Properties: {                                                  │
│   timestamp: datetime,                                         │
│   version: "1.0.0",                                            │
│   active: boolean                                              │
│ }                                                              │
│ Example: SERVICE-api -[HAS_PLAN]-> PLAN-api-build           │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│                    RELATIONSHIP: PRODUCES                      │
├────────────────────────────────────────────────────────────────┤
│ Source: Build                                                  │
│ Target: Artifact                                               │
│ Properties: {                                                  │
│   timestamp: datetime,                                         │
│   size: 524288000                                              │
│ }                                                              │
│ Example: BUILD-1 -[PRODUCES]-> ARTIFACT-docker-image       │
└────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────┐
│                     RELATIONSHIP: USES                         │
├────────────────────────────────────────────────────────────────┤
│ Source: Build                                                  │
│ Target: Deployment                                             │
│ Properties: {                                                  │
│   timestamp: datetime,                                         │
│   versionDeployed: "1.0.0"                                     │
│ }                                                              │
│ Example: BUILD-1 -[USES]-> DEPLOYMENT-dev                    │
└────────────────────────────────────────────────────────────────┘
```

---

## 📈 Graph Statistics

```
NODE SUMMARY
════════════════════════════════════════════════════════
Type              │ Count  │ Indexed │ Unique Constraint
────────────────────────────────────────────────────────
Service           │ 10     │ name    │ name
Build             │ 4      │ status  │ taskId
Environment       │ 3      │ name    │ name
Artifact          │ 2      │ none    │ id
Deployment        │ 2      │ none    │ id
Plan              │ 3      │ none    │ none
────────────────────────────────────────────────────────
TOTAL             │ 24     │         │

RELATIONSHIP SUMMARY
════════════════════════════════════════════════════════
Type              │ Count  │ Direction  │ Constraints
────────────────────────────────────────────────────────
BUILT_FROM        │ 4      │ Build→Svc  │ 1 per build
DEPLOYED_TO       │ 3      │ Build→Env  │ Many
DEPENDS_ON        │ 11     │ Svc→Svc    │ Many
HAS_PLAN          │ 3      │ Svc→Plan   │ Many
PRODUCES          │ 2      │ Build→Art  │ Many
USES              │ 2      │ Build→Dep  │ Many
────────────────────────────────────────────────────────
TOTAL             │ 25     │            │

PERFORMANCE METRICS
════════════════════════════════════════════════════════
Average Degree                │ 2.1 (relationships/node)
Graph Density                 │ 8.5% (sparse)
Longest Path                  │ 5 hops (dep. chain)
Clustering Coefficient        │ 0.34
Estimated Memory Usage        │ ~50MB
```

---

## 🔍 Sample Query Paths

### Path 1: Build to Deployment
```
BUILD:build-001
  ↓ BUILT_FROM
SERVICE:api
  ↓ DEPENDS_ON
INFRASTRUCTURE:redis
  
BUILD:build-001
  ↓ DEPLOYED_TO
ENVIRONMENT:development
```

### Path 2: Service Dependencies (Multi-hop)
```
SERVICE:ui
  ↓ DEPENDS_ON
SERVICE:api
  ↓ DEPENDS_ON
SERVICE:kafka
  ↓ DEPENDS_ON
SERVICE:redis

Result: ui → api → kafka → redis
(Complete dependency chain)
```

### Path 3: Artifact Provenance
```
PLAN:api-build
  ↑ HAS_PLAN (reverse)
SERVICE:api
  ↓ [implied build relationship]
BUILD:build-002
  ↓ PRODUCES
ARTIFACT:api-1.0.0.jar
```

---

## 📊 Query Performance Guide

```
SIMPLE QUERIES (< 1ms)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MATCH (s:Service) RETURN s              ✓ Uses index
MATCH (b:Build {status: 'SUCCESS'})     ✓ Uses index
MATCH (e:Environment {name: 'prod'})    ✓ Uses index

MODERATE COMPLEXITY (1-10ms)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MATCH (b)-[:BUILT_FROM]->(s) RETURN *   ✓ Indexed start
MATCH (s)-[:DEPENDS_ON*2]->() RETURN *  ~ 2 hops depth
MATCH (b)-[:DEPLOYED_TO]->(e) RETURN *  ✓ Both indexed

COMPLEX QUERIES (10-100ms)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MATCH (s)-[:DEPENDS_ON*3]->(d) RETURN * ~ 3 hops depth
MATCH (n) WITH * RETURN * ORDER BY ...  ⚠️  Full scan

OPTIMIZE WITH:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. Use indexes: WHERE s.name = 'api'
2. Limit scopes: MATCH (b:Build {status: 'SUCCESS'})
3. Reduce depth: MATCH (a)-[r*..2]->(b)
4. Use EXPLAIN: EXPLAIN MATCH ...
```

---

## 🌳 Tree Structure Example

```
Visualization of actual data:

                    PRODUCTION
                        │
        ┌───────────────┼───────────────┐
        │               │               │
    STAGING          DEV-1          DEV-2
        │               │               │
        │               │               │
   Build#15         Build#14        Build#13
   ✓SUCCESS         ✓SUCCESS        ✗FAILED
        │               │               │
        └───────────────┼───────────────┘
                        │
                    SERVICE:api
                        │
        ┌───────────────┼───────────────┐
        │               │               │
    KAFKA            REDIS          DATABASE
    (queue)          (cache)        (storage)
        │               │               │
    Running         Running         Running
```

---

## 🔐 Access Control

```
RBAC MODEL (Future Implementation)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
┌─────────────────────────────────┐
│          Query ACL              │
├─────────────────────────────────┤
│ Admin                           │
│  • CREATE/DELETE all nodes      │
│  • Modify any relationship      │
│  • Drop indexes                 │
├─────────────────────────────────┤
│ Operator                        │
│  • VIEW all nodes               │
│  • CREATE Build nodes           │
│  • CREATE Deployment nodes      │
│  • Modify Build properties      │
├─────────────────────────────────┤
│ Developer                       │
│  • VIEW all nodes               │
│  • VIEW dependencies            │
│  • Cannot modify                │
├─────────────────────────────────┤
│ ReadOnly                        │
│  • VIEW nodes (restricted)      │
│  • No write access              │
└─────────────────────────────────┘
```

---

## 📐 Physical Storage Layout

```
NEO4J STORAGE STRUCTURE
═══════════════════════════════════════════════════

/var/lib/neo4j/data/databases/neo4j/
├── neostore                    (Main data file)
├── neostore.counts.db          (Statistics)
├── neostore.id                 (ID allocation)
├── neostore.propertystore      (Properties)
│   └── neostore.propertystore.db.labels (Labels)
├── neostore.relationshipstore  (Relationships)
├── neostore.relationshipgroupstore (Rel groups)
└── index/                       (Indexes)
    ├── Service_name_index
    ├── Build_taskId_index
    ├── Build_status_index
    └── Build_timestamp_index

MEMORY ALLOCATION
═══════════════════════════════════════════════════
Heap Memory     │ 512MB (default)
Page Cache      │ 512MB (Node/Rel caching)
Transaction Log │ 32MB (Rolling buffer)
```

---

## 🚀 Scalability Projections

```
GROWTH SCENARIOS
═══════════════════════════════════════════════════

Current State: 24 nodes, 25 relationships
Memory: ~50MB | Query Time: <5ms

SMALL TEAM (100 services, 1000 builds)
  Nodes: 1200  | Memory: ~200MB | Query Time: 10-50ms
  Recommendation: 1GB heap, increase page cache

MEDIUM TEAM (500 services, 10000 builds)
  Nodes: 12000 | Memory: ~2GB  | Query Time: 50-200ms
  Recommendation: 4GB heap, add replica

LARGE ENTERPRISE (2000 services, 100000 builds)
  Nodes: 120000 | Memory: ~20GB | Query Time: 200-500ms
  Recommendation: Sharding, clustering, dedicated Neo4j cluster
```

---

## 📋 Schema Versioning

```
Version 1.0 (Current)
├── Service nodes
├── Build nodes
├── Environment nodes
├── Basic relationships
├── 6 Indexes
└── Constraints: 3

Version 1.1 (Planned)
├── + Artifact nodes
├── + Deployment nodes
├── + PRODUCES relationship
├── + USES relationship
├── + Plan nodes
└── + HAS_PLAN relationship (CURRENT)

Version 2.0 (Proposed)
├── User/Team nodes
├── Permission/ACL nodes
├── Incident/Alert nodes
├── SLA/Metrics nodes
├── Advanced indexing
└── Graph partitioning
```

---

**This visualization provides complete understanding of the Neo4j graph structure, relationships, and data model for CallistoAI.**

For queries and operations, refer to README.md.
For Docker integration, see DOCKER_INTEGRATION.md.
For quick start, see QUICKSTART.md.
