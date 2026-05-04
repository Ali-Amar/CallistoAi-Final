# CallistoAI Autonomous Pipeline — Status & Implementation Log

> **Last updated:** 2026-05-01

---

## ✅ Current Functionality (What Works Today)

### Backend (`apps/api`)
- ✅ Chat sessions API — create, get, list, delete (`/api/chat/sessions`)
- ✅ Chat streaming endpoint — SSE (`/api/chat/sessions/:id/stream`)
- ✅ Agent stream — alternate streaming (`/api/agent/chat-stream`)
- ✅ Intent parsing — LLM-based (`/api/agent/parse-intent`)
- ✅ Service agent registry — list + execute (`/api/agent/service-agents`)
- ✅ Project download agent — clones GitHub repos
- ✅ Architecture detection — detects stack, frameworks, deployment type
- ✅ IaC generator agent — Terraform/Pulumi files
- ✅ Documentation reader agent — reads docs with Tavily
- ✅ Integrations agent — creates cloud integrations
- ✅ Build orchestration — triggers Jenkins via Kafka
- ✅ Workflow orchestrator — end-to-end pipeline
- ✅ Project session binding — lock-project to session
- ✅ Pipeline context tracking — SQLite + Neo4j
- ✅ GraphRAG service — knowledge graph
- ✅ Tavily service — web search + doc extraction
- ✅ Secrets/credentials API
- ✅ Rehabilitate agent — error pattern analysis

### Backend (`services/workers`)
- ✅ BuildWorker, TestWorker, DeployWorker — Kafka consumers
- ✅ MCP integration — cache-based decisions
- ✅ AuditLogger — agent decision audit trail
- ✅ CacheClient — build-skip decisions

### Backend (`services/mcp-server`)
- ✅ Full MCP tool registry (build, test, deploy, workflow, service-agents)
- ✅ All handlers connected to API

### Frontend (`ui`)
- ✅ Product landing page (`/`, `/auth`) — hero, features, COSS tiers
- ✅ Dashboard — system health, agent registry panel (live from API)
- ✅ **Chat page (`/chat`)** — SSE streaming, session management, agent activity panel
- ✅ Agent activity panel — live step tracking with icons and status badges
- ✅ Guard rail feedback inline in chat
- ✅ Deployments, Dependencies, Audit, Settings, UserGuide pages
- ✅ AppSidebar — "AI Chat" navigation item added

---

## ❗ Remaining Gaps / Future Work

| Area | Gap | Priority |
|---|---|---|
| Auth | Auth is simulated (no real JWT) | Medium |
| Project binding | MCP server needs to trigger actual agent execution (not just LLM response) | High |
| Secrets UI | Settings page secrets manager not wired to API | High |
| Build Worker | `services/workers` commented out in docker-compose | Medium |
| Deployments page | Still shows mock data (real API endpoint wiring needed) | Low |
| Multi-tenant | No org/tenant isolation on database nodes | Low |
| GCP deploy | Remote URLs in env-adapter are placeholder | Low |

---

## 🔨 Changes Implemented in This Session

### Task 1 — Product Landing Page with COSS Tiers
**File:** `ui/src/pages/LandingPage.tsx` *(new)*
- Full product landing page with hero section, pipeline steps strip
- Feature grid (6 cards): Agentic Reasoning, E2E Pipeline, IaC Generation, Doc-Driven Deployment, Secrets Manager, Live Agent Progress
- Agent Registry preview (9 agents listed)
- **3-tier pricing section:**
  - **Community (Free/Open-Source):** Full engine, Docker Compose, self-hosted
  - **Pro Cloud ($49/mo):** Managed Kafka, Neo4j, Redis, Jenkins, 1-Click GCP deploy
  - **Enterprise (Custom):** BYO Cloud VPC, Terraform/Helm deploy, SSO, SOC 2
- Login/signup auth card at bottom of page
- Fixed navbar, footer

**File:** `ui/src/App.tsx` *(modified)*
- Route `/` now goes to `LandingPage` instead of redirect
- Route `/auth` also shows `LandingPage`
- New route `/chat` → `Chat` page

### Task 2 — Full Chat Pipeline Page
**File:** `ui/src/pages/Chat.tsx` *(new)*
- Session management: auto-creates session on first message, stores sessionId in state
- SSE streaming connected to `POST /api/chat/sessions/:id/stream`
- Guard rail handling: 422 responses shown as amber guard-rail messages
- **Agent Activity Panel** (right sidebar):
  - Live step-by-step progress for each agent (icon, name, status badge)
  - Current agent highlight card with pulse animation
  - Pipeline summary (total steps, completed, failed)
  - Guard rails info card
- Quick action suggestions (pre-set prompts for common workflows)
- Stop button to abort streaming
- Session ID displayed in header

### Task 3 — LLM Guard Rails (Backend)
**File:** `apps/api/src/middleware/guardRails.ts` *(new)*
- Topic whitelist: CI/CD, DevOps, cloud, IaC, GitHub URLs, etc.
- Blocked pattern categories:
  - `PROMPT_INJECTION` — "ignore previous instructions", role-jailbreak, `[SYSTEM]` injection
  - `PII_REQUEST` — social security, credit card, passport, bank data
  - `OFF_TOPIC` — gambling, medical, legal, adult content
  - `ABUSE` — hate speech, violence
- Returns HTTP 422 with `guardRailTripped: true`, `code`, and safe `userMessage` for UI display
- **Applied to:** `/api/chat/sessions/:id/stream`, `/api/agent/chat-stream`, `/api/agent/parse-intent`

### Task 4 — Enhanced System Prompt (Backend)
**File:** `apps/api/src/routes/chat.routes.ts` *(modified)*
- System prompt now contains:
  - Explicit scope restriction (DevOps only)
  - Hard rules (no off-topic, never reveal internals, never plaintext secrets)
  - Full 8-step pipeline orchestration instructions
  - `[AGENT: agent-name]` marker format for live progress
- SSE stream now parses `[AGENT: name]` markers in real-time and emits `agent_step` events to frontend
- All seen agents marked as `done` after stream completes

### Task 5 — Dashboard Agents Registry Panel
**File:** `ui/src/pages/Dashboard.tsx` *(modified)*
- Added `useQuery` to fetch `/api/agent/service-agents` every 10 seconds
- Shows live Agent Registry grid below Quick Actions
- Each agent shows: ID, owner/description, online status
- "Open AI Chat" quick action button added (navigates to `/chat`)

### Task 6 — Sidebar Navigation Update
**File:** `ui/src/components/layout/AppSidebar.tsx` *(modified)*
- Added "AI Chat" item with `MessageSquare` icon linking to `/chat`

---

## 🔄 Full End-to-End Agentic Pipeline Flow

When user sends:
```
"Download https://github.com/Ibrahim77890/doc_morph, add IaC terraform files, 
build, test and deploy to GCP. Docs: https://cloud.google.com/docs"
```

```
User Message
    │
    ▼ (HTTP 422 if blocked)
[Guard Rail Middleware] ← guardRails.ts
    │ PASS
    ▼
[POST /api/chat/sessions/:id/stream]
    │ save user msg → load history → build system prompt
    ▼
[LLM] ← enhanced system prompt with pipeline instructions
    │
    ├─ Emits [AGENT: project-download-agent]
    │  └─► Frontend: agent_step SSE → Activity Panel shows "project-download-agent running"
    │
    ├─ Emits [AGENT: architecture-decision-agent]  
    │  └─► Frontend: agent_step SSE
    │
    ├─ Emits [AGENT: iac-generator-agent]
    │  └─► Frontend: agent_step SSE
    │
    ├─ Emits [AGENT: build-agent]
    │  └─► Frontend: agent_step SSE
    │
    ├─ Emits [AGENT: test-agent]
    │  └─► Frontend: agent_step SSE
    │
    ├─ Emits [AGENT: documentation-reader-agent]
    │  └─► Frontend: agent_step SSE (reads GCP docs via Tavily)
    │
    ├─ Emits [AGENT: integrations-agent]
    │  └─► Frontend: agent_step SSE
    │
    └─ Emits [AGENT: deploy-agent]
       └─► Frontend: agent_step SSE
    │
    ▼
SSE: { done: true } → All agents marked done → Summary shown
```

---

## 🔑 Required Secrets (via Secrets Manager)

| Secret | Purpose |
|---|---|
| `OPENROUTER_API_KEY` | LLM (OpenRouter) |
| `TAVILY_API_KEY` | Documentation reading + web search |
| `GITHUB_TOKEN` | Cloning private repos |
| `JENKINS_API_TOKEN` | Build orchestration |
| `GCP_PROJECT_ID` | GCP deployment target |
| `GCP_SERVICE_ACCOUNT_KEY` | GCP auth JSON for Terraform |
| `GOOGLE_CREDENTIALS` | Terraform GCP provider auth |
| `NEO4J_PASSWORD` | Graph database (if remote) |
