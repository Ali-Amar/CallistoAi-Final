# CallistoAI UI - Context & Architecture

**Last Updated**: October 27, 2025  
**Status**: Ready for API Integration

---

## 📋 Overview

The CallistoAI UI is a modern React-based web application built with:
- **Framework**: React 18.3.1 + TypeScript 5.8.3
- **Build Tool**: Vite 5.4.19
- **Styling**: Tailwind CSS + shadcn/ui components
- **State Management**: TanStack Query (React Query) 5.83.0
- **Routing**: React Router DOM 6.30.1
- **Animations**: Framer Motion 12.23.24
- **Charts**: Recharts 2.15.4
- **Form Validation**: React Hook Form 7.61.1 + Zod 3.25.76

---

## 🏗️ Project Structure

```
ui/
├── src/
│   ├── App.tsx                 # Main app component with routing
│   ├── main.tsx               # Entry point
│   ├── index.css              # Global styles
│   ├── components/
│   │   ├── dashboard/
│   │   │   └── MetricsChart.tsx    # Chart component for metrics
│   │   ├── layout/
│   │   │   ├── AppHeader.tsx       # Top navigation bar
│   │   │   ├── AppLayout.tsx       # Main layout wrapper
│   │   │   └── AppSidebar.tsx      # Sidebar navigation
│   │   └── ui/                     # shadcn/ui components (40+ components)
│   ├── pages/
│   │   ├── Auth.tsx               # Authentication page
│   │   ├── Dashboard.tsx          # Main dashboard with AI chat
│   │   ├── Dependencies.tsx       # Dependency management
│   │   ├── Deployments.tsx        # Deployment tracking
│   │   ├── Audit.tsx             # Audit logs
│   │   ├── UserGuide.tsx         # User documentation
│   │   ├── Settings.tsx          # Settings page
│   │   └── NotFound.tsx          # 404 page
│   ├── hooks/
│   │   ├── use-mobile.tsx         # Mobile detection hook
│   │   └── use-toast.ts           # Toast notification hook
│   └── lib/
│       └── utils.ts              # Utility functions
├── public/
│   └── robots.txt
└── [config files]
```

---

## 🎨 Design System

### Color Palette
- **Primary**: Blue gradient
- **Success**: Green (#10b981)
- **Warning**: Orange/Yellow
- **Error**: Red
- **Muted**: Gray

### Components Library (shadcn/ui)
- ✅ 40+ pre-built components
- ✅ Fully accessible (Radix UI primitives)
- ✅ Customizable with Tailwind
- ✅ TypeScript support

**Key Components**:
- Forms: Input, Textarea, Select, Checkbox, Radio, Switch
- Data Display: Table, Card, Badge, Avatar, Skeleton
- Feedback: Alert, Toast, Dialog, Drawer, Progress
- Navigation: Tabs, Accordion, Breadcrumb, Sidebar
- Charts: Recharts integration

---

## 📱 Current Pages

### 1. **Dashboard** (`/dashboard`)
**Status**: Partially implemented with mock data  
**Features**:
- AI chat interface (mock responses)
- Success rate metrics card
- Build time metrics
- Active pipelines counter
- Metrics chart (Recharts)
- Quick action buttons

**Current Implementation**:
- Mock AI responses for deployment commands
- Hardcoded metrics (94.2% success, 3.2 min avg time)
- Static pipeline count (12)
- Simulated chat typing indicator

**Needs Integration**:
- Real API calls to `/api/builds`
- Live build status from `/api/builds/status/:taskId`
- Actual metrics from backend
- WebSocket/polling for real-time updates

### 2. **Dependencies** (`/dependencies`)
**Status**: Placeholder page  
**Purpose**: Manage service dependencies

**Needs Integration**:
- Service dependency graph
- Version tracking
- Update notifications

### 3. **Deployments** (`/deployments`)
**Status**: Placeholder page  
**Purpose**: Track deployment history

**Needs Integration**:
- Build history from Kafka `build_events` topic
- Jenkins build status
- Deployment timeline
- Rollback functionality

### 4. **Audit** (`/audit`)
**Status**: Placeholder page  
**Purpose**: Display audit logs

**Needs Integration**:
- Audit logs from workers AuditLogger
- Filter by service, environment, event type
- Export functionality

### 5. **Settings** (`/settings`)
**Status**: Placeholder page  
**Purpose**: Application settings

**Needs Integration**:
- User preferences
- API key management
- Notification settings

### 6. **User Guide** (`/guide`)
**Status**: Placeholder page  
**Purpose**: Documentation and help

---

## 🔌 API Integration Points

### Required Backend Endpoints

#### 1. **Health Check**
```typescript
GET /api/health
Response: {
  status: "healthy",
  services: { kafka: boolean, redis: boolean },
  uptime: number
}
```

#### 2. **Trigger Build**
```typescript
POST /api/builds
Body: {
  serviceName: string,
  commitHash: string,
  environment: "development" | "staging" | "production",
  parameters?: {
    SKIP_TESTS?: string,
    DOCKER_TAG?: string
  }
}
Response: {
  status: "queued",
  taskId: string,
  buildTask: BuildTask,
  analysis: AIAnalysis,
  messages: string[]
}
```

#### 3. **Build Status**
```typescript
GET /api/builds/status/:taskId
Response: {
  taskId: string,
  status: "queued" | "started" | "completed" | "failed",
  buildNumber?: number,
  result?: "SUCCESS" | "FAILURE",
  timestamp: number
}
```

#### 4. **Batch Builds**
```typescript
POST /api/builds/batch
Body: {
  builds: BuildRequest[]
}
```

#### 5. **Build History** (NEW - Needs Implementation)
```typescript
GET /api/builds/history?limit=50&offset=0&service=&environment=
Response: {
  builds: BuildEvent[],
  total: number,
  page: number
}
```

#### 6. **Metrics** (NEW - Needs Implementation)
```typescript
GET /api/metrics
Response: {
  successRate: number,
  avgBuildTime: number,
  activePipelines: number,
  totalBuilds24h: number,
  buildTrends: { timestamp: number, count: number }[]
}
```

---

## 🔄 Data Flow

### Build Trigger Flow
```
User (UI)
  ↓ POST /api/builds
API Server
  ↓ AI Analysis (OpenRouter)
Kafka (build_task)
  ↓
Workers
  ↓ Create Jenkins Job
Jenkins
  ↓ Execute Pipeline
Workers
  ↓ Publish Event
Kafka (build_events)
  ↓
API Server
  ↓ WebSocket/Polling
UI Updates
```

### Real-Time Updates Strategy
**Option 1**: Polling (Simple)
```typescript
// Poll every 5 seconds
useQuery({
  queryKey: ['buildStatus', taskId],
  queryFn: () => fetch(`/api/builds/status/${taskId}`),
  refetchInterval: 5000,
  enabled: !!taskId
});
```

**Option 2**: Server-Sent Events (Better)
```typescript
// API sends events
const eventSource = new EventSource(`/api/builds/stream`);
eventSource.onmessage = (event) => {
  const data = JSON.parse(event.data);
  updateBuildStatus(data);
};
```

**Option 3**: WebSocket (Best)
```typescript
// Real-time bidirectional
const ws = new WebSocket('ws://localhost:3000/ws');
ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  if (data.type === 'build_event') {
    updateBuildStatus(data.payload);
  }
};
```

---

## 🎯 Integration Tasks

### Phase 1: Core API Integration ✅ NEXT
1. **Create API Client Service**
   - Axios/Fetch wrapper
   - Error handling
   - TypeScript types
   - Base URL configuration

2. **Build Trigger UI**
   - Form with service name, commit, environment
   - Parameter inputs (SKIP_TESTS, DOCKER_TAG)
   - Submit to `/api/builds`
   - Display taskId response

3. **Build Status Display**
   - Poll `/api/builds/status/:taskId`
   - Show build progress
   - Display build number, result, duration
   - Link to Jenkins (http://localhost:8080)

### Phase 2: Dashboard Enhancements
1. **Real Metrics**
   - Fetch from `/api/metrics`
   - Replace hardcoded values
   - Update chart with real data

2. **Build History Table**
   - Fetch recent builds
   - Display service, environment, status, timestamp
   - Filter/search functionality
   - Pagination

3. **Live Updates**
   - Implement polling/SSE/WebSocket
   - Real-time build status updates
   - Toast notifications for completions

### Phase 3: Advanced Features
1. **Deployment Timeline**
   - Visual pipeline stages
   - Stage-by-stage progress
   - Jenkins log streaming

2. **Dependency Graph**
   - Service dependency visualization
   - Impact analysis
   - Version tracking

3. **Audit Logs**
   - Fetch from workers audit events
   - Filter by type, service, date
   - Export to CSV/JSON

---

## 🛠️ Tech Stack Details

### State Management
- **TanStack Query**: Server state, caching, refetching
- **React useState**: Local component state
- **React Context**: (Optional) Global app state

### Form Handling
- **React Hook Form**: Form state management
- **Zod**: Schema validation
- **@hookform/resolvers**: Integration layer

### HTTP Client
**Recommended**: Create axios instance
```typescript
// src/lib/api.ts
import axios from 'axios';

export const apiClient = axios.create({
  baseURL: 'http://localhost:3000/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Response interceptor
apiClient.interceptors.response.use(
  response => response,
  error => {
    // Handle errors globally
    toast.error(error.message);
    return Promise.reject(error);
  }
);
```

### TypeScript Types
**Recommended**: Shared types
```typescript
// src/types/api.ts
export interface BuildRequest {
  serviceName: string;
  commitHash: string;
  environment: 'development' | 'staging' | 'production';
  parameters?: {
    SKIP_TESTS?: string;
    DOCKER_TAG?: string;
    [key: string]: string | undefined;
  };
}

export interface BuildTask {
  taskId: string;
  serviceName: string;
  commitHash: string;
  environment: string;
  priority: 'low' | 'normal' | 'high';
  timestamp: number;
  source: string;
}

export interface BuildStatus {
  taskId: string;
  status: 'queued' | 'started' | 'completed' | 'failed';
  buildNumber?: number;
  result?: 'SUCCESS' | 'FAILURE' | 'ABORTED';
  message?: string;
  timestamp: number;
}

export interface AIAnalysis {
  shouldBuild: boolean;
  reason: string;
  priority: 'low' | 'normal' | 'high';
  estimatedDuration: number;
  cacheHit: boolean;
}

export interface BuildResponse {
  status: 'queued' | 'skipped';
  taskId: string;
  buildTask?: BuildTask;
  analysis: AIAnalysis;
  messages: string[];
}
```

---

## 🎨 UI/UX Patterns

### Loading States
```tsx
{isLoading && <Skeleton className="h-20 w-full" />}
{data && <BuildCard data={data} />}
```

### Error Handling
```tsx
{error && (
  <Alert variant="destructive">
    <AlertDescription>{error.message}</AlertDescription>
  </Alert>
)}
```

### Success Feedback
```tsx
toast.success("Build triggered successfully!", {
  description: `Task ID: ${taskId}`
});
```

### Real-Time Updates
```tsx
const { data: buildStatus } = useQuery({
  queryKey: ['build', taskId],
  queryFn: () => fetchBuildStatus(taskId),
  refetchInterval: (data) => 
    data?.status === 'completed' ? false : 5000,
  enabled: !!taskId
});
```

---

## 🚀 Development Workflow

### Start UI Dev Server
```bash
cd ui
npm install
npm run dev
# Opens at http://localhost:5173
```

### Build for Production
```bash
npm run build
# Output: dist/
```

### Environment Variables
Create `.env` file:
```env
VITE_API_BASE_URL=http://localhost:3000/api
VITE_WS_URL=ws://localhost:3000/ws
VITE_JENKINS_URL=http://localhost:8080
```

Access in code:
```typescript
const API_URL = import.meta.env.VITE_API_BASE_URL;
```

---

## 📊 Current Gaps & Next Steps

### Missing Features
1. ❌ API client implementation
2. ❌ Real API integration
3. ❌ Real-time build updates
4. ❌ Build history table
5. ❌ Jenkins pipeline visualization
6. ❌ Audit log viewer
7. ❌ Dependency graph
8. ❌ Authentication/Authorization
9. ❌ User preferences storage
10. ❌ Export functionality

### Recommended Architecture
```
ui/
├── src/
│   ├── api/                    # NEW: API clients
│   │   ├── client.ts           # Axios instance
│   │   ├── builds.ts           # Build endpoints
│   │   ├── metrics.ts          # Metrics endpoints
│   │   └── health.ts           # Health endpoints
│   ├── types/                  # NEW: TypeScript types
│   │   ├── api.ts              # API request/response types
│   │   └── models.ts           # Domain models
│   ├── hooks/                  # Custom React hooks
│   │   ├── use-builds.ts       # useTriggerBuild, useBuildStatus
│   │   ├── use-metrics.ts      # useMetrics
│   │   └── use-realtime.ts     # useRealtimeUpdates
│   └── utils/
│       ├── constants.ts        # API URLs, config
│       └── formatters.ts       # Date, time, status formatters
```

---

## ✅ Integration Checklist

### API Integration
- [ ] Create API client (`src/api/client.ts`)
- [ ] Define TypeScript types (`src/types/api.ts`)
- [ ] Implement build trigger hook (`use-builds.ts`)
- [ ] Implement build status polling hook
- [ ] Implement metrics fetching hook
- [ ] Add error handling globally
- [ ] Add loading states to UI

### Dashboard Updates
- [ ] Replace mock AI responses with real API
- [ ] Fetch real metrics
- [ ] Display build history table
- [ ] Add build trigger form
- [ ] Show real-time build status
- [ ] Add Jenkins link

### Deployment Page
- [ ] Build history table
- [ ] Filter by service, environment, status
- [ ] Pagination
- [ ] Sort by date, duration, result
- [ ] View build details modal
- [ ] Link to Jenkins build logs

### Audit Page
- [ ] Fetch audit events from API (NEW endpoint needed)
- [ ] Display in table format
- [ ] Filter by event type, service, date
- [ ] Export to CSV

---

## 🎯 Priority Tasks for Integration

1. **Create API Client** (30 min)
2. **Add Build Trigger Form** (1 hour)
3. **Implement Build Status Polling** (45 min)
4. **Create Build History Table** (1.5 hours)
5. **Add Real Metrics** (45 min)
6. **Implement Real-Time Updates** (2 hours)

**Total Estimated Time**: 6-8 hours for complete integration

---

## 🔗 Related Documentation

- [API Documentation](../api/PRACTICAL_IMPLEMENTATION.md)
- [Workers Documentation](../workers/CURRENT_IMPLEMENTATION.md)
- [Quick Reference](../QUICK_REFERENCE.md)

---

**Status**: Ready for Phase 1 Integration - API Client & Build Trigger UI 🚀
