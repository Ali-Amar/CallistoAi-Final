/**
 * useIntegrations Hook
 * Custom hook for managing cloud provider integrations
 */

import { useState, useCallback, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Integration,
  IntegrationStats,
  IntegrationProvider,
  IntegrationType,
  IntegrationStatus,
  IaCTemplate,
  CloudProviderInstruction,
  CreateIntegrationRequest,
  UpdateIntegrationRequest,
  IntegrationListQuery,
  SearchDocsRequest,
  GenerateIaCRequest,
  RuntimeIntegrationHealthResponse,
  listIntegrations,
  getIntegration,
  createIntegration,
  updateIntegration,
  deleteIntegration,
  getIntegrationStats,
  getIntegrationInstructions,
  getIntegrationTemplates,
  reprocessIntegration,
  searchCloudDocs,
  generateIaC,
  getRuntimeIntegrationHealth,
} from '../api/integrations';

interface UseIntegrationsOptions {
  autoFetch?: boolean;
  provider?: IntegrationProvider;
  type?: IntegrationType;
  status?: IntegrationStatus;
  limit?: number;
}

interface UseIntegrationsReturn {
  // State
  integrations: Integration[];
  total: number;
  loading: boolean;
  error: string | null;
  selectedIntegration: Integration | null;
  stats: IntegrationStats | null;
  statsLoading: boolean;

  // Actions
  fetchIntegrations: (query?: IntegrationListQuery) => Promise<void>;
  fetchIntegration: (id: string) => Promise<Integration | null>;
  addIntegration: (data: CreateIntegrationRequest) => Promise<Integration | null>;
  editIntegration: (id: string, data: UpdateIntegrationRequest) => Promise<Integration | null>;
  removeIntegration: (id: string) => Promise<boolean>;
  refreshIntegration: (id: string) => Promise<boolean>;
  selectIntegration: (integration: Integration | null) => void;
  fetchStats: () => Promise<IntegrationStats | null>;
  clearError: () => void;
}

export function useIntegrations(options: UseIntegrationsOptions = {}): UseIntegrationsReturn {
  const { autoFetch = true, provider, type, status, limit = 20 } = options;
  const queryClient = useQueryClient();

  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null);
  const [stats, setStats] = useState<IntegrationStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const fetchIntegrations = useCallback(async (query: IntegrationListQuery = {}) => {
    setLoading(true);
    setError(null);
    try {
      const response = await listIntegrations({
        provider: query.provider || provider,
        type: query.type || type,
        status: query.status || status,
        search: query.search,
        limit: query.limit || limit,
        offset: query.offset || 0,
      });
      setIntegrations(response.integrations);
      setTotal(response.total);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || err.message || 'Failed to fetch integrations';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [provider, type, status, limit]);

  const fetchIntegration = useCallback(async (id: string): Promise<Integration | null> => {
    setLoading(true);
    setError(null);
    try {
      const response = await getIntegration(id);
      setSelectedIntegration(response.integration);
      return response.integration;
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to fetch integration');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const addIntegration = useCallback(async (data: CreateIntegrationRequest): Promise<Integration | null> => {
    setLoading(true);
    setError(null);
    try {
      const response = await createIntegration(data);
      // Refresh the list
      await fetchIntegrations();
      return response.integration;
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to create integration');
      return null;
    } finally {
      setLoading(false);
    }
  }, [fetchIntegrations]);

  const editIntegration = useCallback(async (id: string, data: UpdateIntegrationRequest): Promise<Integration | null> => {
    setLoading(true);
    setError(null);
    try {
      const response = await updateIntegration(id, data);
      // Update in local state
      setIntegrations((prev) =>
        prev.map((int) => (int.id === id ? response.integration : int))
      );
      if (selectedIntegration?.id === id) {
        setSelectedIntegration(response.integration);
      }
      return response.integration;
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to update integration');
      return null;
    } finally {
      setLoading(false);
    }
  }, [selectedIntegration]);

  const removeIntegration = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await deleteIntegration(id);
      setIntegrations((prev) => prev.filter((int) => int.id !== id));
      if (selectedIntegration?.id === id) {
        setSelectedIntegration(null);
      }
      return true;
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to delete integration');
      return false;
    } finally {
      setLoading(false);
    }
  }, [selectedIntegration]);

  const refreshIntegration = useCallback(async (id: string): Promise<boolean> => {
    setError(null);
    try {
      await reprocessIntegration(id);
      // Update status to processing
      setIntegrations((prev) =>
        prev.map((int) => (int.id === id ? { ...int, status: 'processing' as const } : int))
      );
      return true;
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to reprocess integration');
      return false;
    }
  }, []);

  const selectIntegration = useCallback((integration: Integration | null) => {
    setSelectedIntegration(integration);
  }, []);

  const fetchStats = useCallback(async (): Promise<IntegrationStats | null> => {
    setStatsLoading(true);
    try {
      const response = await getIntegrationStats();
      setStats(response.stats);
      return response.stats;
    } catch (err: any) {
      console.error('Failed to fetch stats:', err);
      return null;
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Auto-fetch on mount
  useEffect(() => {
    if (autoFetch) {
      fetchIntegrations();
      fetchStats();
    }
  }, [autoFetch, fetchIntegrations, fetchStats]);

  return {
    integrations,
    total,
    loading,
    error,
    selectedIntegration,
    stats,
    statsLoading,
    fetchIntegrations,
    fetchIntegration,
    addIntegration,
    editIntegration,
    removeIntegration,
    refreshIntegration,
    selectIntegration,
    fetchStats,
    clearError,
  };
}

// Additional hooks for specific use cases

/**
 * Hook for getting integration instructions
 */
export function useIntegrationInstructions(integrationId: string | null) {
  return useQuery({
    queryKey: ['integration-instructions', integrationId],
    queryFn: async () => {
      if (!integrationId) return { instructions: [] };
      const response = await getIntegrationInstructions(integrationId);
      return response;
    },
    enabled: !!integrationId,
  });
}

/**
 * Hook for getting IaC templates
 */
export function useIntegrationTemplates(integrationId: string | null) {
  return useQuery({
    queryKey: ['integration-templates', integrationId],
    queryFn: async () => {
      if (!integrationId) return { templates: [] };
      const response = await getIntegrationTemplates(integrationId);
      return response;
    },
    enabled: !!integrationId,
  });
}

/**
 * Hook for searching cloud documentation
 */
export function useCloudDocSearch() {
  const [results, setResults] = useState<any>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (data: SearchDocsRequest) => {
    setSearching(true);
    setError(null);
    try {
      const response = await searchCloudDocs(data);
      setResults(response.results);
      return response.results;
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Search failed');
      return null;
    } finally {
      setSearching(false);
    }
  }, []);

  const clear = useCallback(() => {
    setResults(null);
    setError(null);
  }, []);

  return { results, searching, error, search, clear };
}

/**
 * Hook for generating IaC templates
 */
export function useIaCGenerator() {
  const [template, setTemplate] = useState<IaCTemplate | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (data: GenerateIaCRequest) => {
    setGenerating(true);
    setError(null);
    try {
      const response = await generateIaC(data);
      setTemplate(response.template);
      return response.template;
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Generation failed');
      return null;
    } finally {
      setGenerating(false);
    }
  }, []);

  const clear = useCallback(() => {
    setTemplate(null);
    setError(null);
  }, []);

  return { template, generating, error, generate, clear };
}

export function useRuntimeIntegrationHealth(enabled: boolean = true) {
  return useQuery<RuntimeIntegrationHealthResponse>({
    queryKey: ['integration-runtime-health'],
    queryFn: async () => getRuntimeIntegrationHealth(),
    enabled,
    refetchInterval: 15000,
  });
}
