# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

CallistoAI is an agentic CI/CD orchestration platform. Pipelines are not static YAML — they are reasoned over by LLM-driven agents that consult a knowledge graph (Neo4j + GraphRAG) before deciding to build, test, or deploy. Chat/CLI intents are parsed into deployment workflows that clone a GitHub repo, detect its architecture, build a container image, generate Kubernetes/IaC manifests, and apply them locally or guide a GKE deploy.

The platform is Windows-first: all setup scripts are PowerShell (`scripts/*.ps1`) and absolute paths assume `e:\CallistoAI-projects\Callisto-MVP`.

## Active vs. legacy directories

Several top-level paths look duplicated. The active code lives under `apps/` and `services/`; the bare-named siblings are older or skeleton copies that should not be edited:

| Active (edit these) | Stale / do not edit |
|---|---|
| `apps/api` (Express + LangGraph backend) | `api/` — older snapshot |
| `apps/ui` (Vite + React + shadcn frontend) | `ui/` — older snapshot |
| `apps/cli` | — |
| `services/workers` (BuildWorker, TestWorker, DeployWorkerSimple, IntegrationWorker) | `workers/` — early skeleton, only contains BuildWorker; `index.ts` references files that don't exist |
| `services/mcp-server` | `mcp-server/` — empty (just logs) |
| `services/docker-mcp-gateway` | — |

When in doubt, `scripts/startup-all.ps1` defines the canonical paths it boots: `workers`, `apps/api`, `services/mcp-server`, `services/docker-mcp-gateway`. Note: that script still points at the legacy top-level `workers/` — the working worker package is `services/workers/`. Treat this as a known inconsistency and prefer `services/workers/` for any worker work.

## Architecture

### Runtime topology

The system is a constellation of Node services coordinated by Kafka events and a Neo4j graph:

```
chat / CLI / UI
    │
    ▼
apps/api (Express, port 3000) ── Kafka events ──▶ services/workers (Jenkins triggers)
    │                                                    │
    │  LangGraph orchestrators (build/test/deploy)        ▼
    │  + GraphRAG service                              Jenkins (8080)
    ▼
Neo4j (7687)  Redis (6379)  MCP server (3002) ◀── MCP gateway (3003 → :3001 internal)
```

- **`apps/api`** is the brain. It owns chat sessions, intent parsing, the workflow orchestrator (`services/workflow-orchestrator.service.ts`), and all LangGraph agents (`agents/orchestrator/{build,test,deploy}-agent.ts` extending `base-orchestrator.ts`). The orchestrator emits `EventEmitter` events that route routes (`/api/workflow/execute`) translate into SSE.
- **Service agents vs. orchestrator agents**: `agents/service-agents/registry.ts` holds *invokable tools* (project-download, architecture-detector, IaC generator, documentation-reader, integrations) callable via `/api/agent/service-agents/execute`. The LangGraph orchestrators are the *decision-makers* that consult these tools plus GraphRAG.
- **`services/workers`** consumes `build_task` / `test_task` Kafka topics, asks the cache (Redis) and Neo4j whether work can be skipped, then triggers Jenkins via its REST API. Build status flows back via the `build_events` topic, which `apps/api` consumes to update Redis (`build:status:<taskId>`) and GraphRAG.
- **`services/mcp-server`** exposes CallistoAI's tools over MCP for external LLM clients. It calls back into the API. **`services/docker-mcp-gateway`** is the HTTP shim in front of MCP, with Redis-backed response caching.

### Key cross-cutting concepts

- **GraphRAG (`apps/api/src/services/graphrag.service.ts`)** is the single source of truth for pipeline state. Nodes: Service, Commit, Build, Environment, Error. Edges: `Built_From`, `Deployed_To`, `Failed_With`, `Depends_On`, `Triggered_By`. It writes to *both* Redis (fast read) and Neo4j (persistent). When Neo4j is down, the workflow continues in degraded mode — don't add hard failures around graph writes.
- **Env adapter (`apps/api/src/config/env-adapter.ts`)**: `getAdapterUrl(envVar, localUrl, remoteUrl)` switches between local and remote service URLs based on `ENV_SECRET_VALUE`. Explicit env vars always win. The "remote" placeholders in `config.ts` (`remote-redis-host.gcp.com` etc.) are intentional — they're not yet wired to a real cloud target.
- **Guard rails (`apps/api/src/middleware/guardRails.ts`)** classify chat input against a CI/CD topic whitelist + prompt-injection / abuse blocklist before reaching the LLM. 422 responses are surfaced inline in the chat UI.
- **Two deployment modes** (see top-level `README.md`): "Local Kubernetes" (full automation: clone → build → manifest → `kubectl apply`) and "GKE Guidance" (returns a `gcloud`+`kubectl` command plan, optionally enriched by Tavily docs search; `terraform apply` is **not** end-to-end automated yet).
- **LLM provider** is OpenRouter (`agents/llm/openrouter.ts`), driven by `OPENROUTER_API_KEY` / `OPENROUTER_MODEL`. The default model is `minimax/minimax-m2:free`. LangGraph wraps this via `ChatOpenAI` pointed at OpenRouter's base URL.
- **Project session binding**: chat sessions can lock to a downloaded project (stored under `apps/api/downloaded-projects/`), so subsequent agent invocations operate on that workspace. Pipeline context is persisted in SQLite (`better-sqlite3`) plus Neo4j.

### How a deploy actually flows

1. Chat UI POSTs to `/api/agent/parse-intent` (or directly to `/api/workflow/execute-sync`) with a GitHub URL.
2. `workflowOrchestrator.executeDeploymentWorkflow` runs steps in sequence: `clone → analyze → build → test → deploy`. Each step is a `WorkflowStep` and emits `step:started` / `step:completed` events.
3. Build/test steps publish to Kafka (`build_task`); `services/workers` consumes, checks Redis cache, calls Jenkins, publishes `build_events` back.
4. `apps/api/src/index.ts` consumer ingests `build_events`, writes Redis status, and records the result in GraphRAG.
5. The workflow's deploy step generates a Kubernetes manifest under `.callisto/`, attempts `kubectl apply` if a cluster context exists (or `kind` bootstrap), and returns either a deployment URL or a fallback PowerShell command plan.

## Common commands

All commands assume PowerShell on Windows. Each package has its own `node_modules` — no workspace root.

### Bring up the stack

```powershell
# One-shot: validate prereqs, start Docker infra (Neo4j, Jenkins), npm-install + dev each app
.\scripts\startup-all.ps1

# Sub-flags
.\scripts\startup-all.ps1 -SkipInfra      # don't touch docker
.\scripts\startup-all.ps1 -SkipApps       # only infra
.\scripts\startup-all.ps1 -SkipValidation # skip prereq check

# Health & teardown
.\scripts\health-check.ps1
.\scripts\stop-all.ps1
.\scripts\reset-all.ps1
```

Kafka/Zookeeper are not in `docker-compose.yml`'s default stack — use `docker-compose -f docker-compose.kafka.yml up -d` separately, or `docker-compose up` for the full root compose.

### Per-package dev / build / test

| Package | Dev | Build | Test |
|---|---|---|---|
| `apps/api` | `npm run dev` (tsx watch, port 3000) | `npm run build` | `npm test` (Jest, ts-jest) |
| `apps/ui` | `npm run dev` (Vite, port 8070) | `npm run build` | — (lint only: `npm run lint`) |
| `apps/cli` | `npm run dev` | `npm run build` | — |
| `services/workers` | `npm run dev` | `npm run build` | `npm test` / `npm run test:integration` |
| `services/mcp-server` | `npm run dev` | `npm run build` | — |
| `services/docker-mcp-gateway` | `npm run dev` (node --watch) | `npm run build` | `npm test` |

Run a single Jest test (from `apps/api` or `services/workers`):

```powershell
npx jest src/_tests_/unit/architecture-detector.service.test.ts
npx jest -t "matches deploy intent"   # by test name
```

**Test directory naming is `_tests_` (single underscores), not the conventional `__tests__`.** Jest's `testMatch` is `**/_tests_/**/*.test.ts` — placing tests under `__tests__` will silently not run.

Lint:

```powershell
cd apps\api ; npm run lint           # eslint src --ext .ts
cd apps\ui  ; npm run lint           # flat-config eslint
```

Init / reset Neo4j schema:

```powershell
cd apps\api ; npm run init-neo4j
```

### Service ports (when everything is up)

```
3000  apps/api                3001  services/docker-mcp-gateway (host 3003 → container 3001)
3002  services/mcp-server     6379  redis
7474  neo4j HTTP              7687  neo4j Bolt
8080  jenkins                 9092  kafka     2181  zookeeper
8070  apps/ui (Vite)
```

The root `docker-compose.yml` also defines an optional `monitoring` profile (Prometheus, Grafana). Grafana there is configured for port 3000 — it conflicts with `apps/api` if both are run on the host, so leave the monitoring profile off unless API is in Docker.

## Conventions to respect

- **ESM throughout.** All Node packages declare `"type": "module"` and import with explicit `.js` extensions in TypeScript source (e.g., `import { logger } from '../utils/logger.js'`). Don't drop the `.js` — `ts-node`/`tsx`/the compiled output all rely on it.
- **Logger over `console.*`.** `apps/api/src/utils/logger.ts` (winston) is used everywhere; the API's request logger explicitly skips `/metrics/dashboard` to keep noise down.
- **Don't gate workflows on Neo4j availability.** The orchestrator and GraphRAG service are written to log-and-continue on connection errors; preserve that pattern.
- **Generated artifacts go in `.callisto/`** (manifests, plans). Cloned repos go in `apps/api/downloaded-projects/`. Both are gitignored.
- **The current branch is `production`; PRs target `main`.** This is unusual — confirm with the user before pushing.
