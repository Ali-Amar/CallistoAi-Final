# CallistoAI Sandbox Environment - Complete API Test Collection

**Version**: 1.0  
**Date**: April 12, 2026  
**Purpose**: Comprehensive API testing guide for the sandboxed CallistoAI environment  
**Target**: Local and Docker-based sandbox verification

---

## 📋 Table of Contents

1. [Environment Setup](#environment-setup)
2. [Global Configuration](#global-configuration)
3. [API Collections by Module](#api-collections-by-module)
4. [Test Execution Guide](#test-execution-guide)
5. [Postman Collection JSON](#postman-collection-json)

---

## Environment Setup

### Prerequisites

- Docker Desktop running (for sandboxed environment)
- Postman installed (or any REST client)
- curl/PowerShell for CLI testing
- Network accessibility to localhost:3000 (API), localhost:3001 (Gateway), localhost:3002 (MCP)

### Starting the Sandbox

```powershell
# Navigate to project root
cd e:\CallistoAI-projects\Callisto-MVP

# Start sandbox with build
powershell -ExecutionPolicy Bypass -File ./scripts/sandbox-verify.ps1 -Action up -Build

# Verify sandbox is running
powershell -ExecutionPolicy Bypass -File ./scripts/sandbox-verify.ps1 -Action verify

# Stop sandbox
powershell -ExecutionPolicy Bypass -File ./scripts/sandbox-verify.ps1 -Action down
```

### Environment Variables

Create a `.env` file in the project root or use these in Postman:

```env
# Sandbox Endpoints
API_HOST=http://localhost:3000
API_BASE_URL=http://localhost:3000/api
GATEWAY_URL=http://localhost:3001
MCP_SERVER_URL=http://localhost:3002

# Authentication (if enabled)
JWT_SECRET=your-jwt-secret-key
API_KEY=sandbox-api-key

# System Configuration
ENVIRONMENT=sandbox
NODE_ENV=development
DEBUG=callisto:*

# Docker Configuration
SANDBOX_DOCKER_IMAGE=node:20-alpine
SANDBOX_CONTAINER_NETWORK_MODE=none
SANDBOX_MAX_TIMEOUT_MS=120000

# Database/Cache
NEO4J_URI=bolt://neo4j:7687
REDIS_URL=redis://redis:6379
KAFKA_BROKERS=kafka:9092

# LLM Configuration
OPENROUTER_API_KEY=your-api-key-here
OPENROUTER_MODEL=anthropic/claude-3.5-sonnet
```

---

## Global Configuration

### Postman Collection Variables

In Postman, create these variables at Collection level:

```json
{
  "base_url": "http://localhost:3000/api",
  "api_host": "http://localhost:3000",
  "gateway_url": "http://localhost:3001",
  "mcp_url": "http://localhost:3002",
  "auth_token": "",
  "session_id": "",
  "task_id": "",
  "service_name": "sample-service",
  "project_id": "test-project-123",
  "github_url": "https://github.com/example/repo"
}
```

### Common Headers

All requests should include:

```
Content-Type: application/json
Accept: application/json
User-Agent: Postman/10.0 (Sandbox Testing)
```

For authenticated endpoints:

```
Authorization: Bearer {{auth_token}}
```

---

# API Collections by Module

## 1. Health & Status Endpoints

### 1.1 Basic Health Check

**Description**: Check if API is alive and services are available

```http
GET /api/health
```

**Response (200 OK)**:
```json
{
  "status": "healthy",
  "timestamp": "2026-04-12T10:30:00.000Z",
  "services": {
    "kafka": true,
    "redis": true
  },
  "uptime": 3600,
  "memory": {
    "rss": 102400000,
    "heapTotal": 51200000,
    "heapUsed": 25600000,
    "external": 1024000
  }
}
```

**Postman Test**:
```javascript
pm.test("Status is healthy", function () {
  var jsonData = pm.response.json();
  pm.expect(jsonData.status).to.be.oneOf(["healthy", "degraded"]);
  pm.expect(jsonData.services).to.have.property("kafka");
  pm.expect(jsonData.services).to.have.property("redis");
});
```

---

### 1.2 Readiness Probe

**Description**: Check if API is ready to accept traffic

```http
GET /api/health/ready
```

**Response (200 OK)**:
```json
{
  "ready": true
}
```

**Response (503 Service Unavailable)**: 
```json
{
  "ready": false
}
```

---

### 1.3 Liveness Probe

**Description**: Check if API container is still running

```http
GET /api/health/live
```

**Response (200 OK)**:
```json
{
  "alive": true
}
```

---

## 2. Sandbox Verification Endpoints

### 2.1 Get Sandbox Configuration

**Description**: Retrieve sandbox environment configuration

```http
GET /api/sandbox/config
```

**Response (200 OK)**:
```json
{
  "image": "node:20-alpine",
  "networkMode": "none",
  "maxTimeoutMs": 120000,
  "workspaceRoot": "/workspace"
}
```

---

### 2.2 Run Safety Check

**Description**: Perform sandbox security and isolation checks

```http
POST /api/sandbox/safety-check
Content-Type: application/json
```

**Request Body**:
```json
{}
```

**Response (200 OK)**:
```json
{
  "success": true,
  "checks": [
    {
      "name": "docker_daemon",
      "status": "passed",
      "duration": 150
    },
    {
      "name": "isolation_enforcement",
      "status": "passed",
      "duration": 100
    },
    {
      "name": "resource_limits",
      "status": "passed",
      "duration": 80
    }
  ],
  "summary": {
    "total": 3,
    "passed": 3,
    "failed": 0,
    "duration": 330
  }
}
```

**Postman Test**:
```javascript
pm.test("All safety checks passed", function () {
  var jsonData = pm.response.json();
  pm.expect(jsonData.success).to.equal(true);
  pm.expect(jsonData.summary.failed).to.equal(0);
  pm.expect(jsonData.summary.passed).to.equal(jsonData.summary.total);
});
```

---

### 2.3 Verify Sandbox Execution

**Description**: Execute a command in isolated sandbox container

```http
POST /api/sandbox/verify
Content-Type: application/json
```

**Request Body** (Simple):
```json
{
  "command": "node -v",
  "timeoutMs": 5000
}
```

**Request Body** (Advanced):
```json
{
  "command": "npm list --depth=0",
  "timeoutMs": 30000,
  "image": "node:20-alpine",
  "networkMode": "none",
  "workspaceRoot": "/workspace",
  "readOnlyMount": true,
  "env": {
    "NODE_ENV": "test"
  }
}
```

**Response (200 OK)**:
```json
{
  "success": true,
  "command": "node -v",
  "output": "v20.10.0\n",
  "exitCode": 0,
  "duration": 890,
  "isolationLevel": "high"
}
```

**Response (400 Bad Request - Command Not Allowed)**:
```json
{
  "success": false,
  "error": "Command 'rm' is not in the allowlist",
  "command": "rm -rf /",
  "allowedCommands": ["node", "npm", "echo", "cat", "ls"]
}
```

---

## 3. Build Orchestration Endpoints

### 3.1 Trigger a Build

**Description**: Queue a new build using the AI Build Agent

```http
POST /api/builds
Content-Type: application/json
```

**Request Body** (Minimal):
```json
{
  "serviceName": "sample-service",
  "environment": "development"
}
```

**Request Body** (Complete):
```json
{
  "serviceName": "api-gateway",
  "commitHash": "abc1234def567",
  "environment": "staging",
  "parameters": {
    "buildType": "docker",
    "registry": "gcr.io/my-project"
  },
  "requestedBy": "user@example.com"
}
```

**Response (201 Created - Build Started)**:
```json
{
  "status": "queued",
  "taskId": "build-550e8400-e29b-41d4-a716-446655440000",
  "buildTask": {
    "id": "build-550e8400-e29b-41d4-a716-446655440000",
    "serviceName": "api-gateway",
    "commitHash": "abc1234def567",
    "environment": "staging",
    "createdAt": "2026-04-12T10:30:00Z"
  },
  "analysis": {
    "shouldBuild": true,
    "reason": "Code changes detected, dependencies updated",
    "priority": "high",
    "cacheHit": false,
    "estimatedDuration": 450
  },
  "messages": [
    "Analyzing build requirements...",
    "Checking cache status...",
    "Build decision: EXECUTE (confidence: 95%)",
    "Build task queued for execution"
  ]
}
```

**Response (200 OK - Build Skipped)**:
```json
{
  "status": "skipped",
  "reason": "Build already exists in cache for commit abc1234def567",
  "cacheHit": true,
  "messages": [
    "Analyzing build requirements...",
    "Cache hit found",
    "Build decision: SKIP (confidence: 98%)"
  ]
}
```

**Postman Test**:
```javascript
pm.test("Build triggered successfully", function () {
  var jsonData = pm.response.json();
  pm.expect(jsonData.status).to.be.oneOf(["queued", "skipped"]);
  if (jsonData.taskId) {
    pm.collectionVariables.set("task_id", jsonData.taskId);
  }
});
```

---

### 3.2 Get Build Status

**Description**: Check the status of a queued or running build

```http
GET /api/builds/status/{{task_id}}
```

**Response (200 OK)**:
```json
{
  "taskId": "build-550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "serviceName": "api-gateway",
  "environment": "staging",
  "startedAt": "2026-04-12T10:30:15Z",
  "completedAt": "2026-04-12T10:38:00Z",
  "duration": 465000,
  "result": {
    "success": true,
    "outputSize": 2048000,
    "artifactHash": "sha256:def567abc1234",
    "registry": "gcr.io/my-project/api-gateway:staging-abc1234"
  },
  "logs": {
    "url": "https://logs.example.com/build/550e8400-e29b-41d4-a716-446655440000",
    "lines": 450
  }
}
```

**Response (404 Not Found)**:
```json
{
  "error": "Build status not found",
  "taskId": "invalid-task-id",
  "message": "Build may still be queued or taskId is invalid"
}
```

---

### 3.3 Batch Build Trigger

**Description**: Trigger multiple builds in one request

```http
POST /api/builds/batch
Content-Type: application/json
```

**Request Body**:
```json
{
  "builds": [
    {
      "serviceName": "api-gateway",
      "commitHash": "abc1234",
      "environment": "development"
    },
    {
      "serviceName": "auth-service",
      "commitHash": "def5678",
      "environment": "staging"
    },
    {
      "serviceName": "data-processor",
      "environment": "production"
    }
  ]
}
```

**Response (200 OK)**:
```json
{
  "totalBuilds": 3,
  "queued": 2,
  "skipped": 1,
  "results": [
    {
      "serviceName": "api-gateway",
      "status": "queued",
      "taskId": "build-550e8400-e29b-41d4-a716-446655440000"
    },
    {
      "serviceName": "auth-service",
      "status": "queued",
      "taskId": "build-660e8400-e29b-41d4-a716-446655440001"
    },
    {
      "serviceName": "data-processor",
      "status": "skipped",
      "reason": "Recently built"
    }
  ]
}
```

---

## 4. Test Execution Endpoints

### 4.1 Trigger Tests

**Description**: Queue test execution using the AI Test Agent

```http
POST /api/tests
Content-Type: application/json
```

**Request Body** (Minimal):
```json
{
  "serviceName": "api-gateway",
  "testType": "unit",
  "environment": "development"
}
```

**Request Body** (Complete):
```json
{
  "serviceName": "api-gateway",
  "testType": "integration",
  "environment": "staging",
  "commitHash": "abc1234def567",
  "testSuite": "api-tests",
  "parameters": {
    "parallel": true,
    "timeout": 3600,
    "coverage": true
  },
  "requestedBy": "user@example.com"
}
```

**Valid testType values**: `unit`, `integration`, `e2e`, `performance`, `security`

**Response (201 Created)**:
```json
{
  "status": "queued",
  "taskId": "test-550e8400-e29b-41d4-a716-446655440000",
  "serviceName": "api-gateway",
  "testType": "integration",
  "environment": "staging",
  "priority": "high",
  "riskLevel": "medium",
  "estimatedDuration": 600,
  "messages": [
    "Analyzing test requirements...",
    "Checking test cache...",
    "Test decision: EXECUTE (confidence: 92%)",
    "Test task queued for execution"
  ]
}
```

**Response (200 OK - Tests Skipped)**:
```json
{
  "status": "skipped",
  "reason": "Tests passed in previous run (within cache TTL)",
  "priority": "normal",
  "riskLevel": "low",
  "messages": [
    "Analyzing test requirements...",
    "Cache hit found for tests",
    "Test decision: SKIP (confidence: 95%)"
  ]
}
```

---

### 4.2 Get Test Status

**Description**: Check test execution status

```http
GET /api/tests/{{task_id}}
```

**Response (200 OK)**:
```json
{
  "taskId": "test-550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "serviceName": "api-gateway",
  "testType": "integration",
  "startedAt": "2026-04-12T10:35:00Z",
  "completedAt": "2026-04-12T10:45:30Z",
  "duration": 630000,
  "result": {
    "passed": 245,
    "failed": 3,
    "skipped": 12,
    "totalTests": 260,
    "successRate": 94.2,
    "coverage": {
      "statements": 87.5,
      "branches": 82.3,
      "functions": 90.1,
      "lines": 87.8
    }
  }
}
```

**Response (404 Not Found)**:
```json
{
  "error": "Test task not found",
  "taskId": "invalid-task-id"
}
```

---

## 5. Deployment Endpoints

### 5.1 Trigger Deployment

**Description**: Queue a deployment using the AI Deploy Agent

```http
POST /api/deploy
Content-Type: application/json
```

**Request Body** (Minimal):
```json
{
  "serviceName": "api-gateway",
  "version": "1.5.0",
  "environment": "staging",
  "deployTarget": "cloud-run"
}
```

**Request Body** (Complete Kubernetes)**:
```json
{
  "serviceName": "api-gateway",
  "version": "1.5.0",
  "environment": "production",
  "deployTarget": "kubernetes",
  "region": "us-central1",
  "replicas": 3,
  "parameters": {
    "namespace": "production",
    "maxSurge": 1,
    "maxUnavailable": 0
  },
  "requestedBy": "user@example.com"
}
```

**Request Body** (Complete Docker)**:
```json
{
  "serviceName": "auth-service",
  "version": "2.1.0",
  "environment": "staging",
  "deployTarget": "docker-compose",
  "platform": "docker-compose",
  "replicas": 2,
  "parameters": {
    "registry": "gcr.io/my-project",
    "pullPolicy": "Always",
    "restartPolicy": "unless-stopped"
  }
}
```

**Response (201 Created - Deployment Queued)**:
```json
{
  "status": "queued",
  "taskId": "deploy-550e8400-e29b-41d4-a716-446655440000",
  "serviceName": "api-gateway",
  "version": "1.5.0",
  "environment": "staging",
  "deployTarget": "cloud-run",
  "priority": "normal",
  "riskLevel": "low",
  "estimatedDuration": 300,
  "rollbackPlan": {
    "automatic": true,
    "rollbackVersion": "1.4.5",
    "rollbackTrigger": "health_check_failure"
  },
  "messages": [
    "Analyzing deployment requirements...",
    "Checking deployment safety...",
    "Risk assessment: LOW (confidence: 98%)",
    "Deployment task queued for execution"
  ]
}
```

**Response (200 OK - Pending Approval)**:
```json
{
  "status": "pending_approval",
  "taskId": "deploy-550e8400-e29b-41d4-a716-446655440000",
  "serviceName": "api-gateway",
  "version": "1.5.0",
  "environment": "production",
  "deployTarget": "cloud-run",
  "riskLevel": "high",
  "rollbackPlan": {
    "automatic": false,
    "rollbackVersion": "1.4.5",
    "manualApprovalRequired": true
  },
  "message": "Production deployment requires approval",
  "messages": [
    "Analyzing deployment requirements...",
    "Risk assessment: HIGH (breaking changes detected)",
    "Approval required for production deployment"
  ]
}
```

**Response (200 OK - Skipped)**:
```json
{
  "status": "skipped",
  "reason": "Version 1.5.0 already deployed to staging",
  "priority": "normal",
  "riskLevel": "none"
}
```

---

### 5.2 Get Deployment Status

**Description**: Check deployment status

```http
GET /api/deploy/{{task_id}}
```

**Response (200 OK)**:
```json
{
  "taskId": "deploy-550e8400-e29b-41d4-a716-446655440000",
  "status": "completed",
  "serviceName": "api-gateway",
  "version": "1.5.0",
  "environment": "staging",
  "startedAt": "2026-04-12T11:00:00Z",
  "completedAt": "2026-04-12T11:05:30Z",
  "duration": 330000,
  "result": {
    "success": true,
    "replicas": {
      "desired": 2,
      "updated": 2,
      "ready": 2
    },
    "endpoints": [
      "https://api-gateway-staging.example.com"
    ],
    "healthChecks": {
      "liveness": "passing",
      "readiness": "passing"
    }
  }
}
```

---

### 5.3 Approve Deployment

**Description**: Approve a pending production deployment

```http
POST /api/deploy/{{task_id}}/approve
Content-Type: application/json
```

**Request Body**:
```json
{
  "approvedBy": "user@example.com",
  "comments": "Reviewed changes, deployment approved"
}
```

**Response (200 OK)**:
```json
{
  "taskId": "deploy-550e8400-e29b-41d4-a716-446655440000",
  "status": "approved",
  "message": "Deployment approved and queued for execution",
  "approvedBy": "user@example.com",
  "approvedAt": "2026-04-12T11:15:00Z",
  "estimatedDeploymentTime": "2026-04-12T11:20:00Z"
}
```

---

## 6. Workflow Orchestration Endpoints

### 6.1 Execute Workflow (SSE Streaming)

**Description**: Execute a complete deployment workflow with real-time streaming updates

```http
POST /api/workflow/execute
Content-Type: application/json
```

**Request Body** (Minimal)**:
```json
{
  "githubUrl": "https://github.com/example/my-app",
  "environment": "staging"
}
```

**Request Body** (Complete)**:
```json
{
  "githubUrl": "https://github.com/myorg/api-service",
  "branch": "main",
  "environment": "production",
  "skipTests": false,
  "deployTarget": "kubernetes",
  "namespace": "production",
  "replicaCount": 3,
  "servicePort": 8080,
  "imageTag": "v1.5.0",
  "applyKubernetesManifests": true,
  "waitForRollout": true,
  "autoCreateNamespace": false,
  "integrationIds": ["gcp-prod", "docker-registry"],
  "documentationUrls": [
    "https://gcloud.google.com/docs/cloud-run"
  ],
  "cloudProjectId": "my-gcp-project",
  "cloudRegion": "us-central1",
  "customDomain": "api.example.com",
  "provisioningFormat": "terraform",
  "credentials": {
    "github": "github-token-or-key-id",
    "docker": "docker-registry-secret-id",
    "kubernetes": "kubeconfig-secret-id",
    "gcp": "gcp-credentials-secret-id"
  }
}
```

**Response (Server-Sent Events)**:

```
data: {"type":"workflow:starting","message":"Starting workflow..."}

data: {"type":"workflow:started","workflowId":"wf-550e8400-e29b-41d4-a716-446655440000","timestamp":"2026-04-12T11:20:00Z"}

data: {"type":"step:started","step":"clone","message":"Cloning repository...","timestamp":"2026-04-12T11:20:05Z"}

data: {"type":"step:completed","step":"clone","duration":5000,"output":"Repository cloned to /workspace/my-app","timestamp":"2026-04-12T11:20:10Z"}

data: {"type":"step:started","step":"analyze","message":"Analyzing project structure...","timestamp":"2026-04-12T11:20:10Z"}

data: {"type":"step:completed","step":"analyze","duration":8000,"output":"Detected: Node.js backend, React frontend","timestamp":"2026-04-12T11:20:18Z"}

data: {"type":"step:started","step":"build","message":"Building application...","timestamp":"2026-04-12T11:20:18Z"}

data: {"type":"step:completed","step":"build","duration":95000,"output":"Build successful, image: gcr.io/my-project/api-service:v1.5.0","timestamp":"2026-04-12T11:21:53Z"}

data: {"type":"step:started","step":"test","message":"Running test suite...","timestamp":"2026-04-12T11:21:53Z"}

data: {"type":"step:completed","step":"test","duration":45000,"output":"Tests passed: 320/320","timestamp":"2026-04-12T11:22:38Z"}

data: {"type":"step:started","step":"deploy","message":"Preparing deployment...","timestamp":"2026-04-12T11:22:38Z"}

data: {"type":"step:completed","step":"deploy","duration":30000,"output":"Deployed to Kubernetes, endpoint: https://api.example.com","timestamp":"2026-04-12T11:23:08Z"}

data: {"type":"workflow:completed","result":{"success":true,"workflowId":"wf-550e8400-e29b-41d4-a716-446655440000","pipelineId":"pipe-123456","duration":180000,"steps":{"clone":{"status":"completed","duration":5000},"analyze":{"status":"completed","duration":8000},"build":{"status":"completed","duration":95000},"test":{"status":"completed","duration":45000},"deploy":{"status":"completed","duration":30000}},"deploymentUrl":"https://api.example.com","rollbackSteps":[{"action":"revert_deployment","version":"v1.4.5"}]}}
```

---

### 6.2 Execute Workflow (Synchronous)

**Description**: Execute workflow and wait for completion (long timeout)

```http
POST /api/workflow/execute-sync
Content-Type: application/json
```

**Request Body**: (Same as SSE version)

**Response (200 OK)**:
```json
{
  "success": true,
  "workflowId": "wf-550e8400-e29b-41d4-a716-446655440000",
  "pipelineId": "pipe-123456",
  "duration": 180000,
  "steps": {
    "clone": {
      "status": "completed",
      "duration": 5000,
      "output": "Repository cloned"
    },
    "analyze": {
      "status": "completed",
      "duration": 8000,
      "output": "Detected: Node.js backend"
    },
    "build": {
      "status": "completed",
      "duration": 95000,
      "output": "Image: gcr.io/my-project/api-service:v1.5.0"
    },
    "test": {
      "status": "completed",
      "duration": 45000,
      "output": "Tests passed: 320/320"
    },
    "deploy": {
      "status": "completed",
      "duration": 30000,
      "output": "Deployed successfully"
    }
  },
  "deploymentUrl": "https://api.example.com",
  "rollbackSteps": [
    {
      "action": "revert_deployment",
      "version": "v1.4.5"
    }
  ]
}
```

---

### 6.3 Workflow Preflight Check

**Description**: Validate workflow configuration before execution

```http
POST /api/workflow/preflight
Content-Type: application/json
```

**Request Body**:
```json
{
  "githubUrl": "https://github.com/example/my-app",
  "environment": "production"
}
```

**Response (200 OK)**:
```json
{
  "canProceed": true,
  "warnings": [
    "Large repository size (2.5 GB), build may take longer"
  ],
  "validation": {
    "githubUrl": "valid",
    "environment": "valid",
    "accessibility": "reachable",
    "repository": {
      "exists": true,
      "isPublic": false,
      "size": 2500,
      "language": "TypeScript",
      "hasDockerfile": true,
      "hasK8sManifests": true
    }
  },
  "requiredCredentials": [
    "github_token",
    "docker_registry",
    "kubernetes_config"
  ]
}
```

---

## 7. Agent & Orchestration Endpoints

### 7.1 Chat with Agent

**Description**: Natural language chat with the AI agent

```http
POST /api/agent/chat
Content-Type: application/json
```

**Request Body**:
```json
{
  "message": "Can you help me deploy the API service to production?",
  "systemPrompt": "You are a DevOps expert. Provide brief, actionable advice."
}
```

**Response (200 OK)**:
```json
{
  "response": "I'd be happy to help with that! To deploy to production, I recommend: 1) Run pre-deployment tests, 2) Create a deployment manifest, 3) Use the /api/deploy endpoint with environment set to 'production'. Would you like me to help with any specific step?",
  "timestamp": "2026-04-12T11:30:00Z"
}
```

**Fallback Response (If LLM unavailable)**:
```json
{
  "response": "To trigger a build, you can use: `callisto build trigger [projectId]`. I can help you with build management, status checking, and logs.",
  "timestamp": "2026-04-12T11:30:00Z"
}
```

---

### 7.2 Analyze Build Scenario

**Description**: Get AI analysis of a build scenario

```http
POST /api/agent/analyze
Content-Type: application/json
```

**Request Body**:
```json
{
  "serviceName": "api-gateway",
  "commitHash": "abc1234def567",
  "environment": "production",
  "context": "Multiple dependency updates and code refactoring"
}
```

**Response (200 OK)**:
```json
{
  "serviceName": "api-gateway",
  "commitHash": "abc1234def567",
  "environment": "production",
  "analysis": "## Risk Assessment: MEDIUM\n\n**Potential Risks:**\n- Dependency updates may have breaking changes\n- Refactoring could introduce regressions\n\n**Recommendations:**\n1. Run comprehensive test suite (unit + integration + e2e)\n2. Deploy to staging first with smoke tests\n3. Implement canary deployment (10% traffic)\n4. Monitor error rates and latency closely\n5. Have rollback plan ready\n\n**Estimated Duration:** 15-20 minutes\n\n**Suggested Notification:** Alert team 10 minutes before deployment",
  "timestamp": "2026-04-12T11:30:00Z"
}
```

---

### 7.3 Parse Intent

**Description**: Parse natural language intent for automation

```http
POST /api/agent/parse-intent
Content-Type: application/json
```

**Request Body**:
```json
{
  "query": "Deploy the auth-service version 2.1.0 to production with 3 replicas"
}
```

**Response (200 OK)**:
```json
{
  "intent": "deploy",
  "confidence": 0.98,
  "extracted": {
    "serviceName": "auth-service",
    "version": "2.1.0",
    "environment": "production",
    "replicas": 3
  },
  "action": {
    "endpoint": "POST /api/deploy",
    "payload": {
      "serviceName": "auth-service",
      "version": "2.1.0",
      "environment": "production",
      "deployTarget": "kubernetes",
      "replicaCount": 3
    }
  }
}
```

---

### 7.4 List Service Agents

**Description**: Get available service agents for execution

```http
GET /api/agent/service-agents
```

**Response (200 OK)**:
```json
{
  "success": true,
  "agents": [
    {
      "id": "build-optimizer",
      "name": "Build Optimizer",
      "description": "Optimizes build process and reduces build time",
      "capabilities": ["analyze_build", "recommend_optimizations", "parallel_builds"],
      "status": "active",
      "version": "1.2.3"
    },
    {
      "id": "test-prioritizer",
      "name": "Test Prioritizer",
      "description": "Intelligently prioritizes test execution",
      "capabilities": ["prioritize_tests", "predict_failures", "parallel_execution"],
      "status": "active",
      "version": "1.1.0"
    },
    {
      "id": "deploy-safety-checker",
      "name": "Deploy Safety Checker",
      "description": "Ensures safe deployments with risk assessment",
      "capabilities": ["assess_risk", "validate_manifests", "detect_conflicts"],
      "status": "active",
      "version": "1.3.5"
    },
    {
      "id": "documentation-reader",
      "name": "Documentation Reader",
      "description": "Reads and synthesizes cloud provider documentation",
      "capabilities": ["search_docs", "extract_procedures", "generate_iac"],
      "status": "active",
      "version": "2.0.1"
    },
    {
      "id": "integrations-agent",
      "name": "Integrations Agent",
      "description": "Manages cloud provider integrations",
      "capabilities": ["create_integration", "test_connection", "configure_iac"],
      "status": "active",
      "version": "1.5.0"
    }
  ],
  "totalAgents": 5,
  "activeAgents": 5
}
```

---

### 7.5 Execute Service Agent

**Description**: Execute a specific service agent with parameters

```http
POST /api/agent/service-agents/execute
Content-Type: application/json
```

**Request Body** (Documentation Reader)**:
```json
{
  "agentId": "documentation-reader",
  "action": "search_docs",
  "parameters": {
    "provider": "gcp",
    "query": "How do I deploy Node.js to Cloud Run",
    "format": "terraform"
  }
}
```

**Request Body** (Build Optimizer)**:
```json
{
  "agentId": "build-optimizer",
  "action": "analyze_build",
  "parameters": {
    "serviceName": "api-gateway",
    "currentBuildTime": 450,
    "targetBuildTime": 300
  }
}
```

**Response (200 OK)**:
```json
{
  "success": true,
  "agentId": "documentation-reader",
  "action": "search_docs",
  "result": {
    "documentation": "To deploy Node.js to Cloud Run:\n1. Build Docker image with Dockerfile\n2. Push to registry (gcr.io/my-project/app:v1.0.0)\n3. Deploy using gcloud run deploy command\n4. Set environment variables\n5. Configure IAM permissions\n6. Set up custom domain (optional)",
    "recommendedFormat": "terraform",
    "terraformTemplate": "resource \"google_cloud_run_service\" \"app\" { ... }",
    "estimatedCost": "$0.40 per month (free tier: 180,000 vCPU-seconds/month)"
  },
  "executionTime": 3500
}
```

---

## 8. Chat & Session Endpoints

### 8.1 Create Chat Session

**Description**: Create a new chat session for a project

```http
POST /api/chat/sessions
Content-Type: application/json
```

**Request Body**:
```json
{
  "projectId": "my-api-gateway",
  "projectName": "API Gateway Service"
}
```

**Response (201 Created)**:
```json
{
  "sessionId": "session-550e8400-e29b-41d4-a716-446655440000",
  "projectId": "my-api-gateway",
  "projectName": "API Gateway Service",
  "createdAt": "2026-04-12T11:35:00Z",
  "userId": "anonymous",
  "status": "active"
}
```

---

### 8.2 List Chat Sessions

**Description**: List all chat sessions for the user

```http
GET /api/chat/sessions
```

**Response (200 OK)**:
```json
{
  "sessions": [
    {
      "sessionId": "session-550e8400-e29b-41d4-a716-446655440000",
      "projectId": "my-api-gateway",
      "projectName": "API Gateway Service",
      "createdAt": "2026-04-12T11:35:00Z",
      "lastActivity": "2026-04-12T12:00:00Z",
      "messageCount": 15,
      "status": "active"
    }
  ]
}
```

---

### 8.3 Get Session History

**Description**: Get chat message history for a session

```http
GET /api/chat/sessions/{{session_id}}/history?limit=20
```

**Response (200 OK)**:
```json
{
  "sessionId": "session-550e8400-e29b-41d4-a716-446655440000",
  "history": [
    {
      "id": "msg-1",
      "role": "user",
      "content": "Can you deploy the API to staging?",
      "timestamp": "2026-04-12T11:35:15Z"
    },
    {
      "id": "msg-2",
      "role": "assistant",
      "content": "I can help with that. Let me trigger the deployment...",
      "timestamp": "2026-04-12T11:35:20Z"
    },
    {
      "id": "msg-3",
      "role": "assistant",
      "content": "Deployment task queued: deploy-550e8400",
      "timestamp": "2026-04-12T11:35:25Z"
    }
  ]
}
```

---

### 8.4 Get Filtered Pipeline Logs

**Description**: Get high-signal filtered logs for LLM context

```http
GET /api/chat/sessions/{{session_id}}/filtered-logs?limit=30&sources=neo4j,sqlite
```

**Query Parameters**:
- `limit`: Maximum logs to return (default: 30, max: 100)
- `sinceMinutes`: Only logs from last N minutes
- `statuses`: Comma-separated filter (e.g., `failed,running`)
- `eventTypes`: Comma-separated filter (e.g., `step:started,step:completed`)
- `sources`: Comma-separated (neo4j, sqlite)

**Response (200 OK)**:
```json
{
  "sessionId": "session-550e8400-e29b-41d4-a716-446655440000",
  "count": 8,
  "filteredLogs": [
    {
      "id": "log-1",
      "timestamp": "2026-04-12T11:20:05Z",
      "source": "neo4j",
      "eventType": "step:started",
      "status": "running",
      "stepName": "clone",
      "message": "Started cloning repository",
      "details": {}
    },
    {
      "id": "log-2",
      "timestamp": "2026-04-12T11:20:10Z",
      "source": "neo4j",
      "eventType": "step:completed",
      "status": "completed",
      "stepName": "clone",
      "message": "Repository cloned successfully",
      "duration": 5000,
      "details": {}
    },
    {
      "id": "log-3",
      "timestamp": "2026-04-12T11:20:18Z",
      "source": "sqlite",
      "eventType": "step:completed",
      "status": "completed",
      "stepName": "analyze",
      "message": "Project analyzed: Node.js backend detected",
      "details": {
        "language": "TypeScript",
        "framework": "Express"
      }
    }
  ]
}
```

---

## 9. Dependency & Graph Analysis

### 9.1 Get All Services

**Description**: Get list of all services with dependencies

```http
GET /api/dependencies/services
```

**Response (200 OK)**:
```json
{
  "services": [
    {
      "name": "api-gateway",
      "type": "service",
      "status": "active",
      "version": "1.5.0",
      "dependencies": ["auth-service", "data-processor"],
      "dependents": ["ui-frontend"]
    },
    {
      "name": "auth-service",
      "type": "service",
      "status": "active",
      "version": "2.1.0",
      "dependencies": ["user-db"],
      "dependents": ["api-gateway"]
    }
  ]
}
```

---

### 9.2 Get Service Details

**Description**: Get detailed information about a specific service

```http
GET /api/dependencies/services/api-gateway
```

**Response (200 OK)**:
```json
{
  "name": "api-gateway",
  "description": "Entry point for all API requests",
  "type": "service",
  "status": "active",
  "version": "1.5.0",
  "language": "TypeScript",
  "framework": "Express",
  "dependencies": [
    {
      "name": "auth-service",
      "type": "internal",
      "version": "^2.0.0",
      "required": true
    },
    {
      "name": "data-processor",
      "type": "internal",
      "version": "^1.8.0",
      "required": true
    }
  ],
  "dependents": [
    {
      "name": "ui-frontend",
      "type": "external",
      "version": "v1.0.0"
    }
  ],
  "lastUpdated": "2026-04-12T10:00:00Z"
}
```

---

### 9.3 Find Circular Dependencies

**Description**: Detect circular dependencies in the service graph

```http
GET /api/dependencies/circular
```

**Response (200 OK - No Issues)**:
```json
{
  "circularDependencies": [],
  "message": "No circular dependencies found"
}
```

**Response (200 OK - Issues Found)**:
```json
{
  "circularDependencies": [
    {
      "cycle": ["service-a", "service-b", "service-a"],
      "severity": "high",
      "recommendation": "Refactor to create a shared interface module"
    }
  ],
  "message": "Found 1 circular dependency"
}
```

---

### 9.4 Get Full Graph

**Description**: Get complete service dependency graph

```http
GET /api/graph/full
```

**Response (200 OK)**:
```json
{
  "nodes": [
    {
      "id": "node_1",
      "label": "api-gateway",
      "type": "Service",
      "properties": {
        "version": "1.5.0",
        "status": "active"
      }
    },
    {
      "id": "node_2",
      "label": "auth-service",
      "type": "Service",
      "properties": {
        "version": "2.1.0",
        "status": "active"
      }
    }
  ],
  "edges": [
    {
      "id": "edge_1",
      "source": "node_1",
      "target": "node_2",
      "label": "DEPENDS_ON",
      "type": "dependency"
    }
  ],
  "metadata": {
    "totalNodes": 8,
    "totalEdges": 12,
    "nodeTypes": {
      "Service": 6,
      "Database": 1,
      "Cache": 1
    },
    "edgeTypes": {
      "DEPENDS_ON": 10,
      "USES": 2
    }
  }
}
```

---

## 10. Terminal & Command Execution

### 10.1 Create Terminal Session

**Description**: Create a new web terminal session

```http
POST /api/terminal/sessions
Content-Type: application/json
```

**Request Body**:
```json
{
  "workingDirectory": "/workspace"
}
```

**Response (201 Created)**:
```json
{
  "success": true,
  "session": {
    "id": "term-session-123",
    "createdAt": "2026-04-12T11:40:00Z",
    "workingDirectory": "/workspace",
    "isActive": true
  }
}
```

---

### 10.2 List Terminal Sessions

**Description**: List all active terminal sessions

```http
GET /api/terminal/sessions
```

**Response (200 OK)**:
```json
{
  "success": true,
  "sessions": [
    {
      "id": "term-session-123",
      "createdAt": "2026-04-12T11:40:00Z",
      "lastActivity": "2026-04-12T11:45:00Z",
      "workingDirectory": "/workspace",
      "isActive": true,
      "commandCount": 5
    }
  ]
}
```

---

### 10.3 Get Terminal Commands

**Description**: Get available CLI commands

```http
GET /api/terminal/commands
```

**Response (200 OK)**:
```json
{
  "success": true,
  "commands": [
    {
      "name": "build",
      "description": "Build a service",
      "usage": "callisto build [serviceName]",
      "examples": ["callisto build api-gateway"]
    },
    {
      "name": "deploy",
      "description": "Deploy a service",
      "usage": "callisto deploy [serviceName]",
      "examples": ["callisto deploy api-gateway --env staging"]
    },
    {
      "name": "test",
      "description": "Run tests",
      "usage": "callisto test [serviceName]",
      "examples": ["callisto test api-gateway --type unit"]
    },
    {
      "name": "status",
      "description": "Check system status",
      "usage": "callisto status",
      "examples": ["callisto status"]
    }
  ]
}
```

---

## 11. Local Configuration

### 11.1 Get Configuration Status

**Description**: Check if local configuration is set up

```http
GET /api/local-config/status
```

**Response (200 OK - Configured)**:
```json
{
  "configured": true,
  "databasePath": "/home/user/.callisto/config.db"
}
```

**Response (200 OK - Not Configured)**:
```json
{
  "configured": false,
  "databasePath": null
}
```

---

### 11.2 Setup Local Configuration

**Description**: Initialize local encrypted configuration

```http
POST /api/local-config/setup
Content-Type: application/json
```

**Request Body**:
```json
{
  "name": "Dev Setup",
  "email": "dev@example.com",
  "password": "SecurePassword123!"
}
```

**Response (201 Created)**:
```json
{
  "message": "Local configuration created successfully.",
  "profile": {
    "name": "Dev Setup",
    "email": "dev@example.com"
  },
  "unlockToken": "unlock_token_abc123def456",
  "configured": true
}
```

---

### 11.3 Load Configuration

**Description**: Unlock and load configuration

```http
POST /api/local-config/load
Content-Type: application/json
```

**Request Body**:
```json
{
  "password": "SecurePassword123!"
}
```

**Response (200 OK)**:
```json
{
  "message": "Configuration loaded successfully.",
  "profile": {
    "name": "Dev Setup",
    "email": "dev@example.com"
  },
  "unlockToken": "new_unlock_token_xyz789",
  "configured": true
}
```

---

## 12. Integration Management

### 12.1 List Integrations

**Description**: List configured integrations

```http
GET /api/integrations?provider=gcp&status=active&limit=20
```

**Response (200 OK)**:
```json
{
  "success": true,
  "integrations": [
    {
      "id": "integration-123",
      "name": "GCP Production",
      "provider": "gcp",
      "type": "api",
      "sourceUrl": "https://gcloud.google.com",
      "status": "active",
      "createdAt": "2026-04-12T10:00:00Z",
      "lastUsed": "2026-04-12T11:30:00Z"
    }
  ],
  "total": 1,
  "limit": 20,
  "offset": 0
}
```

---

### 12.2 Create Integration

**Description**: Create a new cloud provider integration

```http
POST /api/integrations
Content-Type: application/json
Authorization: Bearer {{auth_token}}
```

**Request Body**:
```json
{
  "name": "Google Cloud Production",
  "provider": "gcp",
  "type": "api",
  "sourceUrl": "https://cloud.google.com/docs/apis",
  "description": "Integration for deploying to Google Cloud Platform",
  "config": {
    "projectId": "my-gcp-project",
    "region": "us-central1"
  }
}
```

**Response (201 Created)**:
```json
{
  "success": true,
  "integration": {
    "id": "integration-456",
    "name": "Google Cloud Production",
    "provider": "gcp",
    "type": "api",
    "sourceUrl": "https://cloud.google.com/docs/apis",
    "status": "processing",
    "createdAt": "2026-04-12T11:45:00Z"
  }
}
```

---

## Test Execution Guide

### Running Tests in Postman

1. **Create a new Collection**: Click "New" → "Collection"
2. **Set Variables**:
   - Click "Variables" tab
   - Add all variables from the Global Configuration section
3. **Import Requests**: Use the Postman Collection JSON below

### Safe Testing Order

Follow this order to avoid conflicts:

1. **Health Checks** (verify sandbox is running)
   - GET /health
   - GET /health/ready
   - GET /health/live

2. **Sandbox Verification** (verify isolation)
   - GET /sandbox/config
   - POST /sandbox/safety-check
   - POST /sandbox/verify

3. **Chat & Analysis** (AI testing)
   - POST /agent/chat
   - POST /agent/analyze

4. **Build Operations** (test orchestration)
   - POST /builds (trigger)
   - GET /builds/status/:taskId (check)
   - POST /builds/batch (multiple)

5. **Test Execution** (test agent)
   - POST /tests
   - GET /tests/:taskId

6. **Deployment** (deploy agent)
   - POST /deploy
   - GET /deploy/:taskId
   - POST /deploy/:taskId/approve

7. **Workflows** (end-to-end)
   - POST /workflow/preflight
   - POST /workflow/execute-sync
   - POST /workflow/execute (SSE)

8. **Dependencies & Graph** (analysis)
   - GET /dependencies/services
   - GET /dependencies/circular
   - GET /graph/full

9. **Service Agents** (advanced)
   - GET /agent/service-agents
   - POST /agent/service-agents/execute

10. **Chat Sessions** (context)
    - POST /chat/sessions
    - GET /chat/sessions
    - GET /chat/sessions/:sessionId/filtered-logs

### Performance Expectations

| Endpoint | Typical Response Time | Notes |
|---|---|---|
| Health checks | < 100ms | Should be instant |
| Sandbox verify | 500-2000ms | Depends on image size |
| Build trigger | 100-500ms | AI analysis adds time |
| Build status | < 100ms | Redis lookup |
| Test trigger | 100-500ms | AI analysis |
| Deployment | 200-1000ms | Agent analysis |
| Workflow execute | 5-30 minutes | Full pipeline |
| Graph query | 200-1000ms | Neo4j query |
| List integrations | < 500ms | Database query |

---

## Postman Collection JSON

Save the following as `callisto-sandbox-api.postman_collection.json` and import into Postman:

```json
{
  "info": {
    "name": "CallistoAI Sandbox API Tests",
    "description": "Complete API test collection for CallistoAI sandboxed environment",
    "version": "1.0.0",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "auth": {
    "type": "bearer",
    "bearer": [
      {
        "key": "token",
        "value": "{{auth_token}}",
        "type": "string"
      }
    ]
  },
  "item": [
    {
      "name": "Health & Status",
      "item": [
        {
          "name": "Health Check",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Status is healthy or degraded\", function () {",
                  "  var jsonData = pm.response.json();",
                  "  pm.expect(jsonData.status).to.be.oneOf([\"healthy\", \"degraded\"]);",
                  "});",
                  "",
                  "pm.test(\"Has required service status\", function () {",
                  "  var jsonData = pm.response.json();",
                  "  pm.expect(jsonData.services).to.have.property(\"kafka\");",
                  "  pm.expect(jsonData.services).to.have.property(\"redis\");",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "GET",
            "header": [
              {
                "key": "Accept",
                "value": "application/json"
              }
            ],
            "url": {
              "raw": "{{api_base_url}}/health",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "health"
              ]
            }
          }
        },
        {
          "name": "Readiness Probe",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/health/ready",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "health",
                "ready"
              ]
            }
          }
        },
        {
          "name": "Liveness Probe",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/health/live",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "health",
                "live"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Sandbox Verification",
      "item": [
        {
          "name": "Get Sandbox Config",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/sandbox/config",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "sandbox",
                "config"
              ]
            }
          }
        },
        {
          "name": "Safety Check",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"All safety checks passed\", function () {",
                  "  var jsonData = pm.response.json();",
                  "  pm.expect(jsonData.success).to.equal(true);",
                  "  pm.expect(jsonData.summary.failed).to.equal(0);",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{}"
            },
            "url": {
              "raw": "{{api_base_url}}/sandbox/safety-check",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "sandbox",
                "safety-check"
              ]
            }
          }
        },
        {
          "name": "Verify Command Execution",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"command\": \"node -v\",\n  \"timeoutMs\": 5000\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/sandbox/verify",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "sandbox",
                "verify"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Builds",
      "item": [
        {
          "name": "Trigger Build",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Build has valid status\", function () {",
                  "  var jsonData = pm.response.json();",
                  "  pm.expect(jsonData.status).to.be.oneOf([\"queued\", \"skipped\"]);",
                  "});",
                  "",
                  "if (pm.response.json().taskId) {",
                  "  pm.collectionVariables.set(\"task_id\", pm.response.json().taskId);",
                  "}"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"serviceName\": \"{{service_name}}\",\n  \"environment\": \"development\",\n  \"commitHash\": \"abc1234def567\"\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/builds",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "builds"
              ]
            }
          }
        },
        {
          "name": "Build Status",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/builds/status/{{task_id}}",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "builds",
                "status",
                "{{task_id}}"
              ]
            }
          }
        },
        {
          "name": "Batch Build",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"builds\": [\n    {\n      \"serviceName\": \"api-gateway\",\n      \"environment\": \"development\"\n    },\n    {\n      \"serviceName\": \"auth-service\",\n      \"environment\": \"staging\"\n    }\n  ]\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/builds/batch",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "builds",
                "batch"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Tests",
      "item": [
        {
          "name": "Trigger Tests",
          "event": [
            {
              "listen": "test",
              "script": {
                "type": "text/javascript",
                "exec": [
                  "pm.test(\"Test has valid status\", function () {",
                  "  var jsonData = pm.response.json();",
                  "  pm.expect(jsonData.status).to.be.oneOf([\"queued\", \"skipped\"]);",
                  "});"
                ]
              }
            }
          ],
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"serviceName\": \"{{service_name}}\",\n  \"testType\": \"unit\",\n  \"environment\": \"development\"\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/tests",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "tests"
              ]
            }
          }
        },
        {
          "name": "Test Status",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/tests/{{task_id}}",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "tests",
                "{{task_id}}"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Deploy",
      "item": [
        {
          "name": "Trigger Deploy",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"serviceName\": \"{{service_name}}\",\n  \"version\": \"1.0.0\",\n  \"environment\": \"staging\",\n  \"deployTarget\": \"cloud-run\"\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/deploy",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "deploy"
              ]
            }
          }
        },
        {
          "name": "Deploy Status",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/deploy/{{task_id}}",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "deploy",
                "{{task_id}}"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Workflows",
      "item": [
        {
          "name": "Workflow Preflight",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"githubUrl\": \"{{github_url}}\",\n  \"environment\": \"staging\"\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/workflow/preflight",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "workflow",
                "preflight"
              ]
            }
          }
        },
        {
          "name": "Workflow Execute (Sync)",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"githubUrl\": \"{{github_url}}\",\n  \"environment\": \"development\",\n  \"skipTests\": false,\n  \"deployTarget\": \"docker-compose\"\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/workflow/execute-sync",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "workflow",
                "execute-sync"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Agent Services",
      "item": [
        {
          "name": "Chat",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"message\": \"Can you help me deploy the API service?\"\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/agent/chat",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "agent",
                "chat"
              ]
            }
          }
        },
        {
          "name": "Analyze",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"serviceName\": \"{{service_name}}\",\n  \"commitHash\": \"abc1234def567\",\n  \"environment\": \"production\"\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/agent/analyze",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "agent",
                "analyze"
              ]
            }
          }
        },
        {
          "name": "List Service Agents",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/agent/service-agents",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "agent",
                "service-agents"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Dependencies",
      "item": [
        {
          "name": "Get Services",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/dependencies/services",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "dependencies",
                "services"
              ]
            }
          }
        },
        {
          "name": "Circular Dependencies",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/dependencies/circular",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "dependencies",
                "circular"
              ]
            }
          }
        },
        {
          "name": "Full Graph",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/graph/full",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "graph",
                "full"
              ]
            }
          }
        }
      ]
    },
    {
      "name": "Chat Sessions",
      "item": [
        {
          "name": "Create Session",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "body": {
              "mode": "raw",
              "raw": "{\n  \"projectId\": \"{{project_id}}\",\n  \"projectName\": \"My Project\"\n}"
            },
            "url": {
              "raw": "{{api_base_url}}/chat/sessions",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "chat",
                "sessions"
              ]
            }
          }
        },
        {
          "name": "List Sessions",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/chat/sessions",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "chat",
                "sessions"
              ]
            }
          }
        },
        {
          "name": "Filtered Logs",
          "request": {
            "method": "GET",
            "header": [],
            "url": {
              "raw": "{{api_base_url}}/chat/sessions/{{session_id}}/filtered-logs?limit=30&sources=neo4j,sqlite",
              "host": [
                "{{api_base_url}}"
              ],
              "path": [
                "chat",
                "sessions",
                "{{session_id}}",
                "filtered-logs"
              ],
              "query": [
                {
                  "key": "limit",
                  "value": "30"
                },
                {
                  "key": "sources",
                  "value": "neo4j,sqlite"
                }
              ]
            }
          }
        }
      ]
    }
  ],
  "variable": [
    {
      "key": "base_url",
      "value": "http://localhost:3000/api"
    },
    {
      "key": "api_base_url",
      "value": "http://localhost:3000/api"
    },
    {
      "key": "api_host",
      "value": "http://localhost:3000"
    },
    {
      "key": "auth_token",
      "value": ""
    },
    {
      "key": "session_id",
      "value": ""
    },
    {
      "key": "task_id",
      "value": ""
    },
    {
      "key": "service_name",
      "value": "sample-service"
    },
    {
      "key": "project_id",
      "value": "test-project-123"
    },
    {
      "key": "github_url",
      "value": "https://github.com/example/repo"
    }
  ]
}
```

---

## Summary

This comprehensive API test collection provides:

✅ **30+ API endpoints** fully documented  
✅ **Request/response examples** for each endpoint  
✅ **Postman tests** (assertions) for validation  
✅ **Variable substitution** for easy testing  
✅ **Safe testing order** to avoid conflicts  
✅ **Performance expectations** documented  
✅ **Postman collection JSON** ready to import  

**Use this guide to:**
1. Understand all available APIs
2. Test each endpoint systematically
3. Validate sandbox environment
4. Perform end-to-end testing
5. Generate comprehensive test reports

---

**Last Updated**: April 12, 2026  
**Version**: 1.0 Complete  
**Status**: Ready for Testing
