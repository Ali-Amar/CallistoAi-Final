/**
 * Integration MCP Handler
 * Handles cloud provider integration-related MCP tool calls
 */

import { logger } from '../utils/logger.js';

export class IntegrationHandler {
  private apiBaseUrl: string;

  constructor() {
    this.apiBaseUrl = process.env.API_URL || 'http://localhost:3000';
  }

  /**
   * Create a new integration from documentation URL
   */
  async handleCreateIntegration(args: {
    name: string;
    provider: string;
    type: 'documentation' | 'api' | 'cli' | 'iac';
    sourceUrl: string;
    description?: string;
  }, authToken?: string): Promise<any> {
    logger.info('Creating integration', { name: args.name, provider: args.provider });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(args),
      });

      if (!response.ok) {
        const error = await response.json() as { error: string };
        throw new Error(error.error || `Failed to create integration: ${response.status}`);
      }

      const result = await response.json() as Record<string, any>;
      return {
        success: true,
        ...result,
      };
    } catch (error: any) {
      logger.error('Create integration failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * List integrations with optional filters
   */
  async handleListIntegrations(args: {
    provider?: string;
    type?: string;
    status?: string;
    search?: string;
  }, authToken?: string): Promise<any> {
    logger.info('Listing integrations', { filters: args });

    try {
      const params = new URLSearchParams();
      if (args.provider) params.append('provider', args.provider);
      if (args.type) params.append('type', args.type);
      if (args.status) params.append('status', args.status);
      if (args.search) params.append('search', args.search);

      const response = await fetch(`${this.apiBaseUrl}/api/integrations?${params.toString()}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to list integrations: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('List integrations failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get a specific integration by ID
   */
  async handleGetIntegration(args: { integrationId: string }, authToken?: string): Promise<any> {
    logger.info('Getting integration', { id: args.integrationId });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations/${args.integrationId}`, {
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to get integration: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Get integration failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Delete an integration
   */
  async handleDeleteIntegration(args: { integrationId: string }, authToken?: string): Promise<any> {
    logger.info('Deleting integration', { id: args.integrationId });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations/${args.integrationId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to delete integration: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Delete integration failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get instructions from an integration
   */
  async handleGetIntegrationInstructions(args: { integrationId: string }, authToken?: string): Promise<any> {
    logger.info('Getting integration instructions', { id: args.integrationId });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations/${args.integrationId}/instructions`, {
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to get instructions: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Get instructions failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get IaC templates from an integration
   */
  async handleGetIaCTemplate(args: { 
    integrationId: string;
    format?: string;
  }, authToken?: string): Promise<any> {
    logger.info('Getting IaC template', { id: args.integrationId, format: args.format });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations/${args.integrationId}/iac-templates`, {
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to get IaC templates: ${response.status}`);
      }

      const result = await response.json() as { templates: any[] };
      
      // Filter by format if specified
      if (args.format && result.templates) {
        const filtered = result.templates.filter((t: any) => t.format === args.format);
        return {
          success: true,
          templates: filtered.length > 0 ? filtered : result.templates,
        };
      }

      return result;
    } catch (error: any) {
      logger.error('Get IaC template failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Search cloud provider documentation
   */
  async handleSearchCloudDocs(args: {
    provider: string;
    query: string;
  }, authToken?: string): Promise<any> {
    logger.info('Searching cloud docs', { provider: args.provider, query: args.query });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations/search-docs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(args),
      });

      if (!response.ok) {
        const error = await response.json() as { error: string };
        throw new Error(error.error || `Search failed: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Search cloud docs failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Generate IaC template from documentation URL
   */
  async handleGenerateIaC(args: {
    docUrl: string;
    resourceType: string;
    format?: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
  }, authToken?: string): Promise<any> {
    logger.info('Generating IaC template', { docUrl: args.docUrl, resourceType: args.resourceType });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations/generate-iac`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify(args),
      });

      if (!response.ok) {
        const error = await response.json() as { error: string };
        throw new Error(error.error || `Generation failed: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Generate IaC failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get integration statistics
   */
  async handleGetIntegrationStats(authToken?: string): Promise<any> {
    logger.info('Getting integration stats');

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations/stats`, {
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to get stats: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Get integration stats failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Reprocess an integration
   */
  async handleReprocessIntegration(args: { integrationId: string }, authToken?: string): Promise<any> {
    logger.info('Reprocessing integration', { id: args.integrationId });

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/integrations/reprocess/${args.integrationId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {}),
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to reprocess: ${response.status}`);
      }

      return await response.json();
    } catch (error: any) {
      logger.error('Reprocess integration failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Deploy using integration instructions
   */
  async handleDeployWithIntegration(args: {
    integrationId: string;
    action: 'deploy' | 'configure' | 'authenticate' | 'setup';
    parameters?: Record<string, string>;
  }, authToken?: string): Promise<any> {
    logger.info('Deploying with integration', { id: args.integrationId, action: args.action });

    try {
      // First get the integration's instructions
      const integration = await this.handleGetIntegration({ integrationId: args.integrationId }, authToken);
      
      if (!integration.success && !integration.integration) {
        throw new Error('Integration not found');
      }

      const instructions = integration.integration?.instructions || [];
      
      // Find instructions matching the action
      const relevantInstructions = instructions.filter((inst: any) => 
        inst.action?.toLowerCase() === args.action.toLowerCase()
      );

      if (relevantInstructions.length === 0) {
        return {
          success: false,
          error: `No instructions found for action: ${args.action}`,
          availableActions: [...new Set(instructions.map((i: any) => i.action))],
        };
      }

      // Substitute parameters in commands
      const processedInstructions = relevantInstructions.map((inst: any) => {
        let command = inst.cliCommand || '';
        if (args.parameters) {
          Object.entries(args.parameters).forEach(([key, value]) => {
            command = command.replace(new RegExp(key, 'g'), value);
          });
        }
        return {
          ...inst,
          processedCommand: command,
        };
      });

      return {
        success: true,
        action: args.action,
        instructions: processedInstructions,
        message: 'Instructions prepared for execution. Review commands before running.',
      };
    } catch (error: any) {
      logger.error('Deploy with integration failed', { error: error.message });
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Extract content from documentation URLs
   */
  async handleExtractDocContent(args: { urls: string[] }, authToken?: string): Promise<any> {
    logger.info('Extracting doc content', { urls: args.urls });

    // For now, this would call the Tavily extract endpoint through our API
    // In a real implementation, this would be a dedicated endpoint
    return {
      success: true,
      message: 'Use create_integration to extract and process documentation',
      urls: args.urls,
    };
  }

  /**
   * Analyze documentation for instructions
   */
  async handleAnalyzeDocForInstructions(args: {
    docUrl: string;
    targetAction: string;
  }, authToken?: string): Promise<any> {
    logger.info('Analyzing doc for instructions', { url: args.docUrl, action: args.targetAction });

    // Create a temporary integration to analyze the doc
    const integration = await this.handleCreateIntegration({
      name: `Analysis: ${args.targetAction}`,
      provider: this.detectProvider(args.docUrl),
      type: 'documentation',
      sourceUrl: args.docUrl,
      description: `Analyzing for: ${args.targetAction}`,
    }, authToken);

    if (integration.success && integration.integration) {
      return {
        success: true,
        integrationId: integration.integration.id,
        message: 'Integration created. Instructions will be available once processing completes.',
        status: integration.integration.status,
      };
    }

    return integration;
  }

  /**
   * Detect provider identifier from URL
   */
  private detectProvider(url: string): string {
    try {
      const hostname = new URL(url).hostname.toLowerCase();
      const normalized = hostname.replace(/^www\./, '');
      const firstSegment = normalized.split('.')[0];
      return firstSegment || 'custom';
    } catch {
      return 'custom';
    }
  }
}

export const integrationHandler = new IntegrationHandler();
