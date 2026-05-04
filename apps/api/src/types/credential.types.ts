/**
 * Credential Types
 * TypeScript definitions for secure credential management
 */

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

export interface CredentialMetadata {
  id: string;
  userId: string;
  name: string;
  description?: string;
  type: CredentialType;
  placeholder: string;
  createdAt: Date;
  updatedAt: Date;
  lastAccessedAt?: Date;
  lastTestedAt?: Date;
  isActive: boolean;
  isValid?: boolean;
  expiresAt?: Date;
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
  testedAt: Date;
  details?: Record<string, any>;
}

export interface ResolvedCredential {
  placeholder: string;
  value: Record<string, string>;
  resolvedAt: Date;
  expiresIn?: number;
}

// Placeholder format by credential type
export const PLACEHOLDER_FORMATS: Record<CredentialType, string> = {
  [CredentialType.GITHUB]: 'GITHUB_TOKEN',
  [CredentialType.GITLAB]: 'GITLAB_TOKEN',
  [CredentialType.BITBUCKET]: 'BITBUCKET_TOKEN',
  [CredentialType.JIRA]: 'JIRA_API_TOKEN',
  [CredentialType.JENKINS]: 'JENKINS_API_TOKEN',
  [CredentialType.AWS]: 'AWS_CREDENTIALS',
  [CredentialType.AZURE]: 'AZURE_CREDENTIALS',
  [CredentialType.GCP]: 'GCP_CREDENTIALS',
  [CredentialType.DATABASE]: 'DB_CREDENTIALS',
  [CredentialType.SSH_KEY]: 'SSH_KEY',
  [CredentialType.API_KEY]: 'API_KEY',
  [CredentialType.OAUTH_TOKEN]: 'OAUTH_TOKEN',
  [CredentialType.NPM]: 'NPM_TOKEN',
  [CredentialType.DOCKER]: 'DOCKER_CREDENTIALS',
  [CredentialType.KUBERNETES]: 'KUBE_CONFIG',
  [CredentialType.CUSTOM]: 'CUSTOM_CREDENTIAL',
};

// Required fields by credential type
export const REQUIRED_FIELDS: Record<CredentialType, string[]> = {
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

/**
 * Generate placeholder name from credential type and name
 */
export function generatePlaceholder(type: CredentialType, name: string): string {
  const prefix = PLACEHOLDER_FORMATS[type];
  const safeName = name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  
  return `\${${prefix}_${safeName}}`;
}

/**
 * Parse placeholder to extract type and name
 */
export function parsePlaceholder(placeholder: string): { type: string; name: string } | null {
  const match = placeholder.match(/\$\{([A-Z_]+)_([A-Z0-9_]+)\}/);
  if (!match || !match[1] || !match[2]) return null;
  
  return {
    type: match[1],
    name: match[2],
  };
}

/**
 * Validate credential data against required fields
 */
export function validateCredentialData(
  type: CredentialType,
  data: Record<string, string>
): { valid: boolean; missingFields: string[] } {
  const required = REQUIRED_FIELDS[type] || [];
  const missingFields = required.filter((field) => !data[field]);
  
  return {
    valid: missingFields.length === 0,
    missingFields,
  };
}
