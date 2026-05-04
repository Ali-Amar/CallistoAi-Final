import simpleGit from 'simple-git';
import type { SimpleGit, CloneOptions } from 'simple-git';
import { codeGraphService } from './code-graph.service.js';
import { architectureDetectorService } from './architecture-detector.service.js';
import { neo4jService } from './neo4j.service.js';
import { callLLM } from '../agents/llm/openrouter.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';

export type SupportedPlatform = 'github' | 'gitlab' | 'azure_devops' | 'bitbucket' | 'generic_git';

export interface PlatformCredentialFormat {
  platform: SupportedPlatform;
  authMethod: 'token' | 'oauth' | 'ssh' | 'pat' | 'app_password';
  urlFormat: string;
  credentialFields: Array<{
    name: string;
    description: string;
    example?: string;
    required: boolean;
  }>;
  cloneUrlTemplate: string;
  docUrl?: string;
  notes?: string;
}

export interface DownloadRequest {
  repoUrl: string;
  branch?: string;
  platform?: SupportedPlatform;
  credentials?: Record<string, string>;
  targetDir?: string;
  projectId?: string;
  executionTarget?: 'local' | 'cloud';
  remoteHost?: string;
  remoteUser?: string;
  remotePort?: number;
  remoteBaseDir?: string;
  sshKeyPath?: string;
}

export interface DownloadResult {
  success: boolean;
  localPath: string;
  platform: SupportedPlatform;
  repoName: string;
  branch: string;
  message: string;
  projectId: string;
  executionTarget: 'local' | 'cloud';
  remoteHost?: string;
}

const BASE_PROJECTS_DIR = process.env.PROJECTS_BASE_DIR || path.join(process.cwd(), 'downloaded-projects');
const execAsync = promisify(exec);

class ProjectDownloadService {
  private git: SimpleGit;

  constructor() {
    this.git = simpleGit();
  }

  async inferPlatformFromDocUrl(docUrl: string): Promise<PlatformCredentialFormat> {
    logger.info('Inferring platform from documentation URL', { docUrl });

    let docContent = '';
    try {
      const response = await fetch(docUrl, {
        headers: { 'User-Agent': 'CallistoAI/1.0' },
      });
      if (response.ok) {
        const html = await response.text();
        docContent = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 4000);
      }
    } catch (error) {
      logger.warn('Failed to fetch doc URL content', { docUrl, error });
      docContent = `Documentation URL: ${docUrl}`;
    }

    const prompt = `You are analyzing platform documentation to extract Git repository access information.

Documentation URL: ${docUrl}
Documentation content excerpt:
${docContent}

Based on this documentation, extract the following as JSON:
- platform: one of "github", "gitlab", "azure_devops", "bitbucket", "generic_git"
- authMethod: one of "token", "oauth", "ssh", "pat", "app_password"
- urlFormat: describe the URL format for this platform (e.g. "https://github.com/{owner}/{repo}")
- credentialFields: array of objects with {name, description, example, required} describing what credentials are needed
- cloneUrlTemplate: the git clone URL template with placeholders like {token}, {username}, {owner}, {repo}
- notes: any important notes about authentication or usage

Respond ONLY with valid JSON.`;

    try {
      const llmResponse = await callLLM(
        [{ role: 'user', content: prompt }],
        { temperature: 0.1, maxTokens: 800 }
      );

      const jsonMatch = llmResponse.content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON in LLM response');

      const parsed = JSON.parse(jsonMatch[0]) as PlatformCredentialFormat;
      parsed.docUrl = docUrl;

      await this.storeCredentialFormatInGraph(parsed);
      return parsed;
    } catch (error) {
      logger.warn('LLM inference failed, using fallback detection', { docUrl, error });
      return this.fallbackPlatformDetection(docUrl);
    }
  }

  async storeCredentialFormatInGraph(format: PlatformCredentialFormat): Promise<void> {
    try {
      await neo4jService.executeQuery(
        `MERGE (pf:PlatformCredentialFormat {platform: $platform})
         ON CREATE SET pf.createdAt = datetime()
         SET pf.authMethod = $authMethod,
             pf.urlFormat = $urlFormat,
             pf.credentialFields = $credentialFields,
             pf.cloneUrlTemplate = $cloneUrlTemplate,
             pf.docUrl = $docUrl,
             pf.notes = $notes,
             pf.updatedAt = datetime()`,
        {
          platform: format.platform,
          authMethod: format.authMethod,
          urlFormat: format.urlFormat,
          credentialFields: JSON.stringify(format.credentialFields),
          cloneUrlTemplate: format.cloneUrlTemplate,
          docUrl: format.docUrl || null,
          notes: format.notes || null,
        }
      );
      logger.info('Platform credential format stored in graph', { platform: format.platform });
    } catch (error) {
      logger.warn('Failed to store credential format in Neo4j', { error });
    }
  }

  async getStoredCredentialFormat(platform: SupportedPlatform): Promise<PlatformCredentialFormat | null> {
    try {
      const records = await neo4jService.executeQuery<any>(
        `MATCH (pf:PlatformCredentialFormat {platform: $platform}) RETURN pf`,
        { platform }
      );
      if (records.length === 0) return null;
      const p = records[0].pf.properties;
      return {
        platform: p.platform,
        authMethod: p.authMethod,
        urlFormat: p.urlFormat,
        credentialFields: JSON.parse(p.credentialFields || '[]'),
        cloneUrlTemplate: p.cloneUrlTemplate,
        docUrl: p.docUrl,
        notes: p.notes,
      };
    } catch (error) {
      return null;
    }
  }

  async downloadProject(request: DownloadRequest): Promise<DownloadResult> {
    const projectId = request.projectId || uuidv4();
    const platform = request.platform || this.detectPlatformFromUrl(request.repoUrl);
    const branch = request.branch || 'main';
    const executionTarget = request.executionTarget || 'local';

    const repoName = this.extractRepoName(request.repoUrl);
    const targetDir = request.targetDir || path.join(BASE_PROJECTS_DIR, `${repoName}-${projectId.slice(0, 8)}`);

    if (!fs.existsSync(BASE_PROJECTS_DIR)) {
      fs.mkdirSync(BASE_PROJECTS_DIR, { recursive: true });
    }

    const cloneUrl = this.buildAuthenticatedUrl(request.repoUrl, platform, request.credentials || {});

    logger.info('Downloading project', { repoName, platform, targetDir, branch, executionTarget });

    try {
      if (executionTarget === 'cloud') {
        const remoteHost = request.remoteHost?.trim();
        const remoteUser = request.remoteUser?.trim();
        if (!remoteHost || !remoteUser) {
          throw new Error('remoteHost and remoteUser are required when executionTarget is cloud');
        }

        const remoteBaseDir = request.remoteBaseDir || '~/callisto-projects';
        const remotePort = request.remotePort || 22;
        const remotePath = `${remoteBaseDir}/${repoName}-${projectId.slice(0, 8)}`;

        const remoteResult = await this.downloadProjectToRemote({
          cloneUrl,
          branch,
          remoteHost,
          remoteUser,
          remotePort,
          remotePath,
          sshKeyPath: request.sshKeyPath,
        });

        await this.storeDownloadRecordInGraph(projectId, repoName, request.repoUrl, platform, branch, remotePath);

        return {
          success: true,
          localPath: remotePath,
          platform,
          repoName,
          branch,
          message: `Project ${repoName} downloaded to remote host ${remoteHost}`,
          projectId,
          executionTarget,
          remoteHost,
        };
      }

      if (fs.existsSync(targetDir)) {
        const repo = simpleGit(targetDir);
        await repo.pull();
        logger.info('Project updated via pull', { targetDir });
      } else {
        const cloneOptions: CloneOptions = { '--branch': branch, '--depth': 1 };
        await simpleGit().clone(cloneUrl, targetDir, cloneOptions);
        logger.info('Project cloned', { targetDir });
      }

      await this.storeDownloadRecordInGraph(projectId, repoName, request.repoUrl, platform, branch, targetDir);

      setImmediate(() => {
        codeGraphService.scanProject(projectId, targetDir)
          .then(graph => architectureDetectorService.detectArchitecture(projectId, targetDir, graph))
          .catch((err: Error) => logger.warn('Background code analysis failed', { error: err.message, projectId }));
      });

      return {
        success: true,
        localPath: targetDir,
        platform,
        repoName,
        branch,
        message: `Project ${repoName} downloaded successfully`,
        projectId,
        executionTarget,
      };
    } catch (error: any) {
      logger.error('Failed to download project', { error: error.message, repoName });
      throw new Error(`Download failed: ${error.message}`);
    }
  }

  private async downloadProjectToRemote(input: {
    cloneUrl: string;
    branch: string;
    remoteHost: string;
    remoteUser: string;
    remotePort: number;
    remotePath: string;
    sshKeyPath?: string;
  }): Promise<{ remotePath: string }> {
    const keyArg = input.sshKeyPath ? ` -i "${input.sshKeyPath}"` : '';
    const remote = `${input.remoteUser}@${input.remoteHost}`;
    const safeRemotePath = input.remotePath.replace(/"/g, '\\"');
    const safeCloneUrl = input.cloneUrl.replace(/"/g, '\\"');
    const safeBranch = input.branch.replace(/"/g, '\\"');

    const command = [
      `ssh -p ${input.remotePort}${keyArg} ${remote}`,
      `\"mkdir -p ${safeRemotePath} && `,
      `if [ -d ${safeRemotePath}/.git ]; then `,
      `cd ${safeRemotePath} && git fetch --all && git pull; `,
      `else rm -rf ${safeRemotePath} && git clone --branch ${safeBranch} --depth 1 ${safeCloneUrl} ${safeRemotePath}; fi\"`,
    ].join('');

    await execAsync(command, { timeout: 180000 });
    return { remotePath: input.remotePath };
  }

  async getDownloadedProjects(): Promise<any[]> {
    try {
      const records = await neo4jService.executeQuery<any>(
        `MATCH (dp:DownloadedProject) RETURN dp ORDER BY dp.createdAt DESC LIMIT 50`,
        {}
      );

      // Extract node properties from Neo4j result format
      const projects = records.map(record => {
        // Neo4j driver returns { dp: Node }
        // Node has .properties attribute
        if (record.dp) {
          // Check if it's a Neo4j Node object
          if (typeof record.dp === 'object') {
            // Try properties first (standard Neo4j driver)
            if ('properties' in record.dp && record.dp.properties) {
              return record.dp.properties;
            }
            // If no properties key, maybe it's already flattened
            return record.dp;
          }
        }
        // Fallback to whole record
        return record;
      });

      return projects;
    } catch (error: any) {
      logger.error('Failed to retrieve downloaded projects', { 
        error: error.message,
        stack: error.stack
      });
      return [];
    }
  }
  private buildAuthenticatedUrl(repoUrl: string, platform: SupportedPlatform, credentials: Record<string, string>): string {
    const url = repoUrl.replace(/\.git$/, '');

    if (platform === 'github' && credentials.token) {
      const cleanUrl = url.replace('https://', '');
      return `https://${credentials.token}@${cleanUrl}.git`;
    }

    if (platform === 'gitlab' && credentials.token) {
      const cleanUrl = url.replace('https://', '');
      return `https://oauth2:${credentials.token}@${cleanUrl}.git`;
    }

    if (platform === 'azure_devops' && credentials.pat) {
      const cleanUrl = url.replace('https://', '');
      return `https://:${credentials.pat}@${cleanUrl}`;
    }

    if (platform === 'bitbucket' && credentials.username && credentials.app_password) {
      const cleanUrl = url.replace('https://', '');
      return `https://${credentials.username}:${credentials.app_password}@${cleanUrl}.git`;
    }

    return repoUrl.endsWith('.git') ? repoUrl : `${repoUrl}.git`;
  }

  private detectPlatformFromUrl(url: string): SupportedPlatform {
    if (url.includes('github.com')) return 'github';
    if (url.includes('gitlab.com') || url.includes('gitlab.')) return 'gitlab';
    if (url.includes('dev.azure.com') || url.includes('visualstudio.com')) return 'azure_devops';
    if (url.includes('bitbucket.org')) return 'bitbucket';
    return 'generic_git';
  }

  private extractRepoName(url: string): string {
    const parts = url.replace(/\.git$/, '').split('/');
    return parts[parts.length - 1] || 'repository';
  }

  private fallbackPlatformDetection(docUrl: string): PlatformCredentialFormat {
    if (docUrl.includes('github')) {
      return {
        platform: 'github',
        authMethod: 'token',
        urlFormat: 'https://github.com/{owner}/{repo}',
        credentialFields: [
          { name: 'token', description: 'GitHub Personal Access Token (PAT)', example: 'ghp_xxxxxxxxxxxx', required: true },
        ],
        cloneUrlTemplate: 'https://{token}@github.com/{owner}/{repo}.git',
        docUrl,
      };
    }
    if (docUrl.includes('gitlab')) {
      return {
        platform: 'gitlab',
        authMethod: 'token',
        urlFormat: 'https://gitlab.com/{owner}/{repo}',
        credentialFields: [
          { name: 'token', description: 'GitLab Personal Access Token', example: 'glpat-xxxx', required: true },
        ],
        cloneUrlTemplate: 'https://oauth2:{token}@gitlab.com/{owner}/{repo}.git',
        docUrl,
      };
    }
    if (docUrl.includes('azure') || docUrl.includes('microsoft')) {
      return {
        platform: 'azure_devops',
        authMethod: 'pat',
        urlFormat: 'https://dev.azure.com/{org}/{project}/_git/{repo}',
        credentialFields: [
          { name: 'pat', description: 'Azure DevOps Personal Access Token', required: true },
          { name: 'org', description: 'Azure DevOps Organization name', required: true },
        ],
        cloneUrlTemplate: 'https://:{pat}@dev.azure.com/{org}/{project}/_git/{repo}',
        docUrl,
      };
    }
    if (docUrl.includes('bitbucket')) {
      return {
        platform: 'bitbucket',
        authMethod: 'app_password',
        urlFormat: 'https://bitbucket.org/{owner}/{repo}',
        credentialFields: [
          { name: 'username', description: 'Bitbucket username', required: true },
          { name: 'app_password', description: 'Bitbucket App Password', required: true },
        ],
        cloneUrlTemplate: 'https://{username}:{app_password}@bitbucket.org/{owner}/{repo}.git',
        docUrl,
      };
    }
    return {
      platform: 'generic_git',
      authMethod: 'token',
      urlFormat: '{repo_url}',
      credentialFields: [
        { name: 'username', description: 'Git username', required: false },
        { name: 'password', description: 'Git password or token', required: false },
      ],
      cloneUrlTemplate: '{repo_url}',
      docUrl,
    };
  }

  private async storeDownloadRecordInGraph(
    projectId: string,
    repoName: string,
    repoUrl: string,
    platform: SupportedPlatform,
    branch: string,
    localPath: string
  ): Promise<void> {
    try {
      await neo4jService.executeQuery(
        `MERGE (dp:DownloadedProject {id: $projectId})
         ON CREATE SET dp.createdAt = datetime()
         SET dp.repoName = $repoName,
             dp.repoUrl = $repoUrl,
             dp.platform = $platform,
             dp.branch = $branch,
             dp.localPath = $localPath,
             dp.updatedAt = datetime()
         WITH dp
         MERGE (pf:PlatformCredentialFormat {platform: $platform})
         ON CREATE SET pf.createdAt = datetime()
         SET pf.updatedAt = datetime()
         MERGE (dp)-[:HOSTED_ON]->(pf)
         RETURN dp.id as id, dp.repoName as repoName`,
        { projectId, repoName, repoUrl, platform, branch, localPath }
      );
      logger.info('Download record stored in Neo4j', { projectId, repoName, platform });
    } catch (error: any) {
      logger.error('Failed to store download record in graph', {
        error: error.message,
        errorCode: error.code,
        projectId,
        platform,
        repoName
      });
    }
  }
}

export const projectDownloadService = new ProjectDownloadService();
