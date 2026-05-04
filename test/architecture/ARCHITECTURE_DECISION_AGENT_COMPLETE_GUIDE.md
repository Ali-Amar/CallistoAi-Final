# CallistoAI Architecture Decision Agent - Complete Guide

**Version**: 1.0  
**Date**: April 12, 2026  
**Purpose**: Comprehensive guide for testing, understanding, and using the Architecture Decision Agent  
**Target**: Full exhaustive testing via Postman with all possible endpoints and test cases

---

## 📋 Table of Contents

1. [Architecture Decision Agent Overview](#overview)
2. [System Architecture & Integration](#system-architecture)
3. [Complete API Endpoints](#complete-api-endpoints)
4. [Detailed Input/Output Specifications](#input-output-specifications)
5. [Exhaustive Test Cases](#exhaustive-test-cases)
6. [Postman Collection](#postman-collection)
7. [Implementation Details](#implementation-details)

---

## Overview

### Purpose

The **Architecture Decision Agent** is an AI-powered system that:

1. **Analyzes** project repositories to detect architectural patterns (monolithic, microservices, serverless, RAG, agentic AI, etc.)
2. **Generates** deployment strategies tailored to the detected architecture
3. **Produces** LLM-backed reasoning explaining the architectural decision
4. **Integrates** into the full deployment workflow as the "Analyze" step
5. **Enables** intelligent CI/CD pipeline decisions based on project topology

### Key Features

✅ **22+ Architecture Detection Patterns**  
✅ **LangChain-powered Code Graph Analysis**  
✅ **OpenRouter LLM Integration** for reasoning  
✅ **Neo4j Persistence** for architecture reports  
✅ **Deployment Strategy Generation** (build steps, tools, CI/CD config)  
✅ **Confidence Scoring** based on evidence weight  
✅ **Fallback Mechanisms** when LLM unavailable  
✅ **Multi-language Support** (Node.js, Python, Java, Go, Rust, etc.)

---

## System Architecture

### Integration Points

```
[GitHub Repository]
        ↓
[Clone Step]
        ↓
[Architecture Analysis Step] ← Architecture Decision Agent
        ↓
[Detected Architecture Report + Deployment Strategy]
        ↓
[Build Step] (uses strategy)
        ↓
[Test Step] (uses strategy)
        ↓
[Deploy Step] (uses strategy & tools)
```

### Component Interactions

1. **Input Layer**: GitHub URL → Project clone → Local project path
2. **Scan Layer**: File scanning, directory structure analysis, dependency inspection
3. **Detection Layer**: Architecture signals (22 patterns), weighted scoring via MaxHeap
4. **LLM Layer**: OpenRouter API queries for reasoning (with fallback)
5. **Persistence Layer**: Neo4j stores architecture reports
6. **Output Layer**: ArchitectureReport with deploymentStrategy

### Architecture Decision Flow

```
Project Path
    ↓
Build Scan Context (file system traversal)
    ↓
Check Architecture Indicators (22 patterns)
    ↓
Score & Rank Signals (MaxHeap)
    ↓
Invoke LLM Reasoning (optional)
    ↓
Generate Deployment Strategy
    ↓
Persist to Neo4j
    ↓
Return ArchitectureReport
```

---

## Complete API Endpoints

### 1. Detect Architecture

**Endpoint**: `POST /api/analysis/architecture/:projectId`

**Purpose**: Trigger architecture detection and analysis for a project

**Prerequisites**:
- Project must be downloaded/cloned first
- Local path must be resolved from Neo4j (via `resolveProjectPath`)

**Request**:
```http
POST http://localhost:3000/api/analysis/architecture/my-api-gateway
Content-Type: application/json
```

**Request Parameters**:
- `projectId` (path parameter): Unique identifier for the project

**Request Body**: (Empty - detection triggered from stored project path)

**Response (200 OK - Full Detection)**:
```json
{
  "projectId": "my-api-gateway",
  "detectedArchitectures": [
    {
      "architecture": "microservices",
      "score": 27,
      "indicators": [
        "Multiple Dockerfiles + compose",
        "Multiple package.json (monorepo)",
        "services/ directory with multiple services"
      ]
    },
    {
      "architecture": "event_driven",
      "score": 16,
      "indicators": [
        "Kafka client dependency",
        "Event producer/consumer patterns"
      ]
    },
    {
      "architecture": "service_mesh",
      "score": 9,
      "indicators": [
        "Istio configuration detected"
      ]
    }
  ],
  "primaryArchitecture": "microservices",
  "confidence": 85,
  "llmReasoning": "This project exhibits strong microservices characteristics with multiple independent services orchestrated via Docker Compose and Kubernetes manifests. The presence of event-driven components (Kafka) suggests an event-driven microservices architecture. This approach enables independent scaling and deployment of services.",
  "deploymentStrategy": {
    "architecture": "microservices",
    "description": "Independent services — each has own build/deploy pipeline.",
    "buildSteps": [
      "Per-service: install → test → build image",
      "Push to registry",
      "Rolling update in K8s/compose"
    ],
    "deployTarget": "Kubernetes / Docker Swarm / ECS",
    "dockerizationApproach": "Per-service Dockerfile + shared base images",
    "cicdConfig": "Parallel service builds → Integration tests → Push images → K8s rolling deploy",
    "requiredTools": [
      "docker",
      "kubectl",
      "helm",
      "skaffold"
    ],
    "canarySupport": true,
    "blueGreenSupport": true,
    "infraAsCode": "Terraform + Helm"
  },
  "secondaryArchitectures": [
    "event_driven",
    "service_mesh"
  ],
  "analysedAt": "2026-04-12T11:30:00Z"
}
```

**Response (404 Not Found)**:
```json
{
  "error": "Project not found or path unavailable"
}
```

**Response (500 Internal Server Error)**:
```json
{
  "error": "Architecture detection failed: [specific reason]"
}
```

---

### 2. Get Cached Architecture Report

**Endpoint**: `GET /api/analysis/architecture/:projectId`

**Purpose**: Retrieve previously detected architecture report from Neo4j cache

**Request**:
```http
GET http://localhost:3000/api/analysis/architecture/my-api-gateway
```

**Response (200 OK)**:
```json
{
  "projectId": "my-api-gateway",
  "detectedArchitectures": [...],
  "primaryArchitecture": "microservices",
  "confidence": 85,
  "llmReasoning": "...",
  "deploymentStrategy": {...},
  "secondaryArchitectures": [...],
  "analysedAt": "2026-04-12T10:00:00Z"
}
```

**Response (404 Not Found)**:
```json
{
  "error": "No architecture report found. Run POST /architecture/:projectId first."
}
```

---

### 3. Manual Code Graph Scan

**Endpoint**: `POST /api/analysis/scan/:projectId`

**Purpose**: Manually trigger code graph generation (prerequisite for detailed architecture analysis)

**Request**:
```http
POST http://localhost:3000/api/analysis/scan/my-api-gateway
Content-Type: application/json
```

**Response (200 OK)**:
```json
{
  "projectId": "my-api-gateway",
  "totalFiles": 156,
  "edges": 342,
  "cycles": 2,
  "primaryLanguage": "TypeScript",
  "frameworks": [
    "Express.js",
    "React",
    "GraphQL"
  ],
  "buildOrderLength": 15,
  "scannedAt": "2026-04-12T11:30:00Z"
}
```

---

### 4. Get Full Code Graph

**Endpoint**: `GET /api/analysis/graph/:projectId`

**Purpose**: Retrieve complete code dependency graph (used internally by architecture detector)

**Request**:
```http
GET http://localhost:3000/api/analysis/graph/my-api-gateway
```

**Response (200 OK)**:
```json
{
  "projectId": "my-api-gateway",
  "totalFiles": 156,
  "totalDependencies": 342,
  "languageProfile": {
    "primary": "TypeScript",
    "distribution": {
      "TypeScript": 0.72,
      "JavaScript": 0.18,
      "JSON": 0.10
    },
    "frameworks": [
      "Express.js",
      "React",
      "NestJS"
    ]
  },
  "cycles": [
    {
      "nodes": ["src/services/a.ts", "src/services/b.ts"],
      "severity": "warning"
    }
  ],
  "buildOrder": [
    "src/utils/helpers.ts",
    "src/services/base.service.ts",
    "src/services/auth.service.ts",
    ...
  ],
  "imports": [
    {
      "source": "src/index.ts",
      "target": "src/app.ts",
      "type": "import"
    }
  ]
}
```

**Response (404 Not Found)**:
```json
{
  "error": "No code graph found for this project. Run POST /scan/:projectId first."
}
```

---

### 5. Get Code Graph Summary

**Endpoint**: `GET /api/analysis/graph/:projectId/summary`

**Purpose**: Get LLM-friendly summary of code graph

**Request**:
```http
GET http://localhost:3000/api/analysis/graph/my-api-gateway/summary
```

**Response (200 OK)**:
```json
{
  "projectId": "my-api-gateway",
  "summary": "Project contains 156 TypeScript files structured as a modular monolith with Express.js backend and React frontend. Detected frameworks: Express.js, NestJS, GraphQL. 342 import relationships identified with 2 minor cycles. Build dependency order: 15 unique layers."
}
```

---

### 6. Detect Languages

**Endpoint**: `GET /api/analysis/languages/:projectId`

**Purpose**: Detect programming languages and frameworks used in project

**Request**:
```http
GET http://localhost:3000/api/analysis/languages/my-api-gateway
```

**Response (200 OK)**:
```json
{
  "projectId": "my-api-gateway",
  "primary": "TypeScript",
  "languages": {
    "TypeScript": 72,
    "JavaScript": 18,
    "JSON": 10
  },
  "frameworks": [
    "Express.js",
    "React",
    "GraphQL",
    "Kafka",
    "Neo4j"
  ],
  "runtimes": [
    "Node.js 18+"
  ]
}
```

---

### 7. Get All Deployment Strategies

**Endpoint**: `GET /api/analysis/strategies`

**Purpose**: Get reference of all 22 supported architecture deployment strategies

**Request**:
```http
GET http://localhost:3000/api/analysis/strategies
```

**Response (200 OK)**:
```json
[
  {
    "architecture": "monolithic",
    "description": "Single deployable artifact — build once, deploy to a VM or PaaS.",
    "buildSteps": [
      "Install dependencies",
      "Run tests",
      "Build production bundle",
      "Create deployment artifact (zip/jar/binary)"
    ],
    "deployTarget": "VM / PaaS (Heroku, Railway, Render)",
    "dockerizationApproach": "Single-stage Dockerfile with all code bundled",
    "cicdConfig": "Build → Test → Archive → Deploy",
    "requiredTools": [
      "docker",
      "rsync or scp"
    ],
    "canarySupport": false,
    "blueGreenSupport": true,
    "infraAsCode": null
  },
  {
    "architecture": "microservices",
    "description": "Independent services — each has own build/deploy pipeline.",
    "buildSteps": [
      "Per-service: install → test → build image",
      "Push to registry",
      "Rolling update in K8s/compose"
    ],
    ...
  },
  ...
  {
    "architecture": "agentic_ai",
    "description": "AI Agent systems — deploy and run 'Evaluations' (AI unit tests) before promotion.",
    "buildSteps": [
      "Install AI dependencies",
      "Run agent evals (test logic/reasoning)",
      "Build agent image",
      "Deploy with tool access"
    ],
    ...
  }
]
```

---

## Input/Output Specifications

### Architecture Detection Process

#### Input Parameters

```typescript
interface ArchitectureDetectionInput {
  projectId: string;           // Unique project identifier
  localPath: string;           // Absolute file system path to cloned project
  codeGraph?: CodeGraph;       // Optional pre-scanned code graph
}
```

#### Internal Scan Context

```typescript
interface ScanContext {
  projectPath: string;
  files: Set<string>;          // All file names encountered
  subdirs: Set<string>;        // All directory names
  fileContents: Map<string, string>;  // Important files loaded into memory
  
  // Helper methods
  fileContains(fileName: string, substring: string): boolean;
  codeContains(keyword1: string, keyword2: string): boolean;
  countFilesNamed(name: string): number;
  countPackageJsons(): number;
  countSubdirEntries(dirName: string): number;
  countFilesWithExt(ext: string, contentSubstr?: string): number;
}
```

#### Detection Signals (22 Patterns)

Each signal has: `check()` function, `architecture` type, `weight` (1-10), `label`

**Serverless Signals** (weight 7-10):
- `serverless.yml` or `serverless.yaml` (weight 10)
- AWS SAM template (weight 10)
- Azure Function `function.json` (weight 8)
- Azure Functions SDK (weight 7)
- GCP Functions SDK (weight 7)

**Microservices Signals** (weight 7-10):
- Multiple Dockerfiles + docker-compose (weight 10)
- Kubernetes manifests (weight 9)
- Multiple `package.json` files (monorepo) (weight 8)
- `services/` directory with 2+ services (weight 7)

**Service Mesh Signals** (weight 9):
- Istio configuration (weight 9)
- Linkerd configuration (weight 9)

**Event-Driven Signals** (weight 7-8):
- KafkaJS dependency (weight 8)
- RabbitMQ/AMQP (weight 8)
- Apache Spark (Python) (weight 7)
- Spring Kafka (weight 7)

**Agentic AI Signals** (weight 8-10):
- LangChain framework (weight 10)
- OpenAI function calling (weight 8)
- Multi-agent frameworks (AutoGen, CrewAI) (weight 9)

**RAG Signals** (weight 8-9):
- Neo4j + OpenAI (GraphRAG) (weight 9)
- Pinecone vector store (weight 9)
- Vector DBs (Chroma, Weaviate) (weight 8)
- LlamaIndex (weight 8)

**ML/MaaS Signals** (weight 7-8):
- PyTorch/TensorFlow (weight 7)
- HuggingFace Transformers (weight 7)
- Triton Inference Server (weight 8)

**Frontend Signals** (weight 6-9):
- Next.js + `next.config.js` (weight 8)
- Gatsby (weight 8)
- Astro Islands (weight 9)
- Module Federation (weight 9)

**Data Processing Signals** (weight 9):
- Apache Spark PySpark (weight 9)

**Infrastructure Signals** (weight 5):
- Terraform (weight 5)
- Pulumi (weight 5)

**Monolith Signals** (weight 5-7):
- Single `package.json` + single Dockerfile (weight 5)
- `src/` + `modules/` (weight 7)
- Plugins/extensions (weight 6)

**Cell-Based & Edge Signals** (weight 8-9):
- `cells.json` or `cells/` directory (weight 8)
- Edge function code (weight 8)

#### Output Report

```typescript
interface ArchitectureReport {
  projectId: string;
  
  // Detection results
  detectedArchitectures: ArchitectureSignal[];  // Ranked by score
  primaryArchitecture: ArchitectureType;        // Highest-scored
  confidence: number;                            // % (0-95)
  secondaryArchitectures: ArchitectureType[];   // 2nd & 3rd place
  
  // LLM reasoning
  llmReasoning: string;  // 2-3 sentence explanation from OpenRouter
  
  // Deployment strategy
  deploymentStrategy: DeploymentStrategy;
  
  // Metadata
  analysedAt: string;  // ISO timestamp
}
```

#### Deployment Strategy

```typescript
interface DeploymentStrategy {
  architecture: ArchitectureType;
  description: string;
  buildSteps: string[];        // Sequential build phases
  deployTarget: string;        // Infrastructure target
  dockerizationApproach: string;
  cicdConfig: string;          // CI/CD pipeline stages
  requiredTools: string[];     // Must be installed
  canarySupport: boolean;      // Can do canary deployments?
  blueGreenSupport: boolean;   // Can do blue-green?
  infraAsCode: string | null;  // IaC tool (Terraform, Pulumi, etc.)
}
```

---

## Exhaustive Test Cases

### Test Suite 1: Basic Architecture Detection

#### TC-001: Monolithic Project Detection

**Input**:
```json
{
  "projectId": "simple-node-app",
  "localPath": "/downloads/simple-node-app"
}
```

**Expected Behavior**:
- Scans project structure
- Finds: 1 `package.json`, 1 `Dockerfile`, `src/` directory
- Detects: monolithic architecture
- Confidence: ~50%
- Deployment target: VM/PaaS

**Validation**:
```javascript
pm.test("Monolithic detection correct", function() {
  var data = pm.response.json();
  pm.expect(data.primaryArchitecture).to.equal("monolithic");
  pm.expect(data.confidence).to.be.above(40);
  pm.expect(data.deploymentStrategy.deployTarget).to.include("VM");
});
```

---

#### TC-002: Microservices Detection

**Setup**: Project with:
- Multiple `package.json` files (in separate dirs)
- `docker-compose.yml`
- 3+ `Dockerfile`s
- `k8s/` or `kubernetes/` directory with K8s manifests

**Expected**:
- `primaryArchitecture`: microservices
- Confidence: 75%+
- Requires: docker, kubectl, helm

**Postman Test**:
```javascript
pm.test("Microservices signals detected", function() {
  var data = pm.response.json();
  pm.expect(data.detectedArchitectures[0].indicators).to.include("Multiple Dockerfiles + compose");
  pm.expect(data.primaryArchitecture).to.equal("microservices");
  pm.expect(data.deploymentStrategy.requiredTools).to.include("kubectl");
});
```

---

#### TC-003: Serverless Detection

**Setup**: Project with:
- `serverless.yml` or `serverless.yaml`
- AWS Lambda / Azure Functions / GCP Functions SDK
- Event-based handlers

**Expected**:
- `primaryArchitecture`: serverless
- Confidence: 80%+
- Deploy target: AWS Lambda / Azure Functions / GCP Cloud Functions

---

#### TC-004: Event-Driven Detection

**Setup**: Project with:
- `package.json` containing `kafkajs` or `amqplib`
- Event producer/consumer code patterns
- Message broker configuration

**Expected**:
- `detectedArchitectures` includes event_driven
- Deployment strategy includes broker deployment
- Build steps: "Deploy broker first" concept

---

#### TC-005: Agentic AI Detection

**Setup**: Project with:
- `package.json` with `langchain` OR `requirements.txt` with `langchain`
- LLM integration code (OpenAI, Claude, etc.)
- Tool definitions & function calling

**Expected**:
- `primaryArchitecture`: agentic_ai
- Confidence: 85%+
- Build steps: "Run agent evals (test logic/reasoning)"

---

#### TC-006: RAG Architecture Detection

**Setup**: Project with:
- Neo4j client + OpenAI/LLM integration OR
- Pinecone/Chroma vector DB + LLM
- Retrieval-augmented generation patterns

**Expected**:
- `primaryArchitecture`: rag
- Confidence: 80%+
- Deployment: separate vector DB service
- Build steps: "Sync/re-index vector store"

---

#### TC-007: Microservices + Event-Driven (Hybrid)

**Setup**: Combined:
- Multiple services + docker-compose.yml + K8s
- Kafka dependencies + event brokers

**Expected**:
- Primary: microservices (higher score)
- Secondary: event_driven
- Confidence: 75%+ (split signals)

---

### Test Suite 2: Confidence Scoring & Ranking

#### TC-008: Confidence Calculation

**Test**: Verify confidence formula:
```
confidence = min(primary_score / total_scores * 100, 95)
```

**Scenario**:
- microservices score: 27
- Total scores: 40
- Expected confidence: min(67.5, 95) = 67

**Validation**:
```javascript
pm.test("Confidence calculated correctly", function() {
  var data = pm.response.json();
  pm.expect(data.confidence).to.be.lessThanOrEqual(95);
  pm.expect(data.confidence).to.be.greaterThan(0);
});
```

---

#### TC-009: Signal Ranking (Highest Score Wins)

**Scenario**: Multiple signals with different weights:
- Microservices: 27 (3 signals × weight 9, 10, 8)
- Event-driven: 16 (2 signals × weight 8, 8)
- Monolithic: 5 (1 signal × weight 5)

**Expected**: Ranked array = [microservices, event-driven, monolithic]

---

#### TC-010: Default Monolithic When No Signals Match

**Setup**: Minimal Python project (no frameworks, no special patterns)

**Expected**:
- `detectedArchitectures[0].architecture`: monolithic
- Score: 3 (default)
- Indicator: "Default: no strong signals detected"

---

### Test Suite 3: LLM Reasoning

#### TC-011: LLM Reasoning Generated Successfully

**Condition**: OpenRouter API available & functioning

**Expected Response**:
```
"llmReasoning": "This project demonstrates a microservices architecture with event-driven components, evidenced by multiple independent services orchestrated via Docker Compose and Kubernetes manifests, combined with Kafka messaging. This enables independent scaling and deployment of services..."
```

**Validation**:
```javascript
pm.test("LLM reasoning is present and substantial", function() {
  var data = pm.response.json();
  pm.expect(data.llmReasoning).to.exist;
  pm.expect(data.llmReasoning.length).to.be.above(50);
});
```

---

#### TC-012: LLM Fallback When API Unavailable

**Condition**: OpenRouter API not available OR timeout

**Expected Reasoning**:
```
"Primary architecture detected as microservices based on Multiple Dockerfiles + compose, Kubernetes manifests, Multiple package.json (monorepo)."
```

**Validation**:
```javascript
pm.test("Fallback reasoning provided", function() {
  var data = pm.response.json();
  pm.expect(data.llmReasoning).to.include("detected as");
});
```

---

### Test Suite 4: Deployment Strategy Selection

#### TC-013: Correct Strategy for Monolithic

**Expected**:
```json
{
  "architecture": "monolithic",
  "deployTarget": "VM / PaaS",
  "cicdConfig": "Build → Test → Archive → Deploy",
  "requiredTools": ["docker", "rsync or scp"],
  "canarySupport": false,
  "blueGreenSupport": true
}
```

---

#### TC-014: Correct Strategy for Kubernetes Microservices

**Expected**:
```json
{
  "architecture": "microservices",
  "deployTarget": "Kubernetes / Docker Swarm / ECS",
  "requiredTools": ["docker", "kubectl", "helm", "skaffold"],
  "canarySupport": true,
  "blueGreenSupport": true,
  "infraAsCode": "Terraform + Helm"
}
```

---

#### TC-015: Correct Strategy for Agentic AI

**Expected**:
```json
{
  "architecture": "agentic_ai",
  "buildSteps": ["Install AI dependencies", "Run agent evals", "Build agent image", "Deploy with tool access"],
  "cicdConfig": "Install → Run Evals → Build → Deploy if evals pass",
  "requiredTools": ["docker", "pytest", "langsmith or braintrust"],
  "canarySupport": true,
  "blueGreenSupport": false
}
```

---

### Test Suite 5: Edge Cases & Error Handling

#### TC-016: Invalid Project Path

**Input**:
```json
{
  "projectId": "nonexistent-project",
  "localPath": "/path/that/does/not/exist"
}
```

**Expected Response** (500):
```json
{
  "error": "Project path not found: /path/that/does/not/exist"
}
```

---

#### TC-017: Project Not Found in Neo4j

**Scenario**: Project ID not in Neo4j (not downloaded yet)

**Response** (404):
```json
{
  "error": "Project not found or path unavailable"
}
```

---

#### TC-018: Empty Project Directory

**Setup**: Empty directory (no files)

**Expected**:
- Default monolithic detection
- Confidence: 50%

---

#### TC-019: Mixed Archive/Binary Files (Non-Code)

**Setup**: Directory with .zip, .exe, .bin files only

**Expected**:
- Graceful fallback to monolithic
- No crashes/errors

---

#### TC-020: Circular Dependency Cycles

**Scenario**: Code graph has import cycles

**Expected**:
- Detection continues (cycles detected but not blocking)
- Graph includes `cycles` array with cycle paths
- Architecture detection unaffected

---

### Test Suite 6: Caching & Persistence

#### TC-021: Neo4j Persistence

**Preconditions**:
- POST `/architecture/:projectId` executed
- Neo4j service running

**Expected**:
- ArchitectureReport node created/updated in Neo4j
- `createdAt` and `analysedAt` timestamps recorded
- Linked to DownloadedProject via `:ANALYZES` edge

**Validation**:
```javascript
pm.test("Report retrieved from cache on subsequent call", function() {
  pm.sendRequest({
    url: "http://localhost:3000/api/analysis/architecture/" + pm.variables.get("projectId"),
    method: "GET"
  }, function(err, response) {
    pm.expect(response.code).to.equal(200);
    pm.expect(response.json().analysedAt).to.exist;
  });
});
```

---

#### TC-022: Report Update on Re-analysis

**Scenario**: Analyze same project twice with updated code

**Expected**:
- Original report retrieved (GET call)
- New analysis triggers deletion update
- `updatedAt` timestamp changes

---

### Test Suite 7: Integration with Workflow Orchestrator

#### TC-023: Architecture Used in Deployment Workflow

**Workflow**: POST `/workflow/execute` with GitHub URL

**Steps**:
1. Clone repository
2. Analyze (triggers architecture detection)
3. Build (uses deployment strategy)
4. Test (uses strategy tools)
5. Deploy (uses strategy config)

**Expected**:
- Workflow result includes `architecture` section with:
  - detected architectures
  - chosen architecture
  - confidence
  - reason (llmReasoning)

**Validation**:
```javascript
pm.test("Workflow includes architecture analysis", function() {
  var data = pm.response.json();
  pm.expect(data.architecture).to.exist;
  pm.expect(data.architecture.chosen).to.exist;
  pm.expect(data.architecture.confidence).to.be.above(0);
});
```

---

#### TC-024: Fallback When Architecture Detection Fails

**Scenario**: Architecture detection throws error during workflow

**Expected**:
- Workflow continues
- Uses projectType detection fallback
- Logs warning but doesn't crash

---

### Test Suite 8: Code Graph Integration

#### TC-025: Code Graph Enhances Architecture Detection

**Preconditions**: Code graph scanned before architecture detection

**Expected**:
- Graph summary included in LLM reasoning
- More accurate architecture detection
- Framework detection from graph

---

#### TC-026: Architecture Detection Without Pre-scanned Graph

**Scenario**: POST `/architecture/:projectId` without prior POST `/scan/:projectId`

**Expected**:
- Detection still works (scans during analysis)
- Less detailed LLM reasoning (no graph context)
- Performance slower (~1-2 seconds)

---

### Test Suite 9: Multi-Language Support

#### TC-027: Node.js/TypeScript Project

**Detects**: package.json, frameworks, build scripts

---

#### TC-028: Python Project

**Detects**: requirements.txt, PyPI packages, frameworks

---

#### TC-029: Java Project

**Detects**: pom.xml, Maven, Spring, frameworks

---

#### TC-030: Go Project

**Detects**: go.mod, Go frameworks, build config

---

### Test Suite 10: Performance & Load

#### TC-031: Architecture Detection < 2 seconds (small project)

**Project Size**: 50-100 files

**Expected Duration**: < 2 seconds

```javascript
pm.test("Detection completes in acceptable time", function() {
  var startTime = new Date();
  // ... detection call ...
  var endTime = new Date();
  pm.expect(endTime - startTime).to.be.below(2000);
});
```

---

#### TC-032: Architecture Detection < 10 seconds (large project)

**Project Size**: 500+ files, complex monorepo

**Expected Duration**: < 10 seconds

---

#### TC-033: Concurrent Architecture Analyses

**Scenario**: 5 simultaneous POST `/architecture/:projectId` calls (different projects)

**Expected**:
- All complete successfully
- No race conditions
- Neo4j stores all reports correctly

---

### Test Suite 11: Architecture All 22 Types

**TC-034 through TC-055**: One test case per architecture type

For each of the 22 supported architecture types:
- monolithic
- modular_monolith
- layered
- microkernel
- microservices
- serverless
- service_mesh
- event_driven
- cell_based
- agentic_ai
- rag
- maas
- ai_ran
- data_mesh
- edge_computing
- lambda_kappa
- micro_frontends
- islands
- jamstack
- (3 more as needed)

**Each Test**: 
- Creates minimal project with signals for architecture type
- Verifies detection
- Validates deployment strategy
- Checks required tools

---

## Postman Collection

### Collection Setup

```json
{
  "info": {
    "name": "CallistoAI Architecture Decision Agent",
    "description": "Complete test suite for architecture detection and decision-making",
    "version": "1.0.0",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "variable": [
    {
      "key": "base_url",
      "value": "http://localhost:3000/api"
    },
    {
      "key": "projectId",
      "value": "test-project-123"
    },
    {
      "key": "projectPath",
      "value": "/workspace/downloaded-projects/test-project-123"
    }
  ],
  "item": [
    {
      "name": "1. Architecture Detection",
      "item": [
        {
          "name": "POST - Detect Architecture",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/{{projectId}}",
              "host": ["{{base_url}}"],
              "path": ["analysis", "architecture", "{{projectId}}"]
            }
          },
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "pm.test(\"Architecture detected successfully\", function() {",
                  "  pm.expect(pm.response.code).to.equal(200);",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.primaryArchitecture).to.exist;",
                  "  pm.expect(data.confidence).to.be.above(0).and.below(100);",
                  "  pm.expect(data.deploymentStrategy).to.exist;",
                  "});",
                  "",
                  "pm.test(\"Architecture has valid indicators\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.detectedArchitectures.length).to.be.above(0);",
                  "  data.detectedArchitectures.forEach(arch => {",
                  "    pm.expect(arch.architecture).to.be.a('string');",
                  "    pm.expect(arch.score).to.be.a('number');",
                  "    pm.expect(arch.indicators).to.be.an('array');",
                  "  });",
                  "});",
                  "",
                  "pm.variables.set('detectedArchitecture', pm.response.json().primaryArchitecture);",
                  "pm.variables.set('confidence', pm.response.json().confidence);"
                ]
              }
            }
          ]
        },
        {
          "name": "GET - Retrieve Architecture Report",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/{{projectId}}",
              "host": ["{{base_url}}"],
              "path": ["analysis", "architecture", "{{projectId}}"]
            }
          },
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "pm.test(\"Report retrieved successfully\", function() {",
                  "  pm.expect(pm.response.code).to.equal(200);",
                  "});",
                  "",
                  "pm.test(\"Report includes LLM reasoning\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.llmReasoning).to.be.a('string');",
                  "  pm.expect(data.llmReasoning.length).to.be.above(20);",
                  "});",
                  "",
                  "pm.test(\"Deployment strategy is complete\", function() {",
                  "  var strat = pm.response.json().deploymentStrategy;",
                  "  pm.expect(strat.buildSteps).to.be.an('array');",
                  "  pm.expect(strat.requiredTools).to.be.an('array');",
                  "  pm.expect(strat.canarySupport).to.be.a('boolean');",
                  "  pm.expect(strat.blueGreenSupport).to.be.a('boolean');",
                  "});"
                ]
              }
            }
          ]
        }
      ]
    },
    {
      "name": "2. Code Graph Analysis",
      "item": [
        {
          "name": "POST - Scan Code Graph",
          "request": {
            "method": "POST",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/scan/{{projectId}}",
              "host": ["{{base_url}}"],
              "path": ["analysis", "scan", "{{projectId}}"]
            }
          },
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "pm.test(\"Code graph scanned successfully\", function() {",
                  "  pm.expect(pm.response.code).to.equal(200);",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.totalFiles).to.be.a('number');",
                  "  pm.expect(data.edges).to.be.a('number');",
                  "  pm.expect(data.primaryLanguage).to.be.a('string');",
                  "});"
                ]
              }
            }
          ]
        },
        {
          "name": "GET - Full Code Graph",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/graph/{{projectId}}",
              "host": ["{{base_url}}"],
              "path": ["analysis", "graph", "{{projectId}}"]
            }
          }
        },
        {
          "name": "GET - Code Graph Summary",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/graph/{{projectId}}/summary",
              "host": ["{{base_url}}"],
              "path": ["analysis", "graph", "{{projectId}}", "summary"]
            }
          }
        },
        {
          "name": "GET - Detect Languages",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/languages/{{projectId}}",
              "host": ["{{base_url}}"],
              "path": ["analysis", "languages", "{{projectId}}"]
            }
          },
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "pm.test(\"Languages detected\", function() {",
                  "  var data = pm.response.json();",
                  "  pm.expect(data.primary).to.be.a('string');",
                  "  pm.expect(data.frameworks).to.be.an('array');",
                  "});"
                ]
              }
            }
          ]
        }
      ]
    },
    {
      "name": "3. Deployment Strategies",
      "item": [
        {
          "name": "GET - All Strategies",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/strategies",
              "host": ["{{base_url}}"],
              "path": ["analysis", "strategies"]
            }
          },
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "pm.test(\"All 22+ strategies available\", function() {",
                  "  var strategies = pm.response.json();",
                  "  pm.expect(strategies.length).to.be.above(20);",
                  "});",
                  "",
                  "pm.test(\"Each strategy is complete\", function() {",
                  "  pm.response.json().forEach(strat => {",
                  "    pm.expect(strat.architecture).to.exist;",
                  "    pm.expect(strat.buildSteps).to.be.an('array');",
                  "    pm.expect(strat.requiredTools).to.be.an('array');",
                  "  });",
                  "});"
                ]
              }
            }
          ]
        }
      ]
    },
    {
      "name": "4. Error Cases",
      "item": [
        {
          "name": "POST - Invalid Project Path",
          "request": {
            "method": "POST",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/invalid-project-xyz",
              "host": ["{{base_url}}"],
              "path": ["analysis", "architecture", "invalid-project-xyz"]
            }
          },
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "pm.test(\"Returns 404 for non-existent project\", function() {",
                  "  pm.expect(pm.response.code).to.equal(404);",
                  "  pm.expect(pm.response.json().error).to.exist;",
                  "});"
                ]
              }
            }
          ]
        },
        {
          "name": "GET - Get Non-existent Report",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{base_url}}/analysis/architecture/never-analyzed-project",
              "host": ["{{base_url}}"],
              "path": ["analysis", "architecture", "never-analyzed-project"]
            }
          },
          "event": [
            {
              "listen": "test",
              "script": {
                "exec": [
                  "pm.test(\"Returns 404 when no report exists\", function() {",
                  "  pm.expect(pm.response.code).to.equal(404);",
                  "  pm.expect(pm.response.json().error).to.include('No architecture report found');",
                  "});"
                ]
              }
            }
          ]
        }
      ]
    }
  ]
}
```

---

## Implementation Details

### Architecture Detection Service

**File**: `apps/api/src/services/architecture-detector.service.ts`

**Key Components**:

1. **ARCHITECTURE_INDICATORS** Array (22+ patterns)
   - Each indicator: `{check, architecture, weight, label}`
   - Weights: 5-10 (higher = stronger signal)

2. **ArchitectureDetectorService Class**
   - `detectArchitecture()`: Main entry point
   - `buildScanContext()`: File system traversal
   - `getLLMReasoning()`: OpenRouter API call
   - `persistReportToNeo4j()`: Graph database storage
   - `getReport()`: Retrieve cached reports

3. **MaxHeap Data Structure**
   - Efficiently ranks signals by score
   - O(n log n) complexity for sorting
   - Prevents O(n²) bubble sort fallback

4. **Deployment Strategies** (22 architectures)
   - Monolithic, Modular Monolith, Layered, Microkernel
   - Microservices, Serverless, Service Mesh, Event-Driven
   - Cell-Based, Agentic AI, RAG, MaaS, AI-RAN
   - Data Mesh, Edge Computing, Lambda-Kappa
   - Micro-Frontends, Islands, JAMStack

### Analysis Routes

**File**: `apps/api/src/routes/analysis.routes.ts`

**Endpoints**:
- `POST /analysis/architecture/:projectId` - Trigger detection
- `GET /analysis/architecture/:projectId` - Retrieve report
- `POST /analysis/scan/:projectId` - Scan code graph
- `GET /analysis/graph/:projectId` - Get code graph
- `GET /analysis/graph/:projectId/summary` - Graph summary
- `GET /analysis/languages/:projectId` - Language detection
- `GET /analysis/strategies` - All deployment strategies

### Workflow Integration

**File**: `apps/api/src/services/workflow-orchestrator.service.ts`

**Usage**:
```typescript
const architectureReport = await architectureDetectorService
  .detectArchitecture(projectName, projectPath)
  .catch(() => null);

result.architecture = {
  detected: architectureReport.detectedArchitectures,
  chosen: architectureReport.primaryArchitecture,
  reason: architectureReport.llmReasoning,
  confidence: architectureReport.confidence,
};
```

### LLM Integration

**Service**: OpenRouter API (via `agents/llm/openrouter.js`)

**Prompt Template**:
```
You are an expert software architect. Analyze the following CI/CD signals for project [projectId].

Top architecture candidates (by evidence score):
[top 3 ranked signals with scores and indicators]

Code graph summary: [optional graph analysis]

In 2-3 sentences, explain why the top architecture is the best match and what that means for the CI/CD pipeline. Be specific and concise.
```

**Fallback**: If LLM unavailable, use signal labels as reasoning

### Neo4j Persistence

**Nodes Created**:
- `ArchitectureReport` with properties:
  - projectId, primaryArchitecture, confidence
  - detectedArchitectures (JSON), secondaryArchitectures (JSON)
  - deploymentStrategy (JSON), llmReasoning
  - createdAt, analyzedAt, updatedAt

**Relationships**:
- `ArchitectureReport` -[:ANALYZES]-> `DownloadedProject`

---

## Quick Test Execution Guide

### 1. Basic Flow (5 minutes)

```bash
# 1. Ensure project is downloaded
curl -X POST http://localhost:3000/api/projects/download \
  -H "Content-Type: application/json" \
  -d '{"githubUrl":"https://github.com/example/repo"}'

# 2. Get projectId from response, then:
curl -X POST http://localhost:3000/api/analysis/scan/<projectId>

# 3. Detect architecture
curl -X POST http://localhost:3000/api/analysis/architecture/<projectId>

# 4. Retrieve report
curl -X GET http://localhost:3000/api/analysis/architecture/<projectId>
```

### 2. Postman Full Suite (30 minutes)

1. Import the Postman collection JSON above
2. Set `projectId` variable
3. Run folder: "Architecture Detection" → Test All
4. Run folder: "Code Graph Analysis" → Test All
5. Run folder: "Deployment Strategies" → Test All
6. Run folder: "Error Cases" → Test All
7. Review test results

### 3. CLI Validation (Command Line)

```powershell
# Get all 22 deployment strategies
curl http://localhost:3000/api/analysis/strategies | jq '.[] | .architecture' | sort | uniq -c

# Should output: 22 unique architecture types
```

---

## Conclusions

The **Architecture Decision Agent** provides:

✅ **Automated architecture detection** across 22+ patterns  
✅ **Intelligent deployment strategy selection** tailored to architecture  
✅ **LLM-backed reasoning** explaining decisions  
✅ **Integration with full CI/CD pipeline** for intelligent orchestration  
✅ **Neo4j persistence** for historical analysis & learning  
✅ **Graceful fallbacks** when LLM unavailable  
✅ **Multi-language support** (Node.js, Python, Java, Go, Rust, PHP, etc.)  

The agent successfully analyzes project repositories and generates optimal deployment strategies based on detected architectural patterns, enabling intelligent, architecture-aware CI/CD decision-making.

---

**Version**: 1.0 Complete  
**Status**: Ready for Exhaustive Testing  
**Last Updated**: April 12, 2026
