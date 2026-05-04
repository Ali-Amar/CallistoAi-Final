import { Router } from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { codeGraphService } from '../services/code-graph.service.js';
import { architectureDetectorService } from '../services/architecture-detector.service.js';
import { neo4jService } from '../services/neo4j.service.js';
import { logger } from '../utils/logger.js';

const router = Router();

const PROJECTS_BASE_DIR = process.env['PROJECTS_BASE_DIR'] || path.join(process.cwd(), 'downloaded-projects');

async function resolveProjectPath(projectId: string): Promise<string | null> {
  try {
    const records = await neo4jService.executeQuery<any>(
      `MATCH (p:DownloadedProject {id: $projectId}) RETURN p.localPath as localPath`,
      { projectId }
    );
    if (records.length > 0 && records[0]?.localPath) {
      return records[0].localPath as string;
    }
    return null;
  } catch {
    return null;
  }
}

router.post('/scan/:projectId', async (req: Request, res: Response) => {
  const projectId = req.params['projectId'] as string;
  const localPath = await resolveProjectPath(projectId);

  if (!localPath) {
    res.status(404).json({ error: 'Project not found or path unavailable' });
    return;
  }

  try {
    logger.info('Manual code graph scan triggered', { projectId });
    const graph = await codeGraphService.scanProject(projectId, localPath);
    res.json({
      projectId,
      totalFiles: graph.totalFiles,
      edges: graph.edges.length,
      cycles: graph.cycles.length,
      primaryLanguage: graph.languageProfile.primary,
      frameworks: graph.languageProfile.frameworks,
      buildOrderLength: graph.buildOrder.length,
      scannedAt: graph.scannedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Scan failed';
    res.status(500).json({ error: message });
  }
});

router.get('/graph/:projectId', async (req: Request, res: Response) => {
  const projectId = req.params['projectId'] as string;

  try {
    const graph = await codeGraphService.getCodeGraph(projectId);
    if (!graph) {
      res.status(404).json({ error: 'No code graph found for this project. Run POST /scan/:projectId first.' });
      return;
    }
    res.json(graph);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to retrieve graph';
    res.status(500).json({ error: message });
  }
});

router.get('/graph/:projectId/summary', async (req: Request, res: Response) => {
  const projectId = req.params['projectId'] as string;

  try {
    const graph = await codeGraphService.getCodeGraph(projectId);
    if (!graph) {
      res.status(404).json({ error: 'No code graph found for this project.' });
      return;
    }
    const summary = codeGraphService.summarizeForLLM(graph);
    res.json({ projectId, summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate summary';
    res.status(500).json({ error: message });
  }
});

router.get('/languages/:projectId', async (req: Request, res: Response) => {
  const projectId = req.params['projectId'] as string;
  const localPath = await resolveProjectPath(projectId);

  if (!localPath) {
    res.status(404).json({ error: 'Project not found or path unavailable' });
    return;
  }

  try {
    const profile = await codeGraphService.detectLanguages(localPath);
    res.json({ projectId, ...profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Language detection failed';
    res.status(500).json({ error: message });
  }
});

router.post('/architecture/:projectId', async (req: Request, res: Response) => {
  const projectId = req.params['projectId'] as string;
  const localPath = await resolveProjectPath(projectId);

  if (!localPath) {
    res.status(404).json({ error: 'Project not found or path unavailable' });
    return;
  }

  try {
    logger.info('Architecture detection triggered', { projectId });
    const existingGraph = await codeGraphService.getCodeGraph(projectId);
    const report = await architectureDetectorService.detectArchitecture(projectId, localPath, existingGraph || undefined);
    res.json(report);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Architecture detection failed';
    res.status(500).json({ error: message });
  }
});

router.get('/architecture/:projectId', async (req: Request, res: Response) => {
  const projectId = req.params['projectId'] as string;

  try {
    const report = await architectureDetectorService.getReport(projectId);
    if (!report) {
      res.status(404).json({ error: 'No architecture report found. Run POST /architecture/:projectId first.' });
      return;
    }
    res.json(report);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to retrieve architecture report';
    res.status(500).json({ error: message });
  }
});

router.get('/strategies', async (_req: Request, res: Response) => {
  const strategies = architectureDetectorService.getAllStrategies();
  res.json(strategies);
});

export default router;
