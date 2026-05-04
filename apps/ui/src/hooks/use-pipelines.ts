/**
 * usePipelines Hook
 * Fetch and manage pipeline data from the graph store
 */

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

export interface Pipeline {
  taskId: string;
  serviceName: string;
  commitHash: string;
  environment: string;
  status: 'SUCCESS' | 'FAILED' | 'RUNNING' | 'PENDING';
  duration?: number;
  buildUrl?: string;
  createdAt: string;
  updatedAt: string;
  service?: string;
  deployedTo?: string;
  errors?: string[];
}

export interface PipelineStats {
  totalBuilds: number;
  successfulBuilds: number;
  failedBuilds: number;
  totalServices: number;
  totalEnvironments: number;
  avgDuration: number;
  lastBuildTime: string;
  successRate: number;
}

interface UsePipelinesReturn {
  pipelines: Pipeline[];
  stats: PipelineStats | null;
  isLoading: boolean;
  error: Error | null;
  fetchPipelines: (limit?: number, service?: string) => Promise<void>;
  fetchPipelineById: (taskId: string) => Promise<Pipeline | null>;
  fetchServicePipelines: (serviceName: string, limit?: number) => Promise<void>;
  fetchStats: () => Promise<void>;
  refetch: () => Promise<void>;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

// Helper function to convert Neo4j numbers (with {low, high} structure) to JS numbers
function convertNeo4jNumber(value: any): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  if (value.toNumber) return value.toNumber(); // Neo4j integer type
  if (value.low !== undefined && value.high !== undefined) {
    // Neo4j Int64 format
    return value.low + (value.high * 0x100000000);
  }
  return parseInt(value) || 0;
}

// Helper function to convert Neo4j stats object
function convertStats(stats: any): PipelineStats {
  return {
    totalBuilds: convertNeo4jNumber(stats.totalBuilds),
    successfulBuilds: convertNeo4jNumber(stats.successfulBuilds),
    failedBuilds: convertNeo4jNumber(stats.failedBuilds),
    totalServices: convertNeo4jNumber(stats.totalServices),
    totalEnvironments: convertNeo4jNumber(stats.totalEnvironments),
    avgDuration: convertNeo4jNumber(stats.avgDuration),
    lastBuildTime: stats.lastBuildTime,
    successRate: convertNeo4jNumber(stats.successRate),
  };
}

// Helper function to convert pipeline duration
function convertPipeline(pipeline: any): Pipeline {
  return {
    ...pipeline,
    duration: pipeline.duration ? convertNeo4jNumber(pipeline.duration) : undefined,
  };
}

export function usePipelines(): UsePipelinesReturn {
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [stats, setStats] = useState<PipelineStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchPipelines = useCallback(async (limit: number = 50, service?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const url = service
        ? `${API_BASE_URL}/pipelines/by-service/${service}?limit=${limit}`
        : `${API_BASE_URL}/pipelines?limit=${limit}`;

      const response = await axios.get<{ pipelines: Pipeline[] }>(url);
      setPipelines(response.data.pipelines.map(convertPipeline));
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch pipelines');
      setError(error);
      console.error('Error fetching pipelines:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchPipelineById = useCallback(async (taskId: string): Promise<Pipeline | null> => {
    try {
      const response = await axios.get<{ pipeline: Pipeline }>(
        `${API_BASE_URL}/pipelines/${taskId}`
      );
      return convertPipeline(response.data.pipeline);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch pipeline details');
      setError(error);
      console.error('Error fetching pipeline details:', error);
      return null;
    }
  }, []);

  const fetchServicePipelines = useCallback(async (serviceName: string, limit: number = 20) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await axios.get<{ pipelines: Pipeline[] }>(
        `${API_BASE_URL}/pipelines/by-service/${serviceName}?limit=${limit}`
      );
      setPipelines(response.data.pipelines.map(convertPipeline));
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch service pipelines');
      setError(error);
      console.error('Error fetching service pipelines:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const response = await axios.get<{ stats: any }>(
        `${API_BASE_URL}/pipelines/stats/summary`
      );
      setStats(convertStats(response.data.stats));
    } catch (err) {
      console.error('Error fetching pipeline stats:', err);
    }
  }, []);

  const refetch = useCallback(async () => {
    await fetchPipelines();
    await fetchStats();
  }, [fetchPipelines, fetchStats]);

  // Fetch initial data
  useEffect(() => {
    refetch();
  }, [refetch]);

  return {
    pipelines,
    stats,
    isLoading,
    error,
    fetchPipelines,
    fetchPipelineById,
    fetchServicePipelines,
    fetchStats,
    refetch,
  };
}
