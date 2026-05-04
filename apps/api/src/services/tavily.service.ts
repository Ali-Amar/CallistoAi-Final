/**
 * Tavily Service
 * Handles integration with Tavily API for web search, content extraction, and crawling
 * Used for cloud provider documentation analysis and IaC instruction generation
 */

import axios, { type AxiosInstance } from 'axios';
import { logger } from '../utils/logger.js';

export interface TavilySearchOptions {
  query: string;
  searchDepth?: 'basic' | 'advanced';
  topic?: 'general' | 'news' | 'finance';
  maxResults?: number;
  includeAnswers?: boolean;
  includeRawContent?: boolean;
  includeDomains?: string[];
  excludeDomains?: string[];
}

export interface TavilySearchResult {
  title: string;
  url: string;
  content: string;
  rawContent?: string;
  score: number;
  publishedDate?: string;
}

export interface TavilySearchResponse {
  query: string;
  answer?: string;
  results: TavilySearchResult[];
  responseTime: number;
}

export interface TavilyExtractOptions {
  urls: string[];
  includeRawContent?: boolean;
}

export interface TavilyExtractResult {
  url: string;
  rawContent: string;
  metadata?: Record<string, any>;
}

export interface TavilyExtractResponse {
  results: TavilyExtractResult[];
  failedResults: { url: string; error: string }[];
}

export interface TavilyCrawlOptions {
  url: string;
  maxDepth?: number;
  maxPages?: number;
  allowedDomains?: string[];
}

export interface TavilyCrawlResult {
  baseUrl: string;
  pages: {
    url: string;
    content: string;
    title: string;
    depth: number;
  }[];
  totalPages: number;
}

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
  format: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';
  content: string;
  resources: string[];
  variables: Record<string, any>;
  outputs: Record<string, string>;
}

class TavilyService {
  private client: AxiosInstance;
  private apiKey: string;
  private baseUrl: string = 'https://api.tavily.com';

  constructor() {
    this.apiKey = process.env.TAVILY_API_KEY || '';
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      timeout: 60000,
    });
  }

  /**
   * Check if Tavily service is configured
   */
  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  /**
   * Search the web using Tavily API
   */
  async search(options: TavilySearchOptions): Promise<TavilySearchResponse> {
    try {
      if (!this.isConfigured()) {
        throw new Error('Tavily API key not configured');
      }

      const response = await this.client.post('/search', {
        query: options.query,
        search_depth: options.searchDepth || 'advanced',
        topic: options.topic || 'general',
        max_results: options.maxResults || 10,
        include_answer: options.includeAnswers ?? true,
        include_raw_content: options.includeRawContent ?? false,
        include_domains: options.includeDomains,
        exclude_domains: options.excludeDomains,
      });

      logger.info('Tavily search completed', { query: options.query, resultsCount: response.data.results?.length });

      return {
        query: options.query,
        answer: response.data.answer,
        results: response.data.results.map((r: any) => ({
          title: r.title,
          url: r.url,
          content: r.content,
          rawContent: r.raw_content,
          score: r.score,
          publishedDate: r.published_date,
        })),
        responseTime: response.data.response_time,
      };
    } catch (error) {
      logger.error('Tavily search failed', { error, query: options.query });
      throw error;
    }
  }

  /**
   * Extract content from URLs using Tavily API
   */
  async extract(options: TavilyExtractOptions): Promise<TavilyExtractResponse> {
    try {
      if (!this.isConfigured()) {
        throw new Error('Tavily API key not configured');
      }

      const response = await this.client.post('/extract', {
        urls: options.urls,
        include_raw_content: options.includeRawContent ?? true,
      });

      logger.info('Tavily extract completed', { urlsCount: options.urls.length });

      return {
        results: response.data.results.map((r: any) => ({
          url: r.url,
          rawContent: r.raw_content,
          metadata: r.metadata,
        })),
        failedResults: response.data.failed_results || [],
      };
    } catch (error) {
      logger.error('Tavily extract failed', { error, urls: options.urls });
      throw error;
    }
  }

  /**
   * Search cloud provider documentation
   */
  async searchCloudDocs(
    provider: string,
    query: string
  ): Promise<TavilySearchResponse> {
    const normalizedProvider = provider.trim().toLowerCase();
    const inferredDomain = normalizedProvider.includes('.') ? [normalizedProvider] : undefined;

    return this.search({
      query: `${provider} ${query}`,
      searchDepth: 'advanced',
      maxResults: 15,
      includeAnswers: true,
      includeRawContent: true,
      includeDomains: inferredDomain,
    });
  }

  /**
   * Analyze documentation and extract API instructions
   */
  async analyzeDocumentationForInstructions(
    docUrl: string,
    targetAction: string
  ): Promise<CloudProviderInstruction[]> {
    try {
      // First extract the documentation content
      const extractResult = await this.extract({ urls: [docUrl], includeRawContent: true });

      if (extractResult.results.length === 0) {
        throw new Error('Failed to extract documentation content');
      }

      const docContent = extractResult.results[0]!.rawContent;

      // Detect cloud provider from URL
      const provider = this.detectProvider(docUrl);

      // Search for related API documentation
      const searchResult = await this.search({
        query: `${provider} ${targetAction} API reference REST JSON`,
        searchDepth: 'advanced',
        maxResults: 5,
        includeRawContent: true,
        includeDomains: this.getProviderDomains(provider),
      });

      // Parse and extract instructions
      const instructions = this.parseInstructionsFromContent(
        provider,
        targetAction,
        docContent,
        searchResult
      );

      logger.info('Documentation analysis completed', {
        provider,
        action: targetAction,
        instructionsCount: instructions.length,
      });

      return instructions;
    } catch (error) {
      logger.error('Documentation analysis failed', { error, docUrl, targetAction });
      throw error;
    }
  }

  /**
   * Generate IaC template from documentation
   */
  async generateIaCTemplate(
    docUrl: string,
    resourceType: string,
    format: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml' = 'terraform'
  ): Promise<IaCTemplate> {
    try {
      const provider = this.detectProvider(docUrl);

      // Fallback mode when Tavily is not configured: still generate a usable template.
      if (!this.isConfigured()) {
        const template = this.generateTemplate(provider, resourceType, format, '', {
          query: '',
          results: [],
          responseTime: 0,
        });

        logger.info('IaC template generated in fallback mode (Tavily not configured)', {
          provider,
          resourceType,
          format,
        });

        return template;
      }

      // Extract documentation content
      const extractResult = await this.extract({ urls: [docUrl], includeRawContent: true });

      if (extractResult.results.length === 0) {
        throw new Error('Failed to extract documentation content');
      }

      // Search for IaC examples
      const iacSearchQuery = `${provider} ${resourceType} ${format} example template`;
      const iacResults = await this.search({
        query: iacSearchQuery,
        searchDepth: 'advanced',
        maxResults: 10,
        includeRawContent: true,
      });

      // Generate the template
      const template = this.generateTemplate(
        provider,
        resourceType,
        format,
        extractResult.results[0]!.rawContent,
        iacResults
      );

      logger.info('IaC template generated', { provider, resourceType, format });

      return template;
    } catch (error) {
      logger.error('IaC template generation failed', { error, docUrl, resourceType });
      throw error;
    }
  }

  /**
   * Detect cloud provider from URL
   */
  private detectProvider(url: string): string {
    if (url.includes('cloud.google.com') || url.includes('googleapis.com')) {
      return 'gcp';
    }
    if (url.includes('aws.amazon.com') || url.includes('docs.aws')) {
      return 'aws';
    }
    if (url.includes('azure.microsoft.com') || url.includes('docs.microsoft.com') || url.includes('learn.microsoft.com/azure')) {
      return 'azure';
    }
    if (url.includes('kubernetes.io')) {
      return 'kubernetes';
    }
    return 'unknown';
  }

  /**
   * Get provider-specific documentation domains
   */
  private getProviderDomains(provider: string): string[] {
    const domains: Record<string, string[]> = {
      gcp: ['cloud.google.com', 'googleapis.com'],
      aws: ['docs.aws.amazon.com', 'aws.amazon.com'],
      azure: ['docs.microsoft.com', 'azure.microsoft.com', 'learn.microsoft.com'],
      kubernetes: ['kubernetes.io'],
    };
    return domains[provider] || [];
  }

  /**
   * Parse instructions from documentation content
   */
  private parseInstructionsFromContent(
    provider: string,
    action: string,
    content: string,
    searchResults: TavilySearchResponse
  ): CloudProviderInstruction[] {
    const instructions: CloudProviderInstruction[] = [];

    // Extract CLI commands
    const cliCommands = this.extractCliCommands(provider, content);
    cliCommands.forEach((cmd) => {
      instructions.push({
        provider,
        service: this.extractServiceName(content),
        action,
        cliCommand: cmd,
        description: `CLI command for ${action}`,
      });
    });

    // Extract API endpoints
    const apiEndpoints = this.extractApiEndpoints(content);
    apiEndpoints.forEach((endpoint) => {
      instructions.push({
        provider,
        service: this.extractServiceName(content),
        action,
        apiEndpoint: endpoint.url,
        httpMethod: endpoint.method,
        requestBody: endpoint.body,
        headers: this.getDefaultHeaders(provider),
        description: `REST API for ${action}`,
      });
    });

    // Add relevant search results as supplementary instructions
    searchResults.results.slice(0, 3).forEach((result) => {
      if (result.content.includes('curl') || result.content.includes('gcloud') || result.content.includes('az ') || result.content.includes('aws ')) {
        const extractedCmds = this.extractCliCommands(provider, result.content);
        extractedCmds.forEach((cmd) => {
          instructions.push({
            provider,
            service: this.extractServiceName(result.content),
            action,
            cliCommand: cmd,
            description: `Additional CLI command from ${result.title}`,
          });
        });
      }
    });

    return instructions;
  }

  /**
   * Extract CLI commands from content
   */
  private extractCliCommands(provider: string, content: string): string[] {
    const commands: string[] = [];
    const patterns: Record<string, RegExp[]> = {
      gcp: [/gcloud[^\n]+/g, /gsutil[^\n]+/g],
      aws: [/aws\s+[a-z-]+\s+[^\n]+/g],
      azure: [/az\s+[a-z-]+\s+[^\n]+/g],
    };

    const providerPatterns = patterns[provider] || [];
    providerPatterns.forEach((pattern) => {
      const matches = content.match(pattern);
      if (matches) {
        commands.push(...matches.map((m) => m.trim()));
      }
    });

    // Also extract curl commands
    const curlPattern = /curl[^\n]+/g;
    const curlMatches = content.match(curlPattern);
    if (curlMatches) {
      commands.push(...curlMatches.map((m) => m.trim()));
    }

    return [...new Set(commands)]; // Remove duplicates
  }

  /**
   * Extract API endpoints from content
   */
  private extractApiEndpoints(content: string): { url: string; method: string; body?: Record<string, any> }[] {
    const endpoints: { url: string; method: string; body?: Record<string, any> }[] = [];

    // Pattern for REST API URLs
    const urlPattern = /https?:\/\/[a-zA-Z0-9.-]+\/v\d+[^\s"']+/g;
    const urls = content.match(urlPattern);

    if (urls) {
      urls.forEach((url) => {
        // Try to determine the method from context
        const method = this.inferHttpMethod(content, url);
        endpoints.push({ url, method });
      });
    }

    return endpoints;
  }

  /**
   * Infer HTTP method from context
   */
  private inferHttpMethod(content: string, url: string): string {
    const urlIndex = content.indexOf(url);
    const contextBefore = content.substring(Math.max(0, urlIndex - 200), urlIndex);

    if (contextBefore.toLowerCase().includes('post')) return 'POST';
    if (contextBefore.toLowerCase().includes('put')) return 'PUT';
    if (contextBefore.toLowerCase().includes('delete')) return 'DELETE';
    if (contextBefore.toLowerCase().includes('patch')) return 'PATCH';
    return 'GET';
  }

  /**
   * Get default headers for provider
   */
  private getDefaultHeaders(provider: string): Record<string, string> {
    const headers: Record<string, Record<string, string>> = {
      gcp: {
        'Authorization': 'Bearer $(gcloud auth print-access-token)',
        'Content-Type': 'application/json',
      },
      aws: {
        'Content-Type': 'application/json',
        'X-Amz-Date': '${AWS_DATE}',
        'Authorization': 'AWS4-HMAC-SHA256 ...',
      },
      azure: {
        'Authorization': 'Bearer ${AZURE_TOKEN}',
        'Content-Type': 'application/json',
      },
    };
    return headers[provider] || { 'Content-Type': 'application/json' };
  }

  /**
   * Extract service name from content
   */
  private extractServiceName(content: string): string {
    // Try to extract service name from common patterns
    const patterns = [
      /Cloud\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/,
      /Amazon\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/,
      /Azure\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/,
    ];

    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match) {
        return match[1]!;
      }
    }

    return 'unknown';
  }

  /**
   * Generate IaC template
   */
  private generateTemplate(
    provider: string,
    resourceType: string,
    format: 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml',
    docContent: string,
    searchResults: TavilySearchResponse
  ): IaCTemplate {
    // Generate based on format
    switch (format) {
      case 'terraform':
        return this.generateTerraformTemplate(provider, resourceType, docContent, searchResults);
      case 'pulumi':
        return this.generatePulumiTemplate(provider, resourceType, docContent, searchResults);
      case 'cloudformation':
        return this.generateCloudFormationTemplate(resourceType, docContent, searchResults);
      case 'yaml':
        return this.generateYamlTemplate(provider, resourceType, docContent, searchResults);
      default:
        return this.generateTerraformTemplate(provider, resourceType, docContent, searchResults);
    }
  }

  /**
   * Generate Terraform template
   */
  private generateTerraformTemplate(
    provider: string,
    resourceType: string,
    docContent: string,
    searchResults: TavilySearchResponse
  ): IaCTemplate {
    const providerConfig: Record<string, string> = {
      gcp: 'google',
      aws: 'aws',
      azure: 'azurerm',
      kubernetes: 'kubernetes',
    };

    const terraformProvider = providerConfig[provider] || 'google';

    // For Cloud Run container example
    const isCloudRun = resourceType.toLowerCase().includes('cloud run') || resourceType.toLowerCase().includes('cloudrun');

    let content: string;
    let resources: string[];
    let variables: Record<string, any>;
    let outputs: Record<string, string>;

    if (isCloudRun && provider === 'gcp') {
      content = `# Cloud Run Container Terraform Configuration
# Generated by Callisto AI Integration Service

terraform {
  required_version = ">= 1.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# Enable required APIs
resource "google_project_service" "run_api" {
  project            = var.project_id
  service            = "run.googleapis.com"
  disable_on_destroy = false
}

resource "google_project_service" "iam_api" {
  project            = var.project_id
  service            = "iam.googleapis.com"
  disable_on_destroy = false
}

# Service Account for Cloud Run
resource "google_service_account" "cloud_run_sa" {
  account_id   = "\${var.service_name}-sa"
  display_name = "Cloud Run Service Account for \${var.service_name}"
  project      = var.project_id
}

# Cloud Run Service
resource "google_cloud_run_v2_service" "default" {
  name     = var.service_name
  location = var.region
  project  = var.project_id
  
  depends_on = [google_project_service.run_api]

  template {
    containers {
      image = var.container_image

      ports {
        container_port = var.container_port
      }

      resources {
        limits = {
          cpu    = var.cpu_limit
          memory = var.memory_limit
        }
      }

      dynamic "env" {
        for_each = var.environment_variables
        content {
          name  = env.key
          value = env.value
        }
      }
    }

    service_account = google_service_account.cloud_run_sa.email

    scaling {
      min_instance_count = var.min_instances
      max_instance_count = var.max_instances
    }
  }

  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }
}

# IAM policy to allow public access (optional)
resource "google_cloud_run_v2_service_iam_member" "public_access" {
  count    = var.allow_unauthenticated ? 1 : 0
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.default.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
`;

      resources = ['google_cloud_run_v2_service', 'google_service_account', 'google_project_service'];
      variables = {
        project_id: { type: 'string', description: 'GCP Project ID' },
        region: { type: 'string', default: 'us-central1', description: 'GCP Region' },
        service_name: { type: 'string', description: 'Cloud Run service name' },
        container_image: { type: 'string', description: 'Container image URL' },
        container_port: { type: 'number', default: 8080, description: 'Container port' },
        cpu_limit: { type: 'string', default: '1', description: 'CPU limit' },
        memory_limit: { type: 'string', default: '512Mi', description: 'Memory limit' },
        min_instances: { type: 'number', default: 0, description: 'Minimum instances' },
        max_instances: { type: 'number', default: 10, description: 'Maximum instances' },
        allow_unauthenticated: { type: 'bool', default: false, description: 'Allow public access' },
        environment_variables: { type: 'map(string)', default: {}, description: 'Environment variables' },
      };
      outputs = {
        service_url: 'google_cloud_run_v2_service.default.uri',
        service_name: 'google_cloud_run_v2_service.default.name',
      };
    } else {
      // Generic template
      content = `# ${resourceType} Terraform Configuration
# Provider: ${provider}
# Generated by Callisto AI Integration Service

terraform {
  required_version = ">= 1.0"
  required_providers {
    ${terraformProvider} = {
      source  = "hashicorp/${terraformProvider}"
      version = "~> 5.0"
    }
  }
}

provider "${terraformProvider}" {
  # Configure provider settings
}

# Add your ${resourceType} resource configuration here
# Refer to the documentation for specific resource attributes
`;

      resources = [];
      variables = {};
      outputs = {};
    }

    return {
      provider,
      format: 'terraform',
      content,
      resources,
      variables,
      outputs,
    };
  }

  /**
   * Generate Pulumi template
   */
  private generatePulumiTemplate(
    provider: string,
    resourceType: string,
    docContent: string,
    searchResults: TavilySearchResponse
  ): IaCTemplate {
    const isCloudRun = resourceType.toLowerCase().includes('cloud run');

    let content: string;

    if (isCloudRun && provider === 'gcp') {
      content = `// Cloud Run Container Pulumi Configuration
// Generated by Callisto AI Integration Service
import * as pulumi from "@pulumi/pulumi";
import * as gcp from "@pulumi/gcp";

const config = new pulumi.Config();
const projectId = config.require("projectId");
const region = config.get("region") || "us-central1";
const serviceName = config.require("serviceName");
const containerImage = config.require("containerImage");

// Enable Cloud Run API
const runApi = new gcp.projects.Service("run-api", {
    project: projectId,
    service: "run.googleapis.com",
    disableOnDestroy: false,
});

// Service Account
const serviceAccount = new gcp.serviceaccount.Account("cloud-run-sa", {
    accountId: \`\${serviceName}-sa\`,
    displayName: \`Cloud Run SA for \${serviceName}\`,
    project: projectId,
});

// Cloud Run Service
const service = new gcp.cloudrunv2.Service("default", {
    name: serviceName,
    location: region,
    project: projectId,
    template: {
        containers: [{
            image: containerImage,
            ports: [{ containerPort: 8080 }],
            resources: {
                limits: {
                    cpu: "1",
                    memory: "512Mi",
                },
            },
        }],
        serviceAccount: serviceAccount.email,
        scaling: {
            minInstanceCount: 0,
            maxInstanceCount: 10,
        },
    },
}, { dependsOn: [runApi] });

// Export the URL
export const serviceUrl = service.uri;
export const serviceNameOutput = service.name;
`;
    } else {
      content = `// ${resourceType} Pulumi Configuration
// Provider: ${provider}
// Generated by Callisto AI Integration Service
import * as pulumi from "@pulumi/pulumi";

// Add your resource configuration here
`;
    }

    return {
      provider,
      format: 'pulumi',
      content,
      resources: ['cloudrunv2.Service', 'serviceaccount.Account'],
      variables: {
        projectId: 'GCP Project ID',
        region: 'GCP Region',
        serviceName: 'Service name',
        containerImage: 'Container image URL',
      },
      outputs: {
        serviceUrl: 'Cloud Run service URL',
      },
    };
  }

  /**
   * Generate CloudFormation template (for AWS)
   */
  private generateCloudFormationTemplate(
    resourceType: string,
    docContent: string,
    searchResults: TavilySearchResponse
  ): IaCTemplate {
    return {
      provider: 'aws',
      format: 'cloudformation',
      content: `# ${resourceType} CloudFormation Template
# Generated by Callisto AI Integration Service
AWSTemplateFormatVersion: '2010-09-09'
Description: ${resourceType} deployment template

Parameters:
  ServiceName:
    Type: String
    Description: Name of the service

Resources:
  # Add your resources here

Outputs:
  ServiceArn:
    Description: Service ARN
    Value: !Ref ServiceName
`,
      resources: [],
      variables: { ServiceName: 'Service name' },
      outputs: { ServiceArn: 'Service ARN' },
    };
  }

  /**
   * Generate YAML template
   */
  private generateYamlTemplate(
    provider: string,
    resourceType: string,
    docContent: string,
    searchResults: TavilySearchResponse
  ): IaCTemplate {
    return {
      provider,
      format: 'yaml',
      content: `# ${resourceType} YAML Configuration
# Provider: ${provider}
# Generated by Callisto AI Integration Service

apiVersion: v1
kind: ConfigMap
metadata:
  name: ${resourceType.toLowerCase().replace(/\s+/g, '-')}-config
data:
  # Add your configuration here
`,
      resources: [],
      variables: {},
      outputs: {},
    };
  }
}

export const tavilyService = new TavilyService();
export default TavilyService;
