# CallistoAI — Intelligent Agentic CI/CD Orchestrator

## Overview
**CallistoAI** is an open-source, agentic CI/CD orchestration platform that transforms traditional DevOps pipelines into intelligent, autonomous systems.  
It eliminates static, hardcoded integrations by modeling the entire build–test–deploy ecosystem as a **living graph** and managing all orchestration through **AI agents** capable of reasoning, reacting, and adapting in real time.

---

## Implementation Status (March 2026)

This section reflects the current, verified implementation state in this repository.

### What Is Fully Implemented

| Capability | Status | Notes |
|---|---|---|
| Autonomous workflow execution (`clone -> analyze -> build -> test -> deploy`) | Implemented | API workflow engine executes real local commands and returns per-step outputs. |
| Local Kubernetes deployment path | Implemented | Builds image, generates manifests, applies via `kubectl` when cluster context exists. |
| Kind bootstrap fallback | Implemented | Attempts local cluster setup when `deployTarget=kubernetes`. |
| Degraded mode when Neo4j is unavailable | Implemented | Workflow continues with graph operations best-effort. |
| MCP workflow/deploy tool routing | Implemented | MCP server routes deployment and workflow tools to backend handlers. |
| Tavily-powered doc search and IaC generation APIs | Implemented | Endpoints available for cloud docs lookup and IaC template generation. |
| Chat deploy intent for GitHub URL | Implemented | Chat UI detects deploy intents and triggers `/api/workflow/execute-sync`. |

### What Is Partially Implemented

| Capability | Status | Current Behavior |
|---|---|---|
| GKE deployment intent in chat | Partial | Chat can now tag requests as `gke` and pass project/cluster/zone/doc URL hints to workflow API. |
| GKE docs-guided setup instructions | Partial | Workflow can return PowerShell-ready `gcloud` + `kubectl` setup/deploy command sequence; Tavily insights included when configured. |
| Terraform-based provisioning flow | Partial | Tavily can generate Terraform templates; end-to-end `terraform apply` orchestration is not fully automated yet. |

### Not Fully Automated Yet

1. Full infrastructure provisioning lifecycle (create/update/destroy GKE infra automatically via Terraform from chat).
2. Automatic secure retrieval and injection of GCP credentials for unattended GKE deploys.
3. End-to-end GKE post-deploy health verification as a mandatory success gate.

## Deployment Modes

### 1) Local Kubernetes Mode

Prompt example:

`Deploy https://github.com/owner/repo to kubernetes locally`

Behavior:

1. Clones repo.
2. Detects build context.
3. Builds container image.
4. Generates Kubernetes manifest under `.callisto/`.
5. Applies manifest if local cluster is available.
6. Returns fallback instructions if cluster is not available.

### 2) GKE Guidance Mode

Prompt example:

`Deploy https://github.com/owner/repo to gke project my-proj cluster my-cluster zone us-central1-a using terraform docs https://cloud.google.com/kubernetes-engine/docs`

Behavior:

1. Runs workflow and builds deployment artifacts.
2. Produces `gcloud` + `kubectl` command plan for local PowerShell execution.
3. Optionally enriches instructions from Tavily when `TAVILY_API_KEY` is configured and a docs URL is provided.
4. Applies directly only when CLI prerequisites and GKE coordinates are available.

## APIs for Docs and IaC

These APIs are available in `apps/api`:

1. `POST /api/integrations/search-docs` to search cloud provider docs via Tavily.
2. `POST /api/integrations/generate-iac` to generate IaC templates (Terraform/Pulumi/others) from docs.
3. `POST /api/workflow/execute-sync` to run autonomous deployment workflows.

## Required Environment for Advanced Cloud Flows

1. `TAVILY_API_KEY` for docs retrieval and IaC enrichment.
2. `gcloud` CLI for GKE auth/context automation.
3. `kubectl` for manifest application and rollout checks.
4. `terraform` if provisioning strategy is Terraform.

---

## Core Concept
At its core, CallistoAI introduces a **multi-agent orchestration framework** where each subsystem (build, test, deploy, diagnose, observe) operates as an autonomous AI agent, coordinated by a central **Agent Orchestrator**.  
Instead of predefined pipelines, CallistoAI treats **pipelines as data** stored and reasoned upon in a **graph database** — enabling adaptive, dependency-aware execution.

---

## Architecture Overview

### 1. Agent Orchestrator
The **Agent Orchestrator** is the central intelligence layer.  
It:
- Manages system resources such as **Kafka**, **Redis**, and **Neo4j**.  
- Allocates workloads to specialized agents (BuildAgent, TestAgent, DeployAgent).  
- Performs reasoning on current system state, dependencies, and failures using **GraphRAG** (graph-based retrieval augmented generation).  
- Ensures decisions are logged and auditable through the **Decision Audit Store**.

**Responsibilities:**
- Listen to high-level intents (from chat UI or CLI).
- Query the graph for context (dependencies, history, risk).
- Generate executable plans using LLM-based reasoning.
- Dispatch steps to corresponding worker agents via Kafka events.
- Monitor task progress and adapt dynamically (retry, rollback, reschedule).

---

### 2. Worker Agents
Each major phase of CI/CD is controlled by an **autonomous agent**:

| Agent Name | Function | Description |
|-------------|-----------|-------------|
| **BuildAgent** | Build Orchestration | Listens for `build_task` events, checks Redis for artifact hash to prevent redundant builds, triggers Jenkins build jobs, and publishes status events. |
| **TestAgent** | Validation Layer | Subscribes to `test_task`, retrieves dependency/test data from Neo4j, triggers test workflows, and reports outcomes to the orchestrator. |
| **DeployAgent** | Deployment & Rollback | Executes deployments based on dependency-aware plans. On failure, it can auto-trigger rollback workflows via Jenkins or direct worker commands. |

Each agent communicates via **Kafka** topics (e.g., `build_task`, `deploy_task`, `audit_event`) ensuring complete decoupling and real-time orchestration.

---

### 3. Graph Intelligence Layer (Neo4j)
The **Neo4j Graph Database** models the entire delivery ecosystem:
- Nodes: `Service`, `Repository`, `Environment`, `Deployment`, `Artifact`, `Plan`, `AgentDecision`.
- Relationships: `DEPENDS_ON`, `BUILT_FROM`, `DEPLOYED_TO`, `ROLLBACKS_TO`, `HAS_PLAN`.

This enables:
- Deep dependency introspection.
- Runtime impact analysis (e.g., “What services depend on X?”).
- Risk scoring and intelligent rollout sequencing.
- Full audit trace of system behavior.

**Example Queries:**
```cypher
MATCH (s:Service {name:$service})-[:DEPENDS_ON*]->(d) RETURN d;
MATCH (a:Artifact {status:'success'})<-[:BUILT_FROM]-(s:Service) RETURN s.name, a.version;
