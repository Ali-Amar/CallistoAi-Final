import { apiClient } from './client';
import type { HealthStatus } from '../types/api';

export const healthAPI = {
  // Check system health
  checkHealth: async (): Promise<HealthStatus> => {
    const { data } = await apiClient.get<HealthStatus>('/health');
    return data;
  },
};
