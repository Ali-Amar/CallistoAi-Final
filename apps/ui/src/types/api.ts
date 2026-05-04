// CallistoAI API Types - Matches backend contracts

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
  parameters?: Record<string, string>;
}

export interface AIAnalysis {
  shouldBuild: boolean;
  reason: string;
  priority: 'low' | 'normal' | 'high';
  estimatedDuration: number;
  cacheHit: boolean;
  riskAssessment?: string;
  recommendations?: string[];
}

export interface BuildResponse {
  status: 'queued' | 'skipped';
  taskId: string;
  buildTask?: BuildTask;
  analysis: AIAnalysis;
  messages: string[];
}

export interface BuildStatus {
  taskId: string;
  status: 'queued' | 'started' | 'completed' | 'failed';
  buildNumber?: number;
  result?: 'SUCCESS' | 'FAILURE' | 'ABORTED';
  message?: string;
  timestamp: number;
  duration?: number;
}

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  services: {
    kafka: boolean;
    redis: boolean;
  };
  uptime: number;
  timestamp: number;
}

// Build Event from Kafka
export interface BuildEvent {
  eventId: string;
  taskId: string;
  serviceName: string;
  environment: string;
  eventType: 'queued' | 'started' | 'completed' | 'failed';
  buildNumber?: number;
  result?: 'SUCCESS' | 'FAILURE' | 'ABORTED';
  duration?: number;
  timestamp: number;
  message?: string;
}

// Metrics
export interface MetricsData {
  successRate: number;
  avgBuildTime: number;
  activePipelines: number;
  totalBuilds24h: number;
  buildTrends: {
    timestamp: number;
    count: number;
    success: number;
    failed: number;
  }[];
  recentBuilds: BuildEvent[];
}

// Chat Message
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}
