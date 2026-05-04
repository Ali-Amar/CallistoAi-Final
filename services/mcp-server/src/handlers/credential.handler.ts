/**
 * Credential MCP Handler
 * Handles credential-related MCP tool calls
 * IMPORTANT: Never exposes actual credential values to LLM
 */

import { logger } from '../utils/logger.js';

export class CredentialHandler {
  private apiBaseUrl: string;

  constructor() {
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';
  }

  async handleListCredentials(args: {
    type?: string;
    activeOnly?: boolean;
  }): Promise<any> {
    logger.info('Listing credentials (placeholders only)');

    try {
      const params = new URLSearchParams();
      if (args.type) params.append('type', args.type);
      if (args.activeOnly !== undefined) params.append('activeOnly', String(args.activeOnly));

      const response = await fetch(
        `${this.apiBaseUrl}/api/credentials?${params.toString()}`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to list credentials: ${response.status}`);
      }

      const result = await response.json() as { credentials: any[]; total: number };

      // Only return placeholders and metadata, never values
      return {
        success: true,
        credentials: result.credentials.map((c: any) => ({
          id: c.id,
          name: c.name,
          type: c.type,
          placeholder: c.placeholder,
          description: c.description,
          isActive: c.isActive,
          isValid: c.isValid,
          usageCount: c.usageCount,
          lastTestedAt: c.lastTestedAt,
        })),
        total: result.total,
        note: 'Use placeholders in build configurations. Actual values are never exposed.',
      };
    } catch (error: any) {
      logger.error('List credentials failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetCredentialPlaceholder(args: { credentialId: string }): Promise<any> {
    logger.info('Getting credential placeholder', { credentialId: args.credentialId });

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/credentials/${args.credentialId}`,
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        if (response.status === 404) {
          return {
            success: false,
            error: 'Credential not found',
          };
        }
        throw new Error(`Failed to get credential: ${response.status}`);
      }

      const result = await response.json() as { credential: { placeholder: string; type: string; name: string; isActive: boolean } };

      return {
        success: true,
        placeholder: result.credential.placeholder,
        type: result.credential.type,
        name: result.credential.name,
        isActive: result.credential.isActive,
        usage: `Use ${result.credential.placeholder} in your build configuration`,
      };
    } catch (error: any) {
      logger.error('Get credential placeholder failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleCheckCredentialStatus(args: {
    credentialId?: string;
    placeholder?: string;
  }): Promise<any> {
    logger.info('Checking credential status');

    if (!args.credentialId && !args.placeholder) {
      return {
        success: false,
        error: 'Either credentialId or placeholder must be provided',
      };
    }

    try {
      let credentialId = args.credentialId;

      // If only placeholder provided, need to look up the credential
      if (!credentialId && args.placeholder) {
        const listResponse = await fetch(
          `${this.apiBaseUrl}/api/credentials`,
          {
            headers: { 'Content-Type': 'application/json' },
          }
        );

        if (listResponse.ok) {
          const list = await listResponse.json() as { credentials: any[] };
          const found = list.credentials.find((c: any) => c.placeholder === args.placeholder);
          if (found) {
            credentialId = found.id;
          }
        }
      }

      if (!credentialId) {
        return {
          success: false,
          error: 'Credential not found',
        };
      }

      // Test the credential
      const testResponse = await fetch(
        `${this.apiBaseUrl}/api/credentials/${credentialId}/test`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!testResponse.ok) {
        throw new Error(`Failed to test credential: ${testResponse.status}`);
      }

      const result = await testResponse.json() as { testResult: { success: boolean; message: string; testedAt: string } };

      return {
        success: true,
        status: result.testResult.success ? 'valid' : 'invalid',
        message: result.testResult.message,
        testedAt: result.testResult.testedAt,
      };
    } catch (error: any) {
      logger.error('Check credential status failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async handleGetCredentialTypes(args: {}): Promise<any> {
    logger.info('Getting credential types');

    try {
      const response = await fetch(
        `${this.apiBaseUrl}/api/credentials/types/list`,
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get credential types: ${response.status}`);
      }

      const result = await response.json() as { types: any[] };

      return {
        success: true,
        types: result.types,
        note: 'Ask the user to add credentials through the UI at /credentials',
      };
    } catch (error: any) {
      logger.error('Get credential types failed', { error: error.message });
      
      // Return hardcoded types as fallback
      return {
        success: true,
        types: [
          { type: 'github', requiredFields: ['token'], description: 'GitHub personal access token' },
          { type: 'gitlab', requiredFields: ['token'], description: 'GitLab personal access token' },
          { type: 'aws', requiredFields: ['access_key_id', 'secret_access_key'], description: 'AWS credentials' },
          { type: 'jenkins', requiredFields: ['username', 'api_token'], description: 'Jenkins credentials' },
          { type: 'docker', requiredFields: ['username', 'password'], description: 'Docker registry credentials' },
          { type: 'npm', requiredFields: ['token'], description: 'NPM auth token' },
          { type: 'database', requiredFields: ['host', 'port', 'username', 'password', 'database'], description: 'Database connection' },
          { type: 'api_key', requiredFields: ['api_key'], description: 'Generic API key' },
          { type: 'ssh_key', requiredFields: ['private_key'], description: 'SSH private key' },
          { type: 'custom', requiredFields: ['value'], description: 'Custom credential' },
        ],
        note: 'Ask the user to add credentials through the UI at /credentials',
      };
    }
  }

  async handleSuggestCredentialsForRepo(args: {
    projectType: string;
    hasDocker?: boolean;
    deployTarget?: string;
  }): Promise<any> {
    logger.info('Suggesting credentials for repo', { projectType: args.projectType });

    const suggestions: Array<{ type: string; reason: string; priority: 'required' | 'recommended' | 'optional' }> = [];

    // Base suggestions for all projects
    suggestions.push({
      type: 'github',
      reason: 'Required for cloning private repositories and pushing artifacts',
      priority: 'required',
    });

    // Project type specific
    if (args.projectType === 'nodejs') {
      suggestions.push({
        type: 'npm',
        reason: 'Required for publishing to NPM or accessing private packages',
        priority: 'recommended',
      });
    }

    if (args.projectType === 'python') {
      suggestions.push({
        type: 'api_key',
        reason: 'PyPI API token for publishing Python packages',
        priority: 'recommended',
      });
    }

    if (args.projectType === 'java') {
      suggestions.push({
        type: 'api_key',
        reason: 'Maven Central credentials for publishing Java artifacts',
        priority: 'optional',
      });
    }

    // Docker
    if (args.hasDocker) {
      suggestions.push({
        type: 'docker',
        reason: 'Required for pushing images to Docker registries',
        priority: 'required',
      });
    }

    // Deployment targets
    if (args.deployTarget === 'aws') {
      suggestions.push({
        type: 'aws',
        reason: 'Required for deploying to AWS services',
        priority: 'required',
      });
    } else if (args.deployTarget === 'azure') {
      suggestions.push({
        type: 'azure',
        reason: 'Required for deploying to Azure services',
        priority: 'required',
      });
    } else if (args.deployTarget === 'kubernetes' || args.deployTarget === 'k8s') {
      suggestions.push({
        type: 'kubernetes',
        reason: 'Kubeconfig for Kubernetes deployments',
        priority: 'required',
      });
    }

    // Jenkins
    suggestions.push({
      type: 'jenkins',
      reason: 'For triggering and monitoring Jenkins builds',
      priority: 'optional',
    });

    return {
      success: true,
      projectType: args.projectType,
      suggestions,
      action: 'Add these credentials at /credentials before triggering builds',
    };
  }
}
