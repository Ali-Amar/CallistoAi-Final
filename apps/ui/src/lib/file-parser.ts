/**
 * File Parser Utilities
 * Parse various file formats to extract credentials and key-value pairs
 */

import { CredentialType } from '@/api/credentials';

// Type declarations for optional dependencies
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PDFJSLib = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MammothLib = any;

export interface ParsedCredential {
  name: string;
  type: CredentialType;
  value: string;
  source: string;
  field: string;
  confidence: number;
}

export interface ParseResult {
  success: boolean;
  credentials: ParsedCredential[];
  rawData: Record<string, string>;
  errors: string[];
  warnings: string[];
}

// Credential key patterns for auto-detection
const CREDENTIAL_PATTERNS: Record<string, { type: CredentialType; field: string; confidence: number }> = {
  // GitHub
  'github_token': { type: CredentialType.GITHUB, field: 'token', confidence: 0.95 },
  'gh_token': { type: CredentialType.GITHUB, field: 'token', confidence: 0.90 },
  'github_pat': { type: CredentialType.GITHUB, field: 'token', confidence: 0.95 },
  'github_personal_access_token': { type: CredentialType.GITHUB, field: 'token', confidence: 0.98 },
  
  // AWS
  'aws_access_key_id': { type: CredentialType.AWS, field: 'accessKeyId', confidence: 0.98 },
  'aws_secret_access_key': { type: CredentialType.AWS, field: 'secretAccessKey', confidence: 0.98 },
  'aws_region': { type: CredentialType.AWS, field: 'region', confidence: 0.85 },
  'aws_session_token': { type: CredentialType.AWS, field: 'sessionToken', confidence: 0.90 },
  
  // GCP
  'google_application_credentials': { type: CredentialType.GCP, field: 'serviceAccountKey', confidence: 0.95 },
  'gcp_project_id': { type: CredentialType.GCP, field: 'projectId', confidence: 0.90 },
  'gcp_service_account': { type: CredentialType.GCP, field: 'serviceAccountKey', confidence: 0.90 },
  'google_cloud_project': { type: CredentialType.GCP, field: 'projectId', confidence: 0.85 },
  
  // Azure
  'azure_subscription_id': { type: CredentialType.AZURE, field: 'subscriptionId', confidence: 0.95 },
  'azure_tenant_id': { type: CredentialType.AZURE, field: 'tenantId', confidence: 0.95 },
  'azure_client_id': { type: CredentialType.AZURE, field: 'clientId', confidence: 0.95 },
  'azure_client_secret': { type: CredentialType.AZURE, field: 'clientSecret', confidence: 0.95 },
  
  // Jenkins
  'jenkins_url': { type: CredentialType.JENKINS, field: 'url', confidence: 0.90 },
  'jenkins_user': { type: CredentialType.JENKINS, field: 'username', confidence: 0.90 },
  'jenkins_token': { type: CredentialType.JENKINS, field: 'apiToken', confidence: 0.95 },
  'jenkins_api_token': { type: CredentialType.JENKINS, field: 'apiToken', confidence: 0.98 },
  
  // Docker
  'docker_username': { type: CredentialType.DOCKER, field: 'username', confidence: 0.90 },
  'docker_password': { type: CredentialType.DOCKER, field: 'password', confidence: 0.90 },
  'docker_registry': { type: CredentialType.DOCKER, field: 'registry', confidence: 0.85 },
  'dockerhub_token': { type: CredentialType.DOCKER, field: 'password', confidence: 0.90 },
  
  // Kubernetes
  'kubeconfig': { type: CredentialType.KUBERNETES, field: 'kubeconfig', confidence: 0.95 },
  'kube_config': { type: CredentialType.KUBERNETES, field: 'kubeconfig', confidence: 0.90 },
  'k8s_token': { type: CredentialType.KUBERNETES, field: 'token', confidence: 0.90 },
  'kubernetes_token': { type: CredentialType.KUBERNETES, field: 'token', confidence: 0.95 },
  
  // Database
  'database_url': { type: CredentialType.DATABASE, field: 'connectionString', confidence: 0.95 },
  'db_host': { type: CredentialType.DATABASE, field: 'host', confidence: 0.85 },
  'db_port': { type: CredentialType.DATABASE, field: 'port', confidence: 0.85 },
  'db_user': { type: CredentialType.DATABASE, field: 'username', confidence: 0.85 },
  'db_password': { type: CredentialType.DATABASE, field: 'password', confidence: 0.90 },
  'db_name': { type: CredentialType.DATABASE, field: 'database', confidence: 0.85 },
  'postgres_url': { type: CredentialType.DATABASE, field: 'connectionString', confidence: 0.95 },
  'mongodb_uri': { type: CredentialType.DATABASE, field: 'connectionString', confidence: 0.95 },
  'redis_url': { type: CredentialType.DATABASE, field: 'connectionString', confidence: 0.90 },
  
  // SSH
  'ssh_private_key': { type: CredentialType.SSH_KEY, field: 'privateKey', confidence: 0.98 },
  'ssh_key': { type: CredentialType.SSH_KEY, field: 'privateKey', confidence: 0.90 },
  'id_rsa': { type: CredentialType.SSH_KEY, field: 'privateKey', confidence: 0.85 },
  
  // NPM
  'npm_token': { type: CredentialType.NPM, field: 'token', confidence: 0.95 },
  'npmrc_token': { type: CredentialType.NPM, field: 'token', confidence: 0.90 },
  
  // GitLab
  'gitlab_token': { type: CredentialType.GITLAB, field: 'token', confidence: 0.95 },
  'gitlab_private_token': { type: CredentialType.GITLAB, field: 'token', confidence: 0.98 },
  
  // Bitbucket
  'bitbucket_token': { type: CredentialType.BITBUCKET, field: 'appPassword', confidence: 0.90 },
  'bitbucket_app_password': { type: CredentialType.BITBUCKET, field: 'appPassword', confidence: 0.95 },
  
  // Jira
  'jira_token': { type: CredentialType.JIRA, field: 'apiToken', confidence: 0.90 },
  'jira_api_token': { type: CredentialType.JIRA, field: 'apiToken', confidence: 0.95 },
  
  // Generic API Keys
  'api_key': { type: CredentialType.API_KEY, field: 'apiKey', confidence: 0.80 },
  'api_token': { type: CredentialType.API_KEY, field: 'apiKey', confidence: 0.80 },
  'access_token': { type: CredentialType.OAUTH_TOKEN, field: 'accessToken', confidence: 0.85 },
  'refresh_token': { type: CredentialType.OAUTH_TOKEN, field: 'refreshToken', confidence: 0.85 },
};

/**
 * Parse .env file content
 */
export function parseEnvFile(content: string, fileName: string): ParseResult {
  const credentials: ParsedCredential[] = [];
  const rawData: Record<string, string> = {};
  const errors: string[] = [];
  const warnings: string[] = [];

  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Skip empty lines and comments
    if (!line || line.startsWith('#')) continue;

    // Parse KEY=VALUE format
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match) {
      const [, key, rawValue] = match;
      // Remove surrounding quotes if present
      let value = rawValue.trim();
      if ((value.startsWith('"') && value.endsWith('"')) || 
          (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }

      rawData[key] = value;

      // Try to detect credential type
      const normalizedKey = key.toLowerCase();
      const pattern = CREDENTIAL_PATTERNS[normalizedKey];
      
      if (pattern) {
        credentials.push({
          name: key,
          type: pattern.type,
          value,
          source: fileName,
          field: pattern.field,
          confidence: pattern.confidence,
        });
      } else if (normalizedKey.includes('key') || 
                 normalizedKey.includes('secret') || 
                 normalizedKey.includes('token') ||
                 normalizedKey.includes('password')) {
        // Generic credential detection
        credentials.push({
          name: key,
          type: CredentialType.CUSTOM,
          value,
          source: fileName,
          field: 'value',
          confidence: 0.6,
        });
        warnings.push(`Detected potential credential: ${key} (low confidence)`);
      }
    } else {
      warnings.push(`Line ${i + 1}: Could not parse "${line.substring(0, 30)}..."`);
    }
  }

  return {
    success: true,
    credentials,
    rawData,
    errors,
    warnings,
  };
}

/**
 * Parse plain text file (KEY=VALUE or KEY: VALUE format)
 */
export function parseTxtFile(content: string, fileName: string): ParseResult {
  const credentials: ParsedCredential[] = [];
  const rawData: Record<string, string> = {};
  const errors: string[] = [];
  const warnings: string[] = [];

  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;

    // Try KEY=VALUE format first
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*[=:]\s*(.*)$/);
    if (match) {
      const [, key, value] = match;
      rawData[key] = value.trim();

      const normalizedKey = key.toLowerCase();
      const pattern = CREDENTIAL_PATTERNS[normalizedKey];

      if (pattern) {
        credentials.push({
          name: key,
          type: pattern.type,
          value: value.trim(),
          source: fileName,
          field: pattern.field,
          confidence: pattern.confidence,
        });
      } else if (normalizedKey.includes('key') || 
                 normalizedKey.includes('secret') || 
                 normalizedKey.includes('token') ||
                 normalizedKey.includes('password')) {
        credentials.push({
          name: key,
          type: CredentialType.CUSTOM,
          value: value.trim(),
          source: fileName,
          field: 'value',
          confidence: 0.5,
        });
      }
    }
  }

  return {
    success: true,
    credentials,
    rawData,
    errors,
    warnings,
  };
}

/**
 * Parse PDF file content (requires pdfjs-dist)
 */
export async function parsePdfFile(file: File): Promise<ParseResult> {
  const errors: string[] = [];
  
  try {
    // Dynamic import of pdf.js
    const pdfjsLib: PDFJSLib = await import('pdfjs-dist');
    
    // Set worker path
    pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
    
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    
    let fullText = '';
    
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: unknown) => {
          const textItem = item as { str?: string };
          return textItem.str || '';
        })
        .join(' ');
      fullText += pageText + '\n';
    }

    // Parse the extracted text as plain text
    return parseTxtFile(fullText, file.name);
  } catch (error) {
    errors.push(`Failed to parse PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return {
      success: false,
      credentials: [],
      rawData: {},
      errors,
      warnings: [],
    };
  }
}

/**
 * Parse DOCX file content (requires mammoth)
 */
export async function parseDocxFile(file: File): Promise<ParseResult> {
  const errors: string[] = [];
  
  try {
    // Dynamic import of mammoth
    // @ts-expect-error - mammoth is an optional dependency
    const mammoth: MammothLib = await import('mammoth');
    
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    
    // Parse the extracted text as plain text
    return parseTxtFile(result.value, file.name);
  } catch (error) {
    errors.push(`Failed to parse DOCX: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return {
      success: false,
      credentials: [],
      rawData: {},
      errors,
      warnings: [],
    };
  }
}

/**
 * Detect file type and parse accordingly
 */
export async function parseFile(file: File): Promise<ParseResult> {
  const fileName = file.name.toLowerCase();
  const extension = fileName.split('.').pop() || '';

  if (extension === 'env' || fileName === '.env' || fileName.startsWith('.env')) {
    const content = await file.text();
    return parseEnvFile(content, file.name);
  }

  if (extension === 'txt') {
    const content = await file.text();
    return parseTxtFile(content, file.name);
  }

  if (extension === 'pdf') {
    return parsePdfFile(file);
  }

  if (extension === 'docx') {
    return parseDocxFile(file);
  }

  // Try to read as text for unknown extensions
  try {
    const content = await file.text();
    return parseTxtFile(content, file.name);
  } catch {
    return {
      success: false,
      credentials: [],
      rawData: {},
      errors: [`Unsupported file type: ${extension}`],
      warnings: [],
    };
  }
}

/**
 * Group parsed credentials by type for easier processing
 */
export function groupCredentialsByType(
  credentials: ParsedCredential[]
): Record<CredentialType, ParsedCredential[]> {
  const grouped: Record<CredentialType, ParsedCredential[]> = {} as Record<CredentialType, ParsedCredential[]>;

  for (const cred of credentials) {
    if (!grouped[cred.type]) {
      grouped[cred.type] = [];
    }
    grouped[cred.type].push(cred);
  }

  return grouped;
}

/**
 * Generate a suggested credential name from parsed data
 */
export function generateCredentialName(type: CredentialType, source: string): string {
  const baseName = source.replace(/\.[^/.]+$/, ''); // Remove extension
  const typeLabel = type.replace(/_/g, '-');
  return `${baseName}-${typeLabel}`.toLowerCase();
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Validate file before processing
 */
export function validateFile(
  file: File,
  options: { maxSize?: number; acceptedTypes?: string[] } = {}
): { valid: boolean; error?: string } {
  const { maxSize = 10 * 1024 * 1024, acceptedTypes } = options; // 10MB default

  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File too large. Maximum size is ${formatFileSize(maxSize)}`,
    };
  }

  if (acceptedTypes && acceptedTypes.length > 0) {
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const isEnvFile = file.name.toLowerCase().startsWith('.env');
    const isAccepted = acceptedTypes.some((type) => {
      const cleanType = type.replace('.', '').toLowerCase();
      return extension === cleanType || (cleanType === 'env' && isEnvFile);
    });

    if (!isAccepted) {
      return {
        valid: false,
        error: `File type not accepted. Allowed: ${acceptedTypes.join(', ')}`,
      };
    }
  }

  return { valid: true };
}
