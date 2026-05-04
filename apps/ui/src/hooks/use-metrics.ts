/**
 * useMetrics Hook
 * Real-time metrics for dashboard from API
 */

import { useState, useEffect } from 'react';
import axios from 'axios';

export interface SystemMetrics {
  source?: string;
  projectId?: string | null;
  projectPath?: string | null;
  memory: {
    heapUsed: number;
    heapTotal: number;
    external: number;
    rss: number;
    systemTotalMB?: number;
    systemUsedMB?: number;
    systemFreeMB?: number;
    systemUsedPercent?: number;
  };
  uptime: number;
  cpuUsage: any;
  cpu?: {
    percent: number;
    cores: number;
    load1: number;
    load5: number;
    load15: number;
  };
  disk?: {
    totalMB: number;
    usedMB: number;
    freeMB: number;
    usedPercent: number;
  } | null;
  timestamp: string;
}

export interface InfrastructureMetrics {
  kafka: string;
  redis: string;
}

export interface ServiceStats {
  total: number;
  healthy: number;
  degraded: number;
  down: number;
}

export interface WorkerStatus {
  build: { status: string; count: number; queueDepth: number };
  test: { status: string; count: number; queueDepth: number };
}

export interface DashboardMetrics {
  system: SystemMetrics;
  services: ServiceStats;
  infrastructure: InfrastructureMetrics;
  workers: WorkerStatus;
  source?: {
    projectId: string | null;
    instanceUrl: string | null;
    mode: string;
  };
}

interface DashboardMetricsEnvelope {
  metrics: DashboardMetrics;
  timestamp: string;
}

interface UseMetricsOptions {
  projectId?: string;
  instanceUrl?: string;
}

interface UseMetricsReturn {
  metrics: DashboardMetrics | null;
  system: SystemMetrics | null;
  services: ServiceStats | null;
  infrastructure: InfrastructureMetrics | null;
  workers: WorkerStatus | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

export function useMetrics(intervalMs: number = 5000, options: UseMetricsOptions = {}): UseMetricsReturn {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [system, setSystem] = useState<SystemMetrics | null>(null);
  const [services, setServices] = useState<ServiceStats | null>(null);
  const [infrastructure, setInfrastructure] = useState<InfrastructureMetrics | null>(null);
  const [workers, setWorkers] = useState<WorkerStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchMetrics = async () => {
    try {
      setError(null);
      const params = new URLSearchParams();
      if (options.projectId) {
        params.set('projectId', options.projectId);
      }
      if (options.instanceUrl) {
        params.set('instanceUrl', options.instanceUrl);
      }
      const query = params.toString();

      const response = await axios.get<DashboardMetricsEnvelope>(`${API_BASE_URL}/metrics/dashboard${query ? `?${query}` : ''}`, {
        timeout: 5000,
      });

      const data = response.data;
      setMetrics(data.metrics as any);
      setSystem(data.metrics.system as any);
      setServices(data.metrics.services);
      setInfrastructure(data.metrics.infrastructure);
      setWorkers(data.metrics.workers as any);
      setIsLoading(false);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch metrics');
      setError(error);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchMetrics();

    // Set up interval for real-time updates
    const interval = setInterval(fetchMetrics, intervalMs);

    return () => clearInterval(interval);
  }, [intervalMs, options.projectId, options.instanceUrl]);

  return {
    metrics,
    system,
    services,
    infrastructure,
    workers,
    isLoading,
    error,
    refetch: fetchMetrics,
  };
}
