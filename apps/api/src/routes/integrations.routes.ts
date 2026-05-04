/**
 * Integration Routes
 * API endpoints for managing cloud provider integrations
 */

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { authenticateToken } from '../middleware/auth.middleware.js';
import { integrationService } from '../services/integration.service.js';
import { tavilyService } from '../services/tavily.service.js';
import { neo4jService } from '../services/neo4j.service.js';
import { architectureDetectorService, type ArchitectureReport } from '../services/architecture-detector.service.js';
import { logger } from '../utils/logger.js';

const router = Router();

// Validation schemas
const createIntegrationSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  provider: z.string().min(1, 'Provider is required'),
  type: z.enum(['documentation', 'api', 'cli', 'iac']),
  sourceUrl: z.string().url('Invalid URL'),
  description: z.string().optional(),
  config: z.record(z.any()).optional(),
});

const updateIntegrationSchema = z.object({
  name: z.string().min(2).optional(),
  status: z.enum(['active', 'inactive', 'processing', 'error']).optional(),
  description: z.string().optional(),
  config: z.record(z.any()).optional(),
});

const queryIntegrationsSchema = z.object({
  provider: z.string().min(1).optional(),
  type: z.enum(['documentation', 'api', 'cli', 'iac']).optional(),
  status: z.enum(['active', 'inactive', 'processing', 'error']).optional(),
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const searchDocsSchema = z.object({
  provider: z.string().min(1),
  query: z.string().min(2),
});

const generateIaCSchema = z.object({
  docUrl: z.string().url(),
  resourceType: z.string().min(2),
  format: z.enum(['terraform', 'pulumi', 'cloudformation', 'bicep', 'yaml']).optional(),
});

const generateProjectIaCSchema = z.object({
  projectId: z.string().min(2),
  format: z.enum(['terraform', 'pulumi', 'cloudformation', 'bicep', 'yaml']).optional(),
  docUrl: z.string().url().optional(),
  resourceType: z.string().min(2).optional(),
  outputDir: z.string().min(1).optional(),
});

type IacFormat = 'terraform' | 'pulumi' | 'cloudformation' | 'bicep' | 'yaml';

async function resolveProjectPath(projectId: string): Promise<string | null> {
  try {
    const records = await neo4jService.executeQuery<any>(
      `MATCH (p:DownloadedProject {id: $projectId}) RETURN p.localPath as localPath`,
      { projectId }
    );

    if (records.length > 0 && records[0]?.localPath) {
      return records[0].localPath as string;
    }
  } catch (error) {
    logger.warn('Failed to resolve project path for IaC generation', { projectId, error });
  }

  return null;
}

function deriveIacContext(report: ArchitectureReport | null): { resourceType: string; docUrl: string } {
  const deployTarget = report?.deploymentStrategy?.deployTarget?.toLowerCase() || '';
  const arch = report?.primaryArchitecture || 'monolithic';

  if (deployTarget.includes('cloud run')) {
    return {
      resourceType: 'GCP Cloud Run Service',
      docUrl: 'https://cloud.google.com/run/docs',
    };
  }

  if (deployTarget.includes('kubernetes') || arch === 'microservices' || arch === 'service_mesh') {
    return {
      resourceType: 'Kubernetes Deployment',
      docUrl: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/',
    };
  }

  if (deployTarget.includes('lambda') || arch === 'serverless') {
    return {
      resourceType: 'AWS Lambda Function',
      docUrl: 'https://docs.aws.amazon.com/lambda/latest/dg/welcome.html',
    };
  }

  if (deployTarget.includes('azure')) {
    return {
      resourceType: 'Azure Container App',
      docUrl: 'https://learn.microsoft.com/en-us/azure/container-apps/',
    };
  }

  return {
    resourceType: 'Compute Instance',
    docUrl: 'https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/instance',
  };
}

function buildVariablesTf(variables: Record<string, any>): string {
  const keys = Object.keys(variables || {});
  if (keys.length === 0) {
    return '# No variables detected in generated template\n';
  }

  const blocks = keys.map((key) => {
    const variable = variables[key] || {};
    const type = typeof variable.type === 'string' ? variable.type : 'string';
    const description = typeof variable.description === 'string' ? variable.description : '';
    const hasDefault = Object.prototype.hasOwnProperty.call(variable, 'default');

    const defaultValue = hasDefault
      ? (typeof variable.default === 'string'
        ? `\"${variable.default}\"`
        : JSON.stringify(variable.default))
      : null;

    return [
      `variable \"${key}\" {`,
      `  type = ${type}`,
      description ? `  description = \"${description}\"` : '',
      defaultValue !== null ? `  default = ${defaultValue}` : '',
      '}',
    ].filter(Boolean).join('\n');
  });

  return `${blocks.join('\n\n')}\n`;
}

function buildOutputsTf(outputs: Record<string, string>): string {
  const keys = Object.keys(outputs || {});
  if (keys.length === 0) {
    return '# No outputs detected in generated template\n';
  }

  const blocks = keys.map((key) => {
    const value = outputs[key] || '""';
    return [
      `output \"${key}\" {`,
      `  value = ${value}`,
      '}',
    ].join('\n');
  });

  return `${blocks.join('\n\n')}\n`;
}

function buildTfvarsExample(variables: Record<string, any>): string {
  const keys = Object.keys(variables || {});
  if (keys.length === 0) {
    return '# No variables required\n';
  }

  return `${keys.map((key) => {
    const variable = variables[key] || {};
    const value = Object.prototype.hasOwnProperty.call(variable, 'default') ? variable.default : '<fill-me>';
    if (typeof value === 'string') {
      return `${key} = \"${value}\"`;
    }
    return `${key} = ${JSON.stringify(value)}`;
  }).join('\n')}\n`;
}

async function checkRuntimeHealth(endpoint: string): Promise<{ status: 'healthy' | 'unhealthy'; statusCode?: number; latencyMs?: number; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const started = Date.now();
  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json,text/plain,*/*',
      },
    });

    const latencyMs = Date.now() - started;
    if (!response.ok) {
      return { status: 'unhealthy', statusCode: response.status, latencyMs, error: `HTTP ${response.status}` };
    }

    return { status: 'healthy', statusCode: response.status, latencyMs };
  } catch (error) {
    const latencyMs = Date.now() - started;
    return {
      status: 'unhealthy',
      latencyMs,
      error: error instanceof Error ? error.message : 'Unknown connection error',
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * GET /api/integrations
 * List user's integrations with optional filters
 */
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const query = queryIntegrationsSchema.parse(req.query);
    const userId = (req as any).user?.userId;

    // Ensure limit and offset are integers
    const limit = query.limit ? Math.floor(query.limit) : undefined;
    const offset = query.offset ? Math.floor(query.offset) : undefined;

    const result = await integrationService.queryIntegrations({
      provider: query.provider,
      type: query.type,
      status: query.status,
      search: query.search,
      limit,
      offset,
      userId,
    });

    res.json({
      success: true,
      integrations: result.integrations,
      total: result.total,
      limit: limit || 20,
      offset: offset || 0,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to list integrations';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * GET /api/integrations/stats
 * Get integration statistics for the user
 */
router.get('/stats', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.userId;
    const stats = await integrationService.getIntegrationStats(userId);

    res.json({
      success: true,
      stats,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get stats';
    res.status(400).json({ success: false, error: message });
  }
});

router.get('/runtime-health', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.userId;
    const list = await integrationService.queryIntegrations({
      userId,
      limit: 100,
      offset: 0,
    });

    const checks = await Promise.all(list.integrations.map(async (integration) => {
      const config = integration.config || {};
      const endpoint = typeof config.healthEndpoint === 'string' && config.healthEndpoint.trim().length > 0
        ? config.healthEndpoint.trim()
        : integration.sourceUrl;

      const result = await checkRuntimeHealth(endpoint);
      return {
        integrationId: integration.id,
        name: integration.name,
        provider: integration.provider,
        type: integration.type,
        endpoint,
        ...result,
      };
    }));

    const healthyCount = checks.filter((c) => c.status === 'healthy').length;

    res.json({
      success: true,
      summary: {
        total: checks.length,
        healthy: healthyCount,
        unhealthy: checks.length - healthyCount,
      },
      checks,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to check integration runtime health';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * GET /api/integrations/:id
 * Get a specific integration by ID
 */
router.get('/:id', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const integrationId = req.params.id as string;
    const integration = await integrationService.getIntegrationById(integrationId);

    if (!integration) {
      res.status(404).json({ success: false, error: 'Integration not found' });
      return;
    }

    // Check ownership
    const userId = (req as any).user?.userId;
    if (integration.userId !== userId) {
      res.status(403).json({ success: false, error: 'Access denied' });
      return;
    }

    res.json({
      success: true,
      integration,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get integration';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * POST /api/integrations
 * Create a new integration
 */
router.post('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const validated = createIntegrationSchema.parse(req.body);
    const userId = (req as any).user?.userId;

    const integration = await integrationService.createIntegration({
      ...validated,
      userId,
    });

    logger.info('Integration created via API', { integrationId: integration.id, userId });

    res.status(201).json({
      success: true,
      message: 'Integration created successfully',
      integration,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create integration';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * PUT /api/integrations/:id
 * Update an integration
 */
router.put('/:id', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const integrationId = req.params.id as string;
    if (!integrationId) {
      res.status(400).json({ success: false, error: 'Integration ID is required' });
      return;
    }
    const validated = updateIntegrationSchema.parse(req.body);
    const userId = (req as any).user?.userId;

    // Check ownership
    const existing = await integrationService.getIntegrationById(integrationId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Integration not found' });
      return;
    }
    if (existing.userId !== userId) {
      res.status(403).json({ success: false, error: 'Access denied' });
      return;
    }

    const integration = await integrationService.updateIntegration(integrationId, validated);

    res.json({
      success: true,
      message: 'Integration updated successfully',
      integration,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update integration';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * DELETE /api/integrations/:id
 * Delete an integration
 */
router.delete('/:id', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const integrationId = req.params.id as string;

    // Check ownership
    const existing = await integrationService.getIntegrationById(integrationId);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Integration not found' });
      return;
    }
    if (existing.userId !== userId) {
      res.status(403).json({ success: false, error: 'Access denied' });
      return;
    }

    await integrationService.deleteIntegration(integrationId);

    res.json({
      success: true,
      message: 'Integration deleted successfully',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete integration';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * GET /api/integrations/:id/instructions
 * Get instructions for an integration
 */
router.get('/:id/instructions', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const integrationId = req.params.id as string;

    // Check ownership
    const integration = await integrationService.getIntegrationById(integrationId);
    if (!integration) {
      res.status(404).json({ success: false, error: 'Integration not found' });
      return;
    }
    if (integration.userId !== userId) {
      res.status(403).json({ success: false, error: 'Access denied' });
      return;
    }

    const instructions = await integrationService.getIntegrationInstructions(integrationId);

    res.json({
      success: true,
      instructions,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get instructions';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * GET /api/integrations/:id/iac-templates
 * Get IaC templates for an integration
 */
router.get('/:id/iac-templates', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const integrationId = req.params.id as string;

    // Check ownership
    const integration = await integrationService.getIntegrationById(integrationId);
    if (!integration) {
      res.status(404).json({ success: false, error: 'Integration not found' });
      return;
    }
    if (integration.userId !== userId) {
      res.status(403).json({ success: false, error: 'Access denied' });
      return;
    }

    const templates = await integrationService.getIntegrationIaCTemplates(integrationId);

    res.json({
      success: true,
      templates,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get templates';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * POST /api/integrations/search-docs
 * Search cloud provider documentation using Tavily
 */
router.post('/search-docs', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = searchDocsSchema.parse(req.body);

    if (!tavilyService.isConfigured()) {
      res.status(503).json({
        success: false,
        error: 'Tavily API is not configured. Please set TAVILY_API_KEY environment variable.',
      });
      return;
    }

    const results = await tavilyService.searchCloudDocs(validated.provider, validated.query);

    res.json({
      success: true,
      results,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to search documentation';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * POST /api/integrations/generate-iac
 * Generate IaC template from documentation URL
 */
router.post('/generate-iac', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = generateIaCSchema.parse(req.body);

    const template = await tavilyService.generateIaCTemplate(
      validated.docUrl,
      validated.resourceType,
      validated.format || 'terraform'
    );

    res.json({
      success: true,
      template,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate template';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * POST /api/integrations/generate-iac/project
 * Generate IaC template using project architecture and write files into downloaded repo
 */
router.post('/generate-iac/project', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const validated = generateProjectIaCSchema.parse(req.body);
    const projectPath = await resolveProjectPath(validated.projectId);

    if (!projectPath) {
      res.status(404).json({ success: false, error: 'Project not found or path unavailable in Neo4j' });
      return;
    }

    const format: IacFormat = validated.format || 'terraform';
    const existingReport = await architectureDetectorService.getReport(validated.projectId);
    const report = existingReport || await architectureDetectorService.detectArchitecture(validated.projectId, projectPath);

    const derived = deriveIacContext(report);
    const docUrl = validated.docUrl || derived.docUrl;
    const resourceType = validated.resourceType || derived.resourceType;

    const template = await tavilyService.generateIaCTemplate(docUrl, resourceType, format);

    const outputDir = validated.outputDir || path.join(projectPath, 'infra', 'terraform');
    await fs.promises.mkdir(outputDir, { recursive: true });

    const files: Record<string, string> = {
      'main.tf': template.content,
      'variables.tf': buildVariablesTf(template.variables),
      'outputs.tf': buildOutputsTf(template.outputs),
      'terraform.tfvars.example': buildTfvarsExample(template.variables),
    };

    const writtenFiles: string[] = [];
    for (const [name, content] of Object.entries(files)) {
      const filePath = path.join(outputDir, name);
      await fs.promises.writeFile(filePath, content, 'utf-8');
      writtenFiles.push(filePath);
    }

    res.json({
      success: true,
      projectId: validated.projectId,
      projectPath,
      architecture: {
        primaryArchitecture: report.primaryArchitecture,
        deployTarget: report.deploymentStrategy.deployTarget,
      },
      templateContext: {
        docUrl,
        resourceType,
        format,
        provider: template.provider,
      },
      output: {
        directory: outputDir,
        files: writtenFiles,
      },
      template,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate project IaC files';
    res.status(400).json({ success: false, error: message });
  }
});

/**
 * POST /api/integrations/reprocess/:id
 * Reprocess an integration to update instructions
 */
router.post('/reprocess/:id', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;
    const integrationId = req.params.id as string;

    // Check ownership
    const integration = await integrationService.getIntegrationById(integrationId);
    if (!integration) {
      res.status(404).json({ success: false, error: 'Integration not found' });
      return;
    }
    if (integration.userId !== userId) {
      res.status(403).json({ success: false, error: 'Access denied' });
      return;
    }

    // Update status to processing
    await integrationService.updateIntegration(integrationId, { status: 'processing' });

    // Reprocess asynchronously
    integrationService.processIntegration(integrationId, integration.sourceUrl, integration.type, integration.provider).catch((error) => {
      logger.error('Reprocessing failed', { integrationId, error });
    });

    res.json({
      success: true,
      message: 'Integration reprocessing started',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to reprocess integration';
    res.status(400).json({ success: false, error: message });
  }
});

export default router;
