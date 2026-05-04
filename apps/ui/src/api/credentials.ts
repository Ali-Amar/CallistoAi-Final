/**
 * Credentials API Client
 * Frontend API client for credential management
 */

import { apiClient } from './client';

export enum CredentialType {
  GITHUB = 'github',
  GITLAB = 'gitlab',
  BITBUCKET = 'bitbucket',
  JIRA = 'jira',
  JENKINS = 'jenkins',
  AWS = 'aws',
  AZURE = 'azure',
  GCP = 'gcp',
  DATABASE = 'database',
  SSH_KEY = 'ssh_key',
  API_KEY = 'api_key',
  OAUTH_TOKEN = 'oauth_token',
  NPM = 'npm',
  DOCKER = 'docker',
  KUBERNETES = 'kubernetes',
  CUSTOM = 'custom',
}

export interface Credential {
  id: string;
  name: string;
  type: CredentialType;
  placeholder: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt?: string;
  lastTestedAt?: string;
  isActive: boolean;
  isValid?: boolean;
  expiresAt?: string;
  tags?: string[];
  usageCount: number;
}

export interface CreateCredentialRequest {
  name: string;
  description?: string;
  type: CredentialType;
  credentialData: Record<string, string>;
  tags?: string[];
  expiresAt?: string;
}

export interface UpdateCredentialRequest {
  name?: string;
  description?: string;
  credentialData?: Record<string, string>;
  tags?: string[];
  expiresAt?: string;
  isActive?: boolean;
}

export interface CredentialTestResult {
  success: boolean;
  message: string;
  testedAt: string;
  details?: Record<string, unknown>;
}

export interface CredentialTypeInfo {
  type: CredentialType;
  requiredFields: string[];
}

// Credential type display names and icons
export const CREDENTIAL_TYPE_INFO: Record<CredentialType, { label: string; icon: string; color: string }> = {
  [CredentialType.GITHUB]: { label: 'GitHub', icon: '🐙', color: 'bg-gray-800' },
  [CredentialType.GITLAB]: { label: 'GitLab', icon: '🦊', color: 'bg-orange-600' },
  [CredentialType.BITBUCKET]: { label: 'Bitbucket', icon: '🪣', color: 'bg-blue-600' },
  [CredentialType.JIRA]: { label: 'Jira', icon: '📋', color: 'bg-blue-500' },
  [CredentialType.JENKINS]: { label: 'Jenkins', icon: '🤖', color: 'bg-red-600' },
  [CredentialType.AWS]: { label: 'AWS', icon: '☁️', color: 'bg-orange-500' },
  [CredentialType.AZURE]: { label: 'Azure', icon: '🔷', color: 'bg-blue-400' },
  [CredentialType.GCP]: { label: 'Google Cloud', icon: '🌐', color: 'bg-red-500' },
  [CredentialType.DATABASE]: { label: 'Database', icon: '💾', color: 'bg-green-600' },
  [CredentialType.SSH_KEY]: { label: 'SSH Key', icon: '🔑', color: 'bg-purple-600' },
  [CredentialType.API_KEY]: { label: 'API Key', icon: '🔐', color: 'bg-yellow-600' },
  [CredentialType.OAUTH_TOKEN]: { label: 'OAuth Token', icon: '🎫', color: 'bg-indigo-600' },
  [CredentialType.NPM]: { label: 'NPM', icon: '📦', color: 'bg-red-700' },
  [CredentialType.DOCKER]: { label: 'Docker', icon: '🐳', color: 'bg-blue-700' },
  [CredentialType.KUBERNETES]: { label: 'Kubernetes', icon: '☸️', color: 'bg-blue-500' },
  [CredentialType.CUSTOM]: { label: 'Custom', icon: '⚙️', color: 'bg-gray-600' },
};

/**
 * List all credentials for the current user
 */
export async function listCredentials(options?: {
  type?: CredentialType;
  activeOnly?: boolean;
  tags?: string[];
}): Promise<{ credentials: Credential[]; total: number }> {
  const params = new URLSearchParams();
  if (options?.type) params.append('type', options.type);
  if (options?.activeOnly !== undefined) params.append('activeOnly', String(options.activeOnly));
  if (options?.tags?.length) params.append('tags', options.tags.join(','));

  const response = await apiClient.get(`/api/credentials?${params.toString()}`);
  return response.data;
}

/**
 * Get a single credential by ID
 */
export async function getCredential(id: string): Promise<{ credential: Credential }> {
  const response = await apiClient.get(`/api/credentials/${id}`);
  return response.data;
}

/**
 * Create a new credential
 */
export async function createCredential(
  request: CreateCredentialRequest
): Promise<{ message: string; credential: Credential }> {
  const response = await apiClient.post('/api/credentials', request);
  return response.data;
}

/**
 * Update an existing credential
 */
export async function updateCredential(
  id: string,
  request: UpdateCredentialRequest
): Promise<{ message: string; credential: Credential }> {
  const response = await apiClient.put(`/api/credentials/${id}`, request);
  return response.data;
}

/**
 * Delete a credential
 */
export async function deleteCredential(id: string): Promise<{ message: string }> {
  const response = await apiClient.delete(`/api/credentials/${id}`);
  return response.data;
}

/**
 * Test credential validity
 */
export async function testCredential(id: string): Promise<{ testResult: CredentialTestResult }> {
  const response = await apiClient.post(`/api/credentials/${id}/test`);
  return response.data;
}

/**
 * Get available credential types with required fields
 */
export async function getCredentialTypes(): Promise<{ types: CredentialTypeInfo[] }> {
  const response = await apiClient.get('/api/credentials/types/list');
  return response.data;
}

/**
 * Get required fields for a credential type
 */
export function getRequiredFields(type: CredentialType): string[] {
  const fields: Record<CredentialType, string[]> = {
    [CredentialType.GITHUB]: ['token'],
    [CredentialType.GITLAB]: ['token'],
    [CredentialType.BITBUCKET]: ['username', 'app_password'],
    [CredentialType.JIRA]: ['email', 'api_token'],
    [CredentialType.JENKINS]: ['username', 'api_token'],
    [CredentialType.AWS]: ['access_key_id', 'secret_access_key'],
    [CredentialType.AZURE]: ['client_id', 'client_secret', 'tenant_id'],
    [CredentialType.GCP]: ['service_account_json'],
    [CredentialType.DATABASE]: ['host', 'port', 'username', 'password', 'database'],
    [CredentialType.SSH_KEY]: ['private_key'],
    [CredentialType.API_KEY]: ['api_key'],
    [CredentialType.OAUTH_TOKEN]: ['access_token'],
    [CredentialType.NPM]: ['token'],
    [CredentialType.DOCKER]: ['username', 'password'],
    [CredentialType.KUBERNETES]: ['kubeconfig'],
    [CredentialType.CUSTOM]: ['value'],
  };
  return fields[type] || [];
}

/**
 * Get field labels for display
 */
export function getFieldLabel(field: string): string {
  const labels: Record<string, string> = {
    token: 'API Token',
    username: 'Username',
    password: 'Password',
    app_password: 'App Password',
    email: 'Email',
    api_token: 'API Token',
    api_key: 'API Key',
    access_key_id: 'Access Key ID',
    secret_access_key: 'Secret Access Key',
    client_id: 'Client ID',
    client_secret: 'Client Secret',
    tenant_id: 'Tenant ID',
    service_account_json: 'Service Account JSON',
    host: 'Host',
    port: 'Port',
    database: 'Database Name',
    private_key: 'Private Key',
    access_token: 'Access Token',
    kubeconfig: 'Kubeconfig',
    value: 'Value',
  };
  return labels[field] || field.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Check if a field should use a textarea
 */
export function isTextareaField(field: string): boolean {
  return ['private_key', 'service_account_json', 'kubeconfig', 'value'].includes(field);
}

/**
 * Check if a field should be a password input
 */
export function isPasswordField(field: string): boolean {
  return ['token', 'password', 'app_password', 'api_token', 'api_key', 'secret_access_key', 'client_secret', 'access_token'].includes(field);
}
