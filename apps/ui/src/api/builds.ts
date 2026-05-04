import { apiClient } from './client';
import type { BuildRequest, BuildResponse, BuildStatus } from '../types/api';

export const buildsAPI = {
  // Trigger a single build
  triggerBuild: async (request: BuildRequest): Promise<BuildResponse> => {
    const { data } = await apiClient.post<BuildResponse>('/builds', request);
    return data;
  },

  // Get build status
  getBuildStatus: async (taskId: string): Promise<BuildStatus> => {
    const { data } = await apiClient.get<BuildStatus>(`/builds/status/${taskId}`);
    return data;
  },

  // Trigger batch builds
  triggerBatchBuilds: async (builds: BuildRequest[]): Promise<BuildResponse[]> => {
    const { data } = await apiClient.post<BuildResponse[]>('/builds/batch', { builds });
    return data;
  },
};
