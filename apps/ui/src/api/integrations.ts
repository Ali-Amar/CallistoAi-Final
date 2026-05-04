/**
 * Integrations API Client
 * API functions for cloud provider integrations
 */

import apiClient from './client';

// Types
export type IntegrationProvider = string;
export type IntegrationType = 'documentation' | 'api' | 'cli' | 'iac';
export type IntegrationStatus = 'active' | 'inactive' | 'processing' | 'error';
export type IaCFormat = 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';

export interface CloudProviderInstruction {
  provider: string;
  service: string;
  action: string;
  apiEndpoint?: string;
  httpMethod?: string;
  requestBody?: Record<string, any>;
  headers?: Record<string, string>;
  cliCommand?: string;
  sdkCode?: {
    language: string;
    code: string;
  };
  prerequisites?: string[];
  description: string;
}

export interface IaCTemplate {
  provider: string;
  format: IaCFormat;
  content: string;
  resources: string[];
  variables: Record<string, any>;
  outputs: Record<string, string>;
}

export interface Integration {
  id: string;
  userId: string;
  name: string;
  provider: IntegrationProvider;
  type: IntegrationType;
  status: IntegrationStatus;
  sourceUrl: string;
  description?: string;
  config?: Record<string, any>;
  instructions: CloudProviderInstruction[];
  iacTemplates: IaCTemplate[];
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationStats {
  total: number;
  byProvider: Record<string, number>;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
  recentIntegrations: Integration[];
}

export interface CreateIntegrationRequest {
  name: string;
  provider: IntegrationProvider;
  type: IntegrationType;
  sourceUrl: string;
  description?: string;
  config?: Record<string, any>;
}

export interface UpdateIntegrationRequest {
  name?: string;
  status?: IntegrationStatus;
  description?: string;
  config?: Record<string, any>;
}

export interface IntegrationListQuery {
  provider?: IntegrationProvider;
  type?: IntegrationType;
  status?: IntegrationStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface IntegrationListResponse {
  success: boolean;
  integrations: Integration[];
  total: number;
  limit: number;
  offset: number;
}

export interface IntegrationResponse {
  success: boolean;
  integration: Integration;
  message?: string;
}

export interface IntegrationStatsResponse {
  success: boolean;
  stats: IntegrationStats;
}

export interface InstructionsResponse {
  success: boolean;
  instructions: CloudProviderInstruction[];
}

export interface TemplatesResponse {
  success: boolean;
  templates: IaCTemplate[];
}

export interface SearchDocsRequest {
  provider: string;
  query: string;
}

export interface SearchDocsResult {
  title: string;
  url: string;
  content: string;
  score: number;
}

export interface SearchDocsResponse {
  success: boolean;
  results: {
    query: string;
    answer?: string;
    results: SearchDocsResult[];
    responseTime: number;
  };
}

export interface GenerateIaCRequest {
  docUrl: string;
  resourceType: string;
  format?: IaCFormat;
}

export interface GenerateIaCResponse {
  success: boolean;
  template: IaCTemplate;
}

export interface RuntimeIntegrationHealthCheck {
  integrationId: string;
  name: string;
  provider: string;
  type: IntegrationType;
  endpoint: string;
  status: 'healthy' | 'unhealthy';
  statusCode?: number;
  latencyMs?: number;
  error?: string;
}

export interface RuntimeIntegrationHealthResponse {
  success: boolean;
  summary: {
    total: number;
    healthy: number;
    unhealthy: number;
  };
  checks: RuntimeIntegrationHealthCheck[];
  timestamp: string;
}

// API Functions

/**
 * List integrations with optional filters
 */
export async function listIntegrations(query: IntegrationListQuery = {}): Promise<IntegrationListResponse> {
  const params = new URLSearchParams();
  if (query.provider) params.append('provider', query.provider);
  if (query.type) params.append('type', query.type);
  if (query.status) params.append('status', query.status);
  if (query.search) params.append('search', query.search);
  if (query.limit) params.append('limit', query.limit.toString());
  if (query.offset) params.append('offset', query.offset.toString());

  const response = await apiClient.get<IntegrationListResponse>(`/integrations?${params.toString()}`);
  return response.data;
}

/**
 * Get integration by ID
 */
export async function getIntegration(id: string): Promise<IntegrationResponse> {
  const response = await apiClient.get<IntegrationResponse>(`/integrations/${id}`);
  return response.data;
}

/**
 * Create new integration
 */
export async function createIntegration(data: CreateIntegrationRequest): Promise<IntegrationResponse> {
  const response = await apiClient.post<IntegrationResponse>('/integrations', data);
  return response.data;
}

/**
 * Update integration
 */
export async function updateIntegration(id: string, data: UpdateIntegrationRequest): Promise<IntegrationResponse> {
  const response = await apiClient.put<IntegrationResponse>(`/integrations/${id}`, data);
  return response.data;
}

/**
 * Delete integration
 */
export async function deleteIntegration(id: string): Promise<{ success: boolean; message: string }> {
  const response = await apiClient.delete<{ success: boolean; message: string }>(`/integrations/${id}`);
  return response.data;
}

/**
 * Get integration statistics
 */
export async function getIntegrationStats(): Promise<IntegrationStatsResponse> {
  const response = await apiClient.get<IntegrationStatsResponse>('/integrations/stats');
  return response.data;
}

/**
 * Get instructions for an integration
 */
export async function getIntegrationInstructions(id: string): Promise<InstructionsResponse> {
  const response = await apiClient.get<InstructionsResponse>(`/integrations/${id}/instructions`);
  return response.data;
}

/**
 * Get IaC templates for an integration
 */
export async function getIntegrationTemplates(id: string): Promise<TemplatesResponse> {
  const response = await apiClient.get<TemplatesResponse>(`/integrations/${id}/iac-templates`);
  return response.data;
}

/**
 * Reprocess an integration
 */
export async function reprocessIntegration(id: string): Promise<{ success: boolean; message: string }> {
  const response = await apiClient.post<{ success: boolean; message: string }>(`/integrations/reprocess/${id}`);
  return response.data;
}

/**
 * Search cloud provider documentation
 */
export async function searchCloudDocs(data: SearchDocsRequest): Promise<SearchDocsResponse> {
  const response = await apiClient.post<SearchDocsResponse>('/integrations/search-docs', data);
  return response.data;
}

/**
 * Generate IaC template from documentation
 */
export async function generateIaC(data: GenerateIaCRequest): Promise<GenerateIaCResponse> {
  const response = await apiClient.post<GenerateIaCResponse>('/integrations/generate-iac', data);
  return response.data;
}

export async function getRuntimeIntegrationHealth(): Promise<RuntimeIntegrationHealthResponse> {
  const response = await apiClient.get<RuntimeIntegrationHealthResponse>('/integrations/runtime-health');
  return response.data;
}

// Provider information
export const PROVIDER_INFO: Record<string, { name: string; icon: string; color: string }> = {
  gcp: { name: 'Google Cloud Platform', icon: '☁️', color: 'blue' },
  aws: { name: 'Amazon Web Services', icon: '🟠', color: 'orange' },
  azure: { name: 'Microsoft Azure', icon: '🔵', color: 'cyan' },
  other: { name: 'Other Provider', icon: '🔧', color: 'gray' },
};

export const TYPE_INFO: Record<IntegrationType, { name: string; description: string }> = {
  documentation: { name: 'Documentation', description: 'Extract instructions from documentation' },
  api: { name: 'API', description: 'REST API integration' },
  cli: { name: 'CLI', description: 'Command-line interface integration' },
  iac: { name: 'Infrastructure as Code', description: 'Generate IaC templates' },
};

export const STATUS_INFO: Record<IntegrationStatus, { name: string; color: string }> = {
  active: { name: 'Active', color: 'green' },
  inactive: { name: 'Inactive', color: 'gray' },
  processing: { name: 'Processing', color: 'yellow' },
  error: { name: 'Error', color: 'red' },
};
