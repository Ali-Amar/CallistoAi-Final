import express, { type Request, type Response, type NextFunction } from 'express';
import { projectDownloadService } from '../services/project-download.service.js';
import { logger } from '../utils/logger.js';
import { authenticateToken } from '../middleware/auth.middleware.js';

const router = express.Router();

router.post('/infer-platform', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { docUrl } = req.body;
    if (!docUrl) return res.status(400).json({ error: 'docUrl is required' });

    logger.info('Inferring platform from doc URL', { docUrl });
    const format = await projectDownloadService.inferPlatformFromDocUrl(docUrl);
    return res.status(200).json(format);
  } catch (error) {
    return next(error);
  }
});

router.get('/credential-formats/:platform', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const platform = req.params['platform'] as string;
    const format = await projectDownloadService.getStoredCredentialFormat(platform as any);
    if (!format) return res.status(404).json({ error: 'No stored format for this platform' });
    return res.status(200).json(format);
  } catch (error) {
    return next(error);
  }
});

router.post('/download', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      repoUrl,
      branch,
      platform,
      credentials,
      targetDir,
      projectId,
      executionTarget,
      remoteHost,
      remoteUser,
      remotePort,
      remoteBaseDir,
      sshKeyPath,
    } = req.body;
    if (!repoUrl) return res.status(400).json({ error: 'repoUrl is required' });

    logger.info('Starting project download', { repoUrl, platform, executionTarget });
    const result = await projectDownloadService.downloadProject({
      repoUrl,
      branch,
      platform,
      credentials,
      targetDir,
      projectId,
      executionTarget,
      remoteHost,
      remoteUser,
      remotePort,
      remoteBaseDir,
      sshKeyPath,
    });

    return res.status(200).json(result);
  } catch (error: any) {
    logger.error('Download failed', { error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

router.post('/infer-and-download', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      docUrl,
      repoUrl,
      credentials,
      branch,
      projectId,
      executionTarget,
      remoteHost,
      remoteUser,
      remotePort,
      remoteBaseDir,
      sshKeyPath,
    } = req.body;
    if (!docUrl || !repoUrl) {
      return res.status(400).json({ error: 'docUrl and repoUrl are required' });
    }

    const format = await projectDownloadService.inferPlatformFromDocUrl(docUrl);

    const result = await projectDownloadService.downloadProject({
      repoUrl,
      branch,
      platform: format.platform,
      credentials,
      projectId,
      executionTarget,
      remoteHost,
      remoteUser,
      remotePort,
      remoteBaseDir,
      sshKeyPath,
    });

    return res.status(200).json({ format, download: result });
  } catch (error: any) {
    logger.error('Infer-and-download failed', { error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

router.get('/projects', authenticateToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projects = await projectDownloadService.getDownloadedProjects();
    return res.status(200).json({ projects });
  } catch (error) {
    return next(error);
  }
});

export default router;
