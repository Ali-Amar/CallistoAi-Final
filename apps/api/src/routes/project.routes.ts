/**
 * Project Download Routes
 * API endpoints for downloading and managing GitHub projects
 */

import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { getGitHubService, parseGitHubUrl } from '../services/github.service.js';
import { logger } from '../utils/logger.js';
import { authenticateToken } from '../middleware/auth.middleware.js';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { exec } from 'child_process';

const router = express.Router();
const execAsync = promisify(exec);

// Validation schemas
const downloadProjectSchema = z.object({
  githubUrl: z.string().url(),
  branch: z.string().optional(),
  depth: z.number().optional(),
});

const updateProjectSchema = z.object({
  projectId: z.string(),
});

interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  children?: FileNode[];
}

function getUserProjectsRoot(userId: string): string {
  return path.join(process.env.CLONE_BASE_PATH || '/tmp/callisto-repos', userId);
}

function getApiDownloadedProjectsRoot(): string {
  return path.resolve(process.cwd(), 'downloaded-projects');
}

function resolveProjectRepositoryPath(userId: string, projectId: string): string {
  const userScopedPath = path.join(getUserProjectsRoot(userId), projectId);
  if (fs.existsSync(userScopedPath)) {
    return userScopedPath;
  }

  const apiScopedPath = path.join(getApiDownloadedProjectsRoot(), projectId);
  if (fs.existsSync(apiScopedPath)) {
    return apiScopedPath;
  }

  return userScopedPath;
}

function deriveProjectIdentity(projectDirName: string): { owner: string; repo: string } {
  const hashMatch = projectDirName.match(/^(.*?)-([a-f0-9]{8,})$/i);
  if (hashMatch && hashMatch[1]) {
    return {
      owner: 'unknown',
      repo: hashMatch[1],
    };
  }

  const parts = projectDirName.split('-');
  if (parts.length > 1) {
    return {
      owner: parts.slice(0, -1).join('-') || 'unknown',
      repo: parts[parts.length - 1] || projectDirName,
    };
  }

  return {
    owner: 'unknown',
    repo: projectDirName,
  };
}

function isSafeProjectPath(basePath: string, requestedPath: string): string | null {
  const resolvedBase = path.resolve(basePath);
  const resolvedRequested = path.resolve(basePath, requestedPath);
  if (!resolvedRequested.startsWith(resolvedBase)) {
    return null;
  }
  return resolvedRequested;
}

function getProjectRootsForUser(userId: string): string[] {
  const roots = [getUserProjectsRoot(userId), getApiDownloadedProjectsRoot()];
  return Array.from(new Set(roots));
}

/**
 * Build file tree from local path
 */
async function buildFileTree(dirPath: string, relativePath: string = ''): Promise<FileNode[]> {
  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  const nodes: FileNode[] = [];

  for (const entry of entries) {
    // Skip .git directory
    if (entry.name === '.git') continue;

    const fullPath = path.join(dirPath, entry.name);
    const nodeRelativePath = relativePath ? `${relativePath}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      const children = await buildFileTree(fullPath, nodeRelativePath);
      nodes.push({
        name: entry.name,
        path: nodeRelativePath,
        type: 'directory',
        children,
      });
    } else {
      const stats = await fs.promises.stat(fullPath);
      nodes.push({
        name: entry.name,
        path: nodeRelativePath,
        type: 'file',
        size: stats.size,
      });
    }
  }

  // Sort: directories first, then files alphabetically
  return nodes.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === 'directory' ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

/**
 * Check if repository is already cloned and get last commit
 */
async function getRepositoryStatus(repoPath: string): Promise<{
  exists: boolean;
  lastCommit?: string;
  lastUpdate?: string;
  branch?: string;
}> {
  if (!fs.existsSync(repoPath)) {
    return { exists: false };
  }

  try {
    const { stdout: commitHash } = await execAsync('git rev-parse HEAD', { cwd: repoPath });
    const { stdout: branch } = await execAsync('git rev-parse --abbrev-ref HEAD', { cwd: repoPath });
    const { stdout: lastCommitDate } = await execAsync('git log -1 --format=%ci', { cwd: repoPath });

    return {
      exists: true,
      lastCommit: commitHash.trim(),
      branch: branch.trim(),
      lastUpdate: lastCommitDate.trim(),
    };
  } catch (error) {
    logger.warn('Failed to get repository status:', error);
    return { exists: true };
  }
}

/**
 * Update existing repository
 */
async function updateRepository(repoPath: string): Promise<{
  success: boolean;
  updated: boolean;
  newCommit?: string;
  changes?: string[];
}> {
  try {
    // Get current commit
    const { stdout: oldCommit } = await execAsync('git rev-parse HEAD', { cwd: repoPath });

    // Fetch and pull latest changes
    await execAsync('git fetch origin', { cwd: repoPath });
    const { stdout: pullOutput } = await execAsync('git pull origin', { cwd: repoPath });

    // Get new commit
    const { stdout: newCommit } = await execAsync('git rev-parse HEAD', { cwd: repoPath });

    const updated = oldCommit.trim() !== newCommit.trim();

    // Get changed files if updated
    let changes: string[] = [];
    if (updated) {
      const { stdout: diffOutput } = await execAsync(
        `git diff --name-only ${oldCommit.trim()} ${newCommit.trim()}`,
        { cwd: repoPath }
      );
      changes = diffOutput.trim().split('\n').filter(Boolean);
    }

    return {
      success: true,
      updated,
      newCommit: newCommit.trim(),
      changes,
    };
  } catch (error: any) {
    logger.error('Failed to update repository:', error);
    return {
      success: false,
      updated: false,
    };
  }
}

/**
 * POST /api/projects/download
 * Download a GitHub project and return file structure
 */
router.post(
  '/download',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      logger.info('Project download request received', {
        headers: req.headers,
        user: (req as any).user,
      });
      
      const userId = (req as any).user?.userId;
      if (!userId) {
        logger.warn('No userId found in request', { user: (req as any).user });
        res.status(401).json({ error: 'Unauthorized: No user ID' });
        return;
      }

      const validation = downloadProjectSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          error: 'Invalid request',
          details: validation.error.errors,
        });
        return;
      }

      const { githubUrl, branch, depth } = validation.data;

      // Parse GitHub URL
      const parsed = parseGitHubUrl(githubUrl);
      if (!parsed) {
        res.status(400).json({
          error: 'Invalid GitHub URL',
          message: 'Expected formats: https://github.com/owner/repo, git@github.com:owner/repo.git, or owner/repo',
        });
        return;
      }

      const targetBranch = branch || parsed.branch || 'main';
      const service = getGitHubService();

      logger.info('Downloading project', {
        userId,
        owner: parsed.owner,
        repo: parsed.repo,
        branch: targetBranch,
      });

      // Check if already exists
      const repoPath = path.join(
        process.env.CLONE_BASE_PATH || '/tmp/callisto-repos',
        userId,
        `${parsed.owner}-${parsed.repo}`
      );

      const status = await getRepositoryStatus(repoPath);

      let result;
      let updated = false;
      let changes: string[] = [];

      if (status.exists) {
        // Repository exists, try to update it
        logger.info('Repository already exists, updating...', { repoPath });
        const updateResult = await updateRepository(repoPath);
        updated = updateResult.updated;
        changes = updateResult.changes || [];

        if (updateResult.success) {
          logger.info('Repository updated', {
            updated: updateResult.updated,
            changes: changes.length,
          });
        }
      } else {
        // Clone new repository
        result = await service.cloneRepository(userId, {
          owner: parsed.owner,
          repo: parsed.repo,
          branch: targetBranch,
          depth,
        });

        logger.info('Repository cloned successfully', {
          path: result.path,
          projectType: result.projectType?.type,
        });
      }

      // Build file tree
      const fileTree = await buildFileTree(repoPath);

      // Get repository info
      const repoInfo = await service.getRepository(parsed.owner, parsed.repo);

      // Get updated status
      const updatedStatus = await getRepositoryStatus(repoPath);

      res.json({
        success: true,
        message: status.exists
          ? updated
            ? 'Project updated successfully'
            : 'Project already up to date'
          : 'Project downloaded successfully',
        project: {
          id: `${parsed.owner}-${parsed.repo}`,
          name: parsed.repo,
          owner: parsed.owner,
          full_name: `${parsed.owner}/${parsed.repo}`,
          description: repoInfo.description,
          language: repoInfo.language,
          branch: targetBranch,
          url: githubUrl,
          localPath: repoPath,
          lastCommit: updatedStatus.lastCommit,
          lastUpdate: updatedStatus.lastUpdate,
          projectType: result?.projectType,
          buildConfig: result?.buildConfig,
        },
        fileTree,
        updated,
        changes,
        statistics: {
          totalFiles: countFiles(fileTree),
          totalDirectories: countDirectories(fileTree),
          changedFiles: changes.length,
        },
      });
    } catch (error: any) {
      logger.error('Failed to download project:', error);
      res.status(500).json({
        error: 'Failed to download project',
        message: error.message,
      });
    }
  }
);

/**
 * POST /api/projects/:projectId/update
 * Update an existing project with latest changes
 */
router.post(
  '/:projectId/update',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const projectId = req.params.projectId;
      if (!projectId) {
        res.status(400).json({ error: 'Project ID is required' });
        return;
      }
      const repoPath = resolveProjectRepositoryPath(userId, projectId);

      const status = await getRepositoryStatus(repoPath);
      if (!status.exists) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }

      logger.info('Updating project', { userId, projectId, repoPath });

      const updateResult = await updateRepository(repoPath);

      if (!updateResult.success) {
        res.status(500).json({ error: 'Failed to update project' });
        return;
      }

      // Build file tree
      const fileTree = await buildFileTree(repoPath);

      // Get updated status
      const updatedStatus = await getRepositoryStatus(repoPath);

      res.json({
        success: true,
        updated: updateResult.updated,
        message: updateResult.updated
          ? 'Project updated successfully'
          : 'Project already up to date',
        project: {
          id: projectId,
          lastCommit: updatedStatus.lastCommit,
          lastUpdate: updatedStatus.lastUpdate,
          branch: updatedStatus.branch,
        },
        fileTree,
        changes: updateResult.changes || [],
        statistics: {
          totalFiles: countFiles(fileTree),
          totalDirectories: countDirectories(fileTree),
          changedFiles: (updateResult.changes || []).length,
        },
      });
    } catch (error: any) {
      logger.error('Failed to update project:', error);
      res.status(500).json({
        error: 'Failed to update project',
        message: error.message,
      });
    }
  }
);

/**
 * GET /api/projects/:projectId/tree
 * Get file tree for an existing project
 */
router.get(
  '/:projectId/tree',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const projectId = req.params.projectId;
      if (!projectId) {
        res.status(400).json({ error: 'Project ID is required' });
        return;
      }
      const repoPath = resolveProjectRepositoryPath(userId, projectId);

      const status = await getRepositoryStatus(repoPath);
      if (!status.exists) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }

      const fileTree = await buildFileTree(repoPath);

      res.json({
        success: true,
        project: {
          id: projectId,
          lastCommit: status.lastCommit,
          lastUpdate: status.lastUpdate,
          branch: status.branch,
        },
        fileTree,
        statistics: {
          totalFiles: countFiles(fileTree),
          totalDirectories: countDirectories(fileTree),
        },
      });
    } catch (error: any) {
      logger.error('Failed to get project tree:', error);
      res.status(500).json({
        error: 'Failed to get project tree',
        message: error.message,
      });
    }
  }
);

router.get(
  '/:projectId/file',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const projectId = req.params.projectId;
      const filePath = typeof req.query.path === 'string' ? req.query.path : '';

      if (!projectId) {
        res.status(400).json({ error: 'Project ID is required' });
        return;
      }

      if (!filePath) {
        res.status(400).json({ error: 'File path is required' });
        return;
      }

      const repoPath = resolveProjectRepositoryPath(userId, projectId);

      const status = await getRepositoryStatus(repoPath);
      if (!status.exists) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }

      const resolved = isSafeProjectPath(repoPath, filePath);
      if (!resolved) {
        res.status(400).json({ error: 'Invalid file path' });
        return;
      }

      const stats = await fs.promises.stat(resolved);
      if (stats.isDirectory()) {
        res.status(400).json({ error: 'Path points to a directory' });
        return;
      }

      if (stats.size > 1024 * 1024 * 2) {
        res.status(413).json({ error: 'File is too large to preview' });
        return;
      }

      const contentBuffer = await fs.promises.readFile(resolved);
      const content = contentBuffer.toString('utf-8');

      res.json({
        success: true,
        file: {
          projectId,
          path: filePath,
          size: stats.size,
          modifiedAt: stats.mtime.toISOString(),
          content,
        },
      });
    } catch (error: any) {
      logger.error('Failed to get project file content:', error);
      res.status(500).json({
        error: 'Failed to read project file',
        message: error.message,
      });
    }
  }
);

/**
 * GET /api/projects/:projectId/status
 * Get project status and information
 */
router.get(
  '/:projectId/status',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const projectId = req.params.projectId;
      if (!projectId) {
        res.status(400).json({ error: 'Project ID is required' });
        return;
      }
      const repoPath = resolveProjectRepositoryPath(userId, projectId);

      const status = await getRepositoryStatus(repoPath);

      res.json({
        success: true,
        project: {
          id: projectId,
          exists: status.exists,
          lastCommit: status.lastCommit,
          lastUpdate: status.lastUpdate,
          branch: status.branch,
          localPath: repoPath,
        },
      });
    } catch (error: any) {
      logger.error('Failed to get project status:', error);
      res.status(500).json({
        error: 'Failed to get project status',
        message: error.message,
      });
    }
  }
);

// Helper functions
function countFiles(nodes: FileNode[]): number {
  return nodes.reduce((count, node) => {
    if (node.type === 'file') {
      return count + 1;
    }
    return count + (node.children ? countFiles(node.children) : 0);
  }, 0);
}

function countDirectories(nodes: FileNode[]): number {
  return nodes.reduce((count, node) => {
    if (node.type === 'directory') {
      return count + 1 + (node.children ? countDirectories(node.children) : 0);
    }
    return count;
  }, 0);
}

/**
 * GET /api/projects/list
 * List all downloaded projects for the current user
 */
router.get(
  '/list',
  authenticateToken,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const roots = getProjectRootsForUser(userId);
      const projects = [];

      for (const root of roots) {
        if (!fs.existsSync(root)) continue;

        const projectDirs = await fs.promises.readdir(root, { withFileTypes: true });
        for (const dir of projectDirs) {
          if (!dir.isDirectory()) continue;

          const projectPath = path.join(root, dir.name);
          const status = await getRepositoryStatus(projectPath);

          if (status.exists) {
            let owner = 'unknown';
            let repo = 'unknown';

            try {
              const { stdout: remoteUrl } = await execAsync('git config --get remote.origin.url', { cwd: projectPath });
              const gitUrl = remoteUrl.trim();

              const httpsMatch = gitUrl.match(/github\.com[/:]([^/]+)\/(.+?)(\.git)?$/);
              if (httpsMatch && httpsMatch[1] && httpsMatch[2]) {
                owner = httpsMatch[1];
                repo = httpsMatch[2];
              } else {
                const identity = deriveProjectIdentity(dir.name);
                owner = identity.owner;
                repo = identity.repo;
              }
            } catch (error) {
              logger.warn('Could not get git remote URL, using fallback parsing', { projectPath });
              const identity = deriveProjectIdentity(dir.name);
              owner = identity.owner;
              repo = identity.repo;
            }

            projects.push({
              projectId: dir.name,
              repoUrl: `https://github.com/${owner}/${repo}`,
              owner,
              repo,
              status: root.includes('downloaded-projects') ? 'downloaded' : 'ready',
              lastCommit: status.lastCommit,
              branch: status.branch,
              lastUpdate: status.lastUpdate,
            });
          }
        }
      }

      projects.sort((left, right) => {
        const leftPriority = left.status === 'downloaded' ? 0 : 1;
        const rightPriority = right.status === 'downloaded' ? 0 : 1;

        if (leftPriority !== rightPriority) {
          return leftPriority - rightPriority;
        }

        return String(left.projectId).localeCompare(String(right.projectId));
      });

      res.json({
        success: true,
        projects,
        count: projects.length,
        message: projects.length > 0 ? `Found ${projects.length} project(s)` : 'No projects downloaded yet',
      });
    } catch (error: any) {
      logger.error('Failed to list projects:', error);
      res.status(500).json({
        error: 'Failed to list projects',
        message: error.message,
      });
    }
  }
);

export default router;
