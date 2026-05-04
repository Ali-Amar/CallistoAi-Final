/**
 * GitHub Routes
 * API endpoints for GitHub repository operations
 */

import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { GitHubService, getGitHubService } from '../services/github.service.js';
import { kafkaService } from '../services/kafka.service.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Validation schemas
const cloneRepoSchema = z.object({
  owner: z.string().min(1),
  repo: z.string().min(1),
  branch: z.string().optional().default('main'),
  depth: z.number().optional(),
  credentialPlaceholder: z.string().optional(),
});

const analyzeRepoSchema = z.object({
  owner: z.string().min(1),
  repo: z.string().min(1),
});

// Get service instance
function getService(): GitHubService {
  return getGitHubService();
}

/**
 * GET /api/github/repos/:owner/:repo
 * Get repository metadata
 */
router.get(
  '/repos/:owner/:repo',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const owner = req.params.owner;
      const repo = req.params.repo;
      if (!owner || !repo) {
        res.status(400).json({ error: 'Owner and repo are required' });
        return;
      }
      const service = getService();
      const repository = await service.getRepository(owner, repo);

      res.json({
        repository: {
          id: repository.id,
          name: repository.name,
          full_name: repository.full_name,
          description: repository.description,
          private: repository.private,
          html_url: repository.html_url,
          clone_url: repository.clone_url,
          default_branch: repository.default_branch,
          language: repository.language,
          visibility: repository.visibility,
          created_at: repository.created_at,
          updated_at: repository.updated_at,
          pushed_at: repository.pushed_at,
          size: repository.size,
          stargazers_count: repository.stargazers_count,
          forks_count: repository.forks_count,
          topics: repository.topics,
          archived: repository.archived,
        },
      });
    } catch (error: any) {
      logger.error('Failed to get repository:', error);
      if (error.message.includes('404')) {
        res.status(404).json({ error: 'Repository not found' });
        return;
      }
      next(error);
    }
  }
);

/**
 * GET /api/github/repos/:owner/:repo/branches
 * List repository branches
 */
router.get(
  '/repos/:owner/:repo/branches',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const owner = req.params.owner;
      const repo = req.params.repo;
      if (!owner || !repo) {
        res.status(400).json({ error: 'Owner and repo are required' });
        return;
      }
      const page = parseInt(req.query.page as string) || 1;
      const perPage = parseInt(req.query.per_page as string) || 30;

      const service = getService();
      const branches = await service.listBranches(owner, repo, undefined, page, perPage);

      res.json({
        branches: branches.map((b) => ({
          name: b.name,
          sha: b.commit.sha,
          protected: b.protected,
        })),
        total: branches.length,
      });
    } catch (error) {
      logger.error('Failed to list branches:', error);
      next(error);
    }
  }
);

/**
 * GET /api/github/repos/:owner/:repo/commits
 * Get commit history
 */
router.get(
  '/repos/:owner/:repo/commits',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const owner = req.params.owner;
      const repo = req.params.repo;
      if (!owner || !repo) {
        res.status(400).json({ error: 'Owner and repo are required' });
        return;
      }
      const { sha, path, since, until, page, per_page } = req.query;

      const service = getService();
      const commits = await service.getCommits(
        owner,
        repo,
        {
          sha: sha as string,
          path: path as string,
          since: since as string,
          until: until as string,
          page: parseInt(page as string) || 1,
          perPage: parseInt(per_page as string) || 30,
        }
      );

      res.json({
        commits: commits.map((c) => ({
          sha: c.sha,
          message: c.commit.message,
          author: {
            name: c.commit.author.name,
            email: c.commit.author.email,
            date: c.commit.author.date,
            login: c.author?.login,
            avatar_url: c.author?.avatar_url,
          },
          url: c.html_url,
        })),
        total: commits.length,
      });
    } catch (error) {
      logger.error('Failed to get commits:', error);
      next(error);
    }
  }
);

/**
 * GET /api/github/repos/:owner/:repo/contents/*
 * Get repository contents (files/directories)
 */
router.get(
  '/repos/:owner/:repo/contents/*',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const owner = req.params.owner;
      const repo = req.params.repo;
      if (!owner || !repo) {
        res.status(400).json({ error: 'Owner and repo are required' });
        return;
      }
      const filePath = req.params[0] || '';
      const ref = req.query.ref as string;

      const service = getService();
      const contents = await service.getContents(owner, repo, filePath, ref);

      if (Array.isArray(contents)) {
        res.json({
          type: 'directory',
          path: filePath,
          contents: contents.map((c) => ({
            name: c.name,
            path: c.path,
            type: c.type,
            size: c.size,
            sha: c.sha,
          })),
        });
      } else {
        res.json({
          type: 'file',
          name: contents.name,
          path: contents.path,
          size: contents.size,
          sha: contents.sha,
          content: contents.content
            ? Buffer.from(contents.content, 'base64').toString('utf-8')
            : undefined,
        });
      }
    } catch (error: any) {
      logger.error('Failed to get contents:', error);
      if (error.message.includes('404')) {
        res.status(404).json({ error: 'Path not found' });
        return;
      }
      next(error);
    }
  }
);

/**
 * POST /api/github/repos/clone
 * Clone repository to local filesystem
 */
router.post(
  '/repos/clone',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = 'local-user';

      const validation = cloneRepoSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          error: 'Invalid request',
          details: validation.error.errors,
        });
        return;
      }

      const service = getService();
      const result = await service.cloneRepository(userId, validation.data);

      res.json({
        message: 'Repository cloned successfully',
        result: {
          path: result.path,
          repository: result.repository,
          projectType: result.projectType,
          buildConfig: result.buildConfig,
          clonedAt: result.clonedAt,
        },
      });
    } catch (error: any) {
      logger.error('Failed to clone repository:', error);
      res.status(500).json({ error: error.message });
    }
  }
);

/**
 * POST /api/github/repos/:owner/:repo/analyze
 * Analyze repository for project type and build configuration
 */
router.post(
  '/repos/:owner/:repo/analyze',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const owner = req.params.owner;
      const repo = req.params.repo;
      if (!owner || !repo) {
        res.status(400).json({ error: 'Owner and repo are required' });
        return;
      }

      const service = getService();
      const analysis = await service.analyzeRepository(owner, repo);

      res.json({ analysis });
    } catch (error: any) {
      logger.error('Failed to analyze repository:', error);
      if (error.message.includes('404')) {
        res.status(404).json({ error: 'Repository not found' });
        return;
      }
      next(error);
    }
  }
);

/**
 * POST /api/github/webhook
 * GitHub webhook receiver
 */
router.post('/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const eventType = req.headers['x-github-event'] as string;
    const signature = req.headers['x-hub-signature-256'] as string;
    const deliveryId = req.headers['x-github-delivery'] as string;

    logger.info('Received GitHub webhook', {
      eventType,
      deliveryId,
      repo: req.body?.repository?.full_name,
    });

    // Validate signature if secret is configured
    const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;
    if (webhookSecret && signature) {
      const service = getService();
      const payload = JSON.stringify(req.body);
      
      try {
        const isValid = service.validateWebhookSignature(payload, signature);
        if (!isValid) {
          logger.warn('Invalid webhook signature', { deliveryId });
          res.status(401).json({ error: 'Invalid signature' });
          return;
        }
      } catch (error) {
        logger.warn('Signature validation error', { deliveryId, error });
      }
    }

    // Process the webhook event
    const service = getService();
    const result = await service.processWebhookEvent(eventType, req.body);

    // If a build task was created, publish to Kafka
    if (result.buildTask) {
      try {
        await kafkaService.publishBuildTask({
          taskId: result.buildTask.taskId,
          serviceName: result.buildTask.serviceName,
          commitHash: result.buildTask.commitHash,
          environment: 'staging' as const,
          source: 'github-webhook',
          timestamp: Date.now(),
          metadata: {
            branch: result.buildTask.branch,
            eventType: result.eventType,
            action: result.action,
            deliveryId,
          },
        });

        logger.info('Build task published to Kafka', {
          taskId: result.buildTask.taskId,
          serviceName: result.buildTask.serviceName,
        });
      } catch (kafkaError) {
        logger.error('Failed to publish build task to Kafka:', kafkaError);
      }
    }

    res.json({
      message: result.message,
      eventType: result.eventType,
      taskId: result.buildTask?.taskId,
    });
  } catch (error) {
    logger.error('Webhook processing error:', error);
    // Always return 200 to GitHub to avoid redelivery
    res.status(200).json({ error: 'Processing error' });
  }
});

/**
 * GET /api/github/rate-limit
 * Get GitHub API rate limit status
 */
router.get(
  '/rate-limit',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const service = getService();
      const rateLimit = await service.getRateLimit();

      res.json({
        rateLimit: {
          limit: rateLimit.limit,
          remaining: rateLimit.remaining,
          reset: new Date(rateLimit.reset * 1000).toISOString(),
          used: rateLimit.used,
        },
      });
    } catch (error) {
      logger.error('Failed to get rate limit:', error);
      next(error);
    }
  }
);

export default router;
