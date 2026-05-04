/**
 * API Client for CLI
 * Handles communication with CallistoAI API
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import { getConfig } from './config.js';
import chalk from 'chalk';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface BuildRequest {
  projectId: string;
  branch?: string;
  commitHash?: string;
  environment?: string;
}

export interface TestRequest {
  projectId: string;
  testTypes?: string[];
  coverage?: boolean;
  parallel?: boolean;
}

export interface DeployRequest {
  projectId: string;
  repositoryUrl: string;
  branch?: string;
  strategy: 'monolith' | 'microservices';
  platform: 'cloudrun' | 'gke' | 'appengine' | 'compute';
  environment: 'development' | 'staging' | 'production';
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      timeout: 60000, // 60 seconds
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add request interceptor for auth
    this.client.interceptors.request.use((config) => {
      const apiUrl = getConfig('apiUrl');
      const apiKey = getConfig('apiKey');

      config.baseURL = apiUrl;
      if (apiKey) {
        config.headers.Authorization = `Bearer ${apiKey}`;
      }

      return config;
    });

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        if (error.response?.status === 401) {
          console.error(
            chalk.red('\n❌ Authentication failed. Run: callisto config set api-key <key>\n')
          );
        } else if (error.response?.status === 404) {
          console.error(chalk.red('\n❌ Resource not found\n'));
        } else if (error.code === 'ECONNREFUSED') {
          console.error(
            chalk.red('\n❌ Cannot connect to API. Is the server running?\n') +
              chalk.gray(`   API URL: ${getConfig('apiUrl')}\n`)
          );
        }
        throw error;
      }
    );
  }

  // ========================
  // Chat API
  // ========================

  async sendChatMessage(message: string, context?: string): Promise<ApiResponse<ChatMessage>> {
    try {
      const response = await this.client.post('/api/agent/chat', {
        message,
        systemPrompt: context,
      });
      // Map API response to ChatMessage format
      const apiResponse = response.data;
      const content = typeof apiResponse === 'string' ? apiResponse : 
                      (apiResponse?.response || apiResponse?.message || 'No response received');
      
      const chatMessage: ChatMessage = {
        role: 'assistant',
        content,
        timestamp: new Date().toISOString(),
      };
      return { success: true, data: chatMessage };
    } catch (error) {
      return this.handleError<ChatMessage>(error);
    }
  }

  async streamChat(
    message: string,
    onChunk: (chunk: string) => void,
    context?: string
  ): Promise<ApiResponse<void>> {
    try {
      const response = await this.client.post(
        '/api/agent/chat',
        { message, systemPrompt: context },
        { responseType: 'stream' }
      );

      return new Promise((resolve, reject) => {
        response.data.on('data', (chunk: Buffer) => {
          onChunk(chunk.toString());
        });
        response.data.on('end', () => {
          resolve({ success: true });
        });
        response.data.on('error', (error: Error) => {
          reject(error);
        });
      });
    } catch (error) {
      return this.handleError<void>(error);
    }
  }

  // ========================
  // Build API
  // ========================

  async triggerBuild(request: BuildRequest): Promise<ApiResponse<{ buildId: string }>> {
    try {
      const response = await this.client.post('/api/builds', request);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  async getBuildStatus(buildId: string): Promise<ApiResponse<{ status: string; logs?: string }>> {
    try {
      const response = await this.client.get(`/api/builds/${buildId}/status`);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  async listBuilds(projectId: string, limit = 10): Promise<ApiResponse<{ builds: unknown[] }>> {
    try {
      const response = await this.client.get('/api/builds', {
        params: { projectId, limit },
      });
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  // ========================
  // Test API
  // ========================

  async triggerTests(request: TestRequest): Promise<ApiResponse<{ testRunId: string }>> {
    try {
      const response = await this.client.post('/api/tests/run', request);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  async getTestResults(testRunId: string): Promise<ApiResponse<{ status: string; summary?: unknown }>> {
    try {
      const response = await this.client.get(`/api/tests/results/${testRunId}`);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  // ========================
  // Deploy API
  // ========================

  async createDeployment(request: DeployRequest): Promise<ApiResponse<{ deploymentId: string }>> {
    try {
      const response = await this.client.post('/api/deploy', request);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  async getDeploymentStatus(
    deploymentId: string
  ): Promise<ApiResponse<{ status: string; endpoints?: string[] }>> {
    try {
      const response = await this.client.get(`/api/deploy/${deploymentId}/status`);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  async rollbackDeployment(
    deploymentId: string,
    reason: string
  ): Promise<ApiResponse<{ success: boolean }>> {
    try {
      const response = await this.client.post(`/api/deploy/${deploymentId}/rollback`, {
        reason,
      });
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  // ========================
  // Pipeline API
  // ========================

  async triggerPipeline(
    config: Record<string, unknown>
  ): Promise<ApiResponse<{ pipelineId: string }>> {
    try {
      const response = await this.client.post('/api/pipelines', config);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  async getPipelineStatus(
    pipelineId: string
  ): Promise<ApiResponse<{ status: string; stages?: unknown[] }>> {
    try {
      const response = await this.client.get(`/api/pipelines/${pipelineId}/status`);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  // ========================
  // Status API
  // ========================

  async getSystemStatus(): Promise<ApiResponse<{ healthy: boolean; services: unknown[] }>> {
    try {
      const response = await this.client.get('/api/health');
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError(error);
    }
  }

  // ========================
  // Generic HTTP Methods
  // ========================

  async get<T = unknown>(path: string): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.get(`/api${path}`);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  async post<T = unknown>(path: string, data?: unknown): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.post(`/api${path}`, data);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  async put<T = unknown>(path: string, data?: unknown): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.put(`/api${path}`, data);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  async delete<T = unknown>(path: string): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.delete(`/api${path}`);
      return { success: true, data: response.data };
    } catch (error) {
      return this.handleError<T>(error);
    }
  }

  // ========================
  // Error Handling
  // ========================

  private handleError<T = unknown>(error: unknown): ApiResponse<T> {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ error?: string; message?: string }>;
      return {
        success: false,
        error:
          axiosError.response?.data?.error ||
          axiosError.response?.data?.message ||
          axiosError.message,
      } as ApiResponse<T>;
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    } as ApiResponse<T>;
  }
}

// Export singleton instance
export const apiClient = new ApiClient();
