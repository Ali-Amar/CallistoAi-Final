# Architecture Decision Agent - Test Execution Examples & Real Scenarios

**Version**: 1.0  
**Date**: April 12, 2026  
**Purpose**: Hands-on examples and real test execution scenarios with curl commands and expected outputs

---

## 🚀 Quick Start - Real Test Execution

### Prerequisites Checklist

- [ ] CallistoAI API running (`npm start` in `apps/api`)
- [ ] Neo4j service running (Docker or local)
- [ ] Kafka service running (optional, for workflow tests)
- [ ] Project downloaded/cloned via `/projects/download` endpoint
- [ ] Postman installed or curl/PowerShell available

### Environment Setup

```bash
# Set environment variables for easy reference
export API_URL="http://localhost:3000/api"
export PROJECT_ID="my-microservices-app"

# Or in PowerShell:
$API_URL = "http://localhost:3000/api"
$PROJECT_ID = "my-microservices-app"
```

---

## 📋 Test Scenario 1: Microservices Project Detection

### Background
You have a Node.js microservices project with:
- 5 separate services in `/services` directory
- Docker Compose orchestration
- Kubernetes manifests
- Kafka event streaming
- Multiple `package.json` files

### Step-by-Step Execution

#### 1. Download/Clone Project

```bash
curl -X POST http://localhost:3000/api/projects/download \
  -H "Content-Type: application/json" \
  -d '{
    "githubUrl": "https://github.com/example/microservices-app",
    "branch": "main"
  }'
```

**Expected Response**:
```json
{
  "projectId": "my-microservices-app",
  "localPath": "/workspace/downloaded-projects/my-microservices-app",
  "status": "success",
  "message": "Project cloned successfully"
}
```

#### 2. Scan Code Graph (Optional but Recommended)

```bash
curl -X POST http://localhost:3000/api/analysis/scan/my-microservices-app
```

**Expected Response** (200 OK):
```json
{
  "projectId": "my-microservices-app",
  "totalFiles": 342,
  "edges": 567,
  "cycles": 1,
  "primaryLanguage": "TypeScript",
  "frameworks": [
    "Express.js",
    "NestJS",
    "GraphQL",
    "React",
    "Kafka"
  ],
  "buildOrderLength": 28,
  "scannedAt": "2026-04-12T11:45:00.000Z"
}
```

#### 3. Detect Architecture

```bash
curl -X POST http://localhost:3000/api/analysis/architecture/my-microservices-app \
  -H "Content-Type: application/json"
```

**Expected Response** (200 OK):
```json
{
  "projectId": "my-microservices-app",
  "detectedArchitectures": [
    {
      "architecture": "microservices",
      "score": 27,
      "indicators": [
        "Multiple Dockerfiles + compose",
        "Kubernetes manifests",
        "Multiple package.json (monorepo)",
        "services/ directory with multiple services"
      ]
    },
    {
      "architecture": "event_driven",
      "score": 16,
      "indicators": [
        "Kafka client dependency (kafkajs)",
        "Event producer/consumer patterns"
      ]
    },
    {
      "architecture": "service_mesh",
      "score": 8,
      "indicators": [
        "Istio configuration files"
      ]
    }
  ],
  "primaryArchitecture": "microservices",
  "confidence": 79,
  "llmReasoning": "This project demonstrates a robust microservices architecture with multiple independent services orchestrated via Docker Compose and Kubernetes. The presence of Kafka integration indicates an event-driven messaging layer for inter-service communication. The Istio configuration suggests service mesh deployment for traffic management. This architecture enables independent scaling and deployment of services while maintaining loose coupling through event-driven patterns.",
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
  "analysedAt": "2026-04-12T11:45:30.000Z"
}
```

#### 4. Retrieve Report from Cache (subsequent calls)

```bash
curl -X GET http://localhost:3000/api/analysis/architecture/my-microservices-app
```

**Expected Response** (200 OK): Same as above (cached)

---

## 📋 Test Scenario 2: Agentic AI Application Detection

### Background
You have a Python AI agent application with:
- LangChain framework integration
- OpenAI LLM integration
- Tool definitions and function calling
- Agent state management

### Execution

#### 1. Detect Architecture

```bash
curl -X POST http://localhost:3000/api/analysis/architecture/ai-agent-app
```

**Expected Response** (200 OK):
```json
{
  "projectId": "ai-agent-app",
  "detectedArchitectures": [
    {
      "architecture": "agentic_ai",
      "score": 18,
      "indicators": [
        "LangChain agent framework",
        "OpenAI function calling",
        "Tool definitions with Zod schemas"
      ]
    },
    {
      "architecture": "rag",
      "score": 12,
      "indicators": [
        "Neo4j + OpenAI integration (GraphRAG)"
      ]
    },
    {
      "architecture": "monolithic",
      "score": 5,
      "indicators": [
        "Single package.json, single Dockerfile"
      ]
    }
  ],
  "primaryArchitecture": "agentic_ai",
  "confidence": 85,
  "llmReasoning": "This project is built on LangChain with OpenAI function calling, indicating an agentic AI architecture. The presence of tool definitions and agent state management suggests a sophisticated multi-step reasoning system. While it includes RAG capabilities (Neo4j + embeddings), the primary pattern is agent-based task execution with tool use. Deployment should include evaluation testing (evals) before promotion to catch reasoning errors.",
  "deploymentStrategy": {
    "architecture": "agentic_ai",
    "description": "AI Agent systems — deploy and run 'Evaluations' (AI unit tests) before promotion.",
    "buildSteps": [
      "Install AI dependencies",
      "Run agent evals (test logic/reasoning)",
      "Build agent image",
      "Deploy with tool access"
    ],
    "deployTarget": "Container / Serverless / Cloud VM",
    "dockerizationApproach": "Agent image with tool binaries and LLM API keys",
    "cicdConfig": "Install → Run Evals → Build → Deploy if evals pass",
    "requiredTools": [
      "docker",
      "pytest",
      "langsmith or braintrust"
    ],
    "canarySupport": true,
    "blueGreenSupport": false,
    "infraAsCode": "Pulumi"
  },
  "secondaryArchitectures": [
    "rag",
    "monolithic"
  ],
  "analysedAt": "2026-04-12T12:00:00.000Z"
}
```

#### 2. Verify Deployment Strategy

```bash
curl -X GET http://localhost:3000/api/analysis/strategies | jq '.[] | select(.architecture == "agentic_ai")'
```

**Expected Output**:
```json
{
  "architecture": "agentic_ai",
  "description": "AI Agent systems — deploy and run 'Evaluations' (AI unit tests) before promotion.",
  "buildSteps": [
    "Install AI dependencies",
    "Run agent evals (test logic/reasoning)",
    "Build agent image",
    "Deploy with tool access"
  ],
  "deployTarget": "Container / Serverless / Cloud VM",
  "dockerizationApproach": "Agent image with tool binaries and LLM API keys",
  "cicdConfig": "Install → Run Evals → Build → Deploy if evals pass",
  "requiredTools": [
    "docker",
    "pytest",
    "langsmith or braintrust"
  ],
  "canarySupport": true,
  "blueGreenSupport": false,
  "infraAsCode": "Pulumi"
}
```

---

## 📋 Test Scenario 3: Serverless Application

### Background
AWS Lambda/Serverless project with:
- `serverless.yml` configuration
- AWS Lambda functions
- CloudFormation templates
- Event-driven handlers

### Execution

```bash
curl -X POST http://localhost:3000/api/analysis/architecture/serverless-app
```

**Expected Response** (200 OK):
```json
{
  "projectId": "serverless-app",
  "primaryArchitecture": "serverless",
  "confidence": 92,
  "detectedArchitectures": [
    {
      "architecture": "serverless",
      "score": 34,
      "indicators": [
        "serverless.yml detected",
        "AWS SAM template",
        "AWS Lambda function handlers"
      ]
    }
  ],
  "llmReasoning": "This is a serverless-first application with AWS Lambda as the primary compute target. The serverless.yml configuration and SAM templates indicate a mature serverless deployment pattern. Build and deployment are simplified to function bundling and direct push to Lambda.",
  "deploymentStrategy": {
    "architecture": "serverless",
    "buildSteps": [
      "Install deps",
      "Bundle function code (webpack/esbuild)",
      "Run unit tests",
      "Deploy via CLI (serverless/SAM/CDK)"
    ],
    "deployTarget": "AWS Lambda / Azure Functions / GCP Cloud Functions",
    "cicdConfig": "Bundle → Test → Deploy functions → Smoke test",
    "requiredTools": [
      "serverless framework",
      "aws-cli",
      "sam-cli"
    ],
    "canarySupport": true,
    "blueGreenSupport": true,
    "infraAsCode": "AWS CDK / Terraform"
  }
}
```

---

## 📋 Test Scenario 4: Error Handling - Project Not Found

### Execution

```bash
curl -X POST http://localhost:3000/api/analysis/architecture/nonexistent-project-abc123
```

**Expected Response** (404 Not Found):
```json
{
  "error": "Project not found or path unavailable"
}
```

### Validation

```bash
# Check response code
curl -w "\nHTTP Status: %{http_code}\n" \
  -X POST http://localhost:3000/api/analysis/architecture/nonexistent-project-abc123
```

**Expected**:
```
HTTP Status: 404
```

---

## 📋 Test Scenario 5: Language Detection

### Execution

```bash
curl -X GET http://localhost:3000/api/analysis/languages/my-project
```

**Expected Response** (200 OK):
```json
{
  "projectId": "my-project",
  "primary": "TypeScript",
  "languages": {
    "TypeScript": 65,
    "JavaScript": 20,
    "JSON": 10,
    "YAML": 5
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

## 📋 Test Scenario 6: Code Graph Full Export

### Execution

```bash
curl -X GET http://localhost:3000/api/analysis/graph/my-project > code-graph.json
```

**Expected File Content**:
```json
{
  "projectId": "my-project",
  "totalFiles": 156,
  "totalDependencies": 342,
  "languageProfile": {
    "primary": "TypeScript",
    "distribution": {
      "TypeScript": 0.65,
      "JavaScript": 0.20,
      "JSON": 0.10,
      "YAML": 0.05
    },
    "frameworks": [
      "Express.js",
      "React",
      "GraphQL"
    ]
  },
  "cycles": [
    {
      "nodes": [
        "src/services/auth.service.ts",
        "src/services/user.service.ts",
        "src/services/auth.service.ts"
      ],
      "severity": "warning"
    }
  ],
  "buildOrder": [
    "src/utils/logger.ts",
    "src/utils/helpers.ts",
    "src/config/index.ts",
    "src/services/base.service.ts",
    "src/services/auth.service.ts",
    ...
  ],
  "imports": [
    {
      "source": "src/index.ts",
      "target": "src/app.ts",
      "type": "import"
    },
    ...
  ]
}
```

---

## 📋 Test Scenario 7: Reference All 22 Strategies

### Execution

```powershell
# PowerShell: Get all strategy architecture types
$url = "http://localhost:3000/api/analysis/strategies"
$strategies = Invoke-RestMethod -Uri $url -Method Get
$strategies | ForEach-Object { Write-Host $_.architecture }
```

### Expected Output (All 22 Types)

```
monolithic
modular_monolith
layered
microkernel
microservices
serverless
service_mesh
event_driven
cell_based
agentic_ai
rag
maas
ai_ran
data_mesh
edge_computing
lambda_kappa
micro_frontends
islands
jamstack
[+ 3 more]
```

---

## 🧪 Performance Testing

### Test 1: Detection Speed (Small Project - 50 files)

```bash
time curl -X POST http://localhost:3000/api/analysis/architecture/small-project
```

**Expected**: < 2 seconds

### Test 2: Detection Speed (Large Project - 500+ files)

```bash
time curl -X POST http://localhost:3000/api/analysis/architecture/large-enterprise-app
```

**Expected**: < 10 seconds

### Test 3: Concurrent Requests (5 simultaneous)

```bash
# PowerShell
1..5 | ForEach-Object {
  Start-Job -ScriptBlock {
    curl -X POST http://localhost:3000/api/analysis/architecture/project-$_
  }
} | Wait-Job
```

**Expected**: All succeed, no race conditions

---

## 🔄 Workflow Integration Test

### Full Deployment Workflow with Architecture Analysis

```bash
curl -X POST http://localhost:3000/api/workflow/execute-sync \
  -H "Content-Type: application/json" \
  -d '{
    "githubUrl": "https://github.com/example/my-app",
    "branch": "main",
    "environment": "staging",
    "skipTests": false,
    "deployTarget": "docker"
  }'
```

**Expected Response Includes Architecture Section**:
```json
{
  "success": true,
  "workflowId": "wf-550e8400-e29b-41d4-a716-446655440000",
  "steps": [
    {
      "type": "clone",
      "status": "completed"
    },
    {
      "type": "analyze",
      "status": "completed",
      "output": {
        "architecture": {
          "detected": [
            {
              "architecture": "microservices",
              "score": 27,
              "indicators": [...]
            }
          ],
          "chosen": "microservices",
          "reason": "This project demonstrates a microservices architecture...",
          "confidence": 85
        }
      }
    },
    {
      "type": "build",
      "status": "completed"
    }
  ],
  "architecture": {
    "detected": [...],
    "chosen": "microservices",
    "confidence": 85
  }
}
```

---

## 📊 Test Result Summary Template

Use this template to document your test execution:

```markdown
## Test Execution Summary - [DATE]

**Tester**: [Name]
**Environment**: [localhost/staging/production]
**API Version**: [version]

### Results

| Endpoint | Status | Time | Notes |
|----------|--------|------|-------|
| POST /analysis/architecture/:projectId | ✅ PASS | 2.3s | Microservices detected correctly |
| GET /analysis/architecture/:projectId | ✅ PASS | <1s | Cached report retrieved |
| POST /analysis/scan/:projectId | ✅ PASS | 3.1s | Code graph scanned |
| GET /analysis/graph/:projectId | ✅ PASS | <1s | Full graph retrieved |
| GET /analysis/languages/:projectId | ✅ PASS | <1s | Languages detected |
| GET /analysis/strategies | ✅ PASS | <1s | All 22 strategies available |
| Error: 404 handling | ✅ PASS | <1s | Properly returns 404 |
| Integration: Workflow | ✅ PASS | 15s | Architecture included in workflow |

### Overall Result: ✅ ALL TESTS PASSED

### Notes
- LLM reasoning generation working correctly
- Neo4j persistence confirmed
- No performance issues detected
- Ready for production deployment
```

---

## 🔍 Debugging & Troubleshooting

### Enable Debug Logging

```bash
# Set environment variable
export DEBUG=callisto:*

# Or in PowerShell
$env:DEBUG = "callisto:*"

# Restart API
npm start
```

### Check Neo4j Connection

```bash
curl -X GET http://localhost:7474/db/neo4j/transaction
```

**Expected**: Neo4j returns valid transaction handle (no 401 errors)

### Verify OpenRouter LLM Connection

```bash
# Check if OpenRouter API key is set
echo $OPENROUTER_API_KEY

# Test LLM call separately
curl -X POST https://openrouter.ai/api/v1/chat/completions \
  -H "Authorization: Bearer $OPENROUTER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"anthropic/claude-3.5-sonnet","messages":[{"role":"user","content":"test"}]}'
```

### Check Project Path Resolution

```bash
# Query Neo4j for project path
curl -X POST http://localhost:7687/db/neo4j/execute \
  -H "Content-Type: application/json" \
  -d '{
    "statement": "MATCH (p:DownloadedProject {id: \"my-project\"}) RETURN p.localPath"
  }'
```

---

## 📈 Success Criteria

Your implementation is **successful** when:

✅ All 7 core endpoints return correct responses  
✅ All 22 deployment strategy types are available  
✅ Architecture detection accuracy > 80%  
✅ Response times < 3 seconds (small projects)  
✅ Neo4j persistence working (reports callable via GET)  
✅ LLM reasoning provided (or fallback works)  
✅ Error handling returns appropriate HTTP status codes  
✅ Integration with workflow orchestrator works  
✅ No race conditions with concurrent requests  
✅ Multi-language support confirmed  

---

**Ready to Test!** 🚀

Run any of the above scenarios and verify the expected outputs. Document results using the summary template provided.
