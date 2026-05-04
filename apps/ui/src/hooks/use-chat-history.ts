import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

export interface ChatHistoryItem {
  sessionId: string;
  userId: string;
  projectId: string;
  projectName?: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  summary?: string;
  lastMessage?: string;
  pipelineId?: string;
}

export interface ProjectLock {
  projectId: string;
  lockedAt: string;
}

export const useChatHistory = (limit = 50, offset = 0) => {
  return useQuery({
    queryKey: ['chatHistory', limit, offset],
    queryFn: async () => {
      const token = localStorage.getItem('token') || '';
      const response = await axios.get(`${API_BASE_URL}/chat/user/chats`, {
        params: { limit, offset },
        headers: { Authorization: `Bearer ${token}` },
      });
      return response.data.sessions as ChatHistoryItem[];
    },
  });
};

export const useDeleteChat = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const token = localStorage.getItem('token') || '';
      await axios.delete(`${API_BASE_URL}/chat/sessions/${sessionId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatHistory'] });
    },
  });
};

export const useLockProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ sessionId, projectId }: { sessionId: string; projectId: string }) => {
      const token = localStorage.getItem('token') || '';
      const response = await axios.post(
        `${API_BASE_URL}/chat/sessions/${sessionId}/lock-project`,
        { projectId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projectLock'] });
    },
  });
};

export const useUnlockProject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const token = localStorage.getItem('token') || '';
      const response = await axios.post(
        `${API_BASE_URL}/chat/sessions/${sessionId}/unlock-project`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projectLock'] });
    },
  });
};

export const useProjectLock = (sessionId: string | null) => {
  return useQuery({
    queryKey: ['projectLock', sessionId],
    queryFn: async () => {
      if (!sessionId) return null;
      const token = localStorage.getItem('token') || '';
      const response = await axios.get(
        `${API_BASE_URL}/chat/sessions/${sessionId}/project-lock`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return response.data.projectLock as ProjectLock | null;
    },
    enabled: !!sessionId,
  });
};
