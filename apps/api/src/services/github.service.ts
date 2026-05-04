/**
 * GitHub Service
 * Integrates with GitHub REST API for repository operations
 * Uses credential placeholders for secure token handling
 */

import crypto from 'crypto';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../utils/logger.js';
import { CredentialService, getCredentialService } from './credential.service.js';
import type {
  GitHubRepository,
  GitHubBranch,
  GitHubCommit,
  GitHubContent,
  GitHubWebhookEvent,
  CloneRepositoryRequest,
  CloneResult,
  ProjectType,
  BuildConfig,
  RepositoryAnalysis,
  WebhookProcessResult,
  RateLimitInfo,
} from '../types/github.types.js';

const execAsync = promisify(exec);

const GITHUB_API_BASE = 'https://api.github.com';
const CLONE_BASE_PATH = process.env.CLONE_BASE_PATH || '/tmp/callisto-repos';

/**
 * Parse GitHub URL to extract owner and repo
 * Supports various GitHub URL formats:
 * - https://github.com/owner/repo
 * - https://github.com/owner/repo.git
 * - git@github.com:owner/repo.git
 * - github.com/owner/repo
 * - owner/repo
 */
export function parseGitHubUrl(url: string): { owner: string; repo: string; branch?: string } | null {
  // Remove trailing slashes and .git
  let cleanUrl = url.trim().replace(/\/$/, '').replace(/\.git$/, '');
  
  // Handle git@github.com:owner/repo format
  const sshMatch = cleanUrl.match(/^git@github\.com:([^\/]+)\/(.+)$/);
  if (sshMatch) {
    return { owner: sshMatch[1]!, repo: sshMatch[2]! };
  }
  
  // Handle https://github.com/owner/repo format
  const httpsMatch = cleanUrl.match(/^https?:\/\/github\.com\/([^\/]+)\/([^\/]+)(?:\/tree\/([^\/]+))?/);
  if (httpsMatch) {
    return { owner: httpsMatch[1]!, repo: httpsMatch[2]!, branch: httpsMatch[3] };
  }
  
  // Handle github.com/owner/repo format (without protocol)
  const noProtocolMatch = cleanUrl.match(/^github\.com\/([^\/]+)\/([^\/]+)/);
  if (noProtocolMatch) {
    return { owner: noProtocolMatch[1]!, repo: noProtocolMatch[2]! };
  }
  
  // Handle simple owner/repo format
  const simpleMatch = cleanUrl.match(/^([^\/\s]+)\/([^\/\s]+)$/);
  if (simpleMatch) {
    return { owner: simpleMatch[1]!, repo: simpleMatch[2]! };
  }
  
  return null;
}

/**
 * GitHub Service for repository operations
 */
export class GitHubService {
  private credentialService: CredentialService | null = null;
  private cache: Map<string, { data: any; timestamp: number }> = new Map();
  private cacheExpiry = 5 * 60 * 1000; // 5 minutes
  private webhookSecret: string | undefined;

  constructor(credentialService?: CredentialService) {
    this.credentialService = credentialService || null;
    this.webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

    // Ensure clone base path exists
    if (!fs.existsSync(CLONE_BASE_PATH)) {
      fs.mkdirSync(CLONE_BASE_PATH, { recursive: true });
    }

    logger.info('GitHubService initialized', {
      cloneBasePath: CLONE_BASE_PATH,
      webhookSecretConfigured: !!this.webhookSecret,
    });
  }

  /**
   * Clone repository from GitHub URL
   * Parses the URL and clones the repository
   */
  async cloneFromUrl(
    userId: string,
    githubUrl: string,
    options: {
      branch?: string;
      depth?: number;
      credentialPlaceholder?: string;
    } = {}
  ): Promise<CloneResult> {
    const parsed = parseGitHubUrl(githubUrl);
    if (!parsed) {
      throw new Error(`Invalid GitHub URL: ${githubUrl}. Expected formats: https://github.com/owner/repo, git@github.com:owner/repo.git, or owner/repo`);
    }

    const branch = options.branch || parsed.branch || 'main';

    return this.cloneRepository(userId, {
      owner: parsed.owner,
      repo: parsed.repo,
      branch,
      depth: options.depth,
      credentialPlaceholder: options.credentialPlaceholder,
    });
  }

  /**
   * Get repository metadata from URL
   */
  async getRepositoryFromUrl(
    githubUrl: string,
    token?: string
  ): Promise<GitHubRepository> {
    const parsed = parseGitHubUrl(githubUrl);
    if (!parsed) {
      throw new Error(`Invalid GitHub URL: ${githubUrl}`);
    }
    return this.getRepository(parsed.owner, parsed.repo, token);
  }

  /**
   * Analyze repository from URL
   */
  async analyzeRepositoryFromUrl(
    githubUrl: string,
    token?: string
  ): Promise<RepositoryAnalysis> {
    const parsed = parseGitHubUrl(githubUrl);
    if (!parsed) {
      throw new Error(`Invalid GitHub URL: ${githubUrl}`);
    }
    return this.analyzeRepository(parsed.owner, parsed.repo, token);
  }

  /**
   * Get repository metadata
   */
  async getRepository(
    owner: string,
    repo: string,
    token?: string
  ): Promise<GitHubRepository> {
    const cacheKey = `repo:${owner}/${repo}`;
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const response = await this.makeRequest(`/repos/${owner}/${repo}`, token);
    this.setCache(cacheKey, response);
    return response;
  }

  /**
   * List repository branches
   */
  async listBranches(
    owner: string,
    repo: string,
    token?: string,
    page = 1,
    perPage = 30
  ): Promise<GitHubBranch[]> {
    return this.makeRequest(
      `/repos/${owner}/${repo}/branches?page=${page}&per_page=${perPage}`,
      token
    );
  }

  /**
   * Get commit history
   */
  async getCommits(
    owner: string,
    repo: string,
    options: {
      sha?: string;
      path?: string;
      since?: string;
      until?: string;
      page?: number;
      perPage?: number;
    } = {},
    token?: string
  ): Promise<GitHubCommit[]> {
    const params = new URLSearchParams();
    if (options.sha) params.append('sha', options.sha);
    if (options.path) params.append('path', options.path);
    if (options.since) params.append('since', options.since);
    if (options.until) params.append('until', options.until);
    params.append('page', String(options.page || 1));
    params.append('per_page', String(options.perPage || 30));

    return this.makeRequest(
      `/repos/${owner}/${repo}/commits?${params.toString()}`,
      token
    );
  }

  /**
   * Get repository contents (files/directories)
   */
  async getContents(
    owner: string,
    repo: string,
    filePath: string = '',
    ref?: string,
    token?: string
  ): Promise<GitHubContent | GitHubContent[]> {
    const params = ref ? `?ref=${ref}` : '';
    return this.makeRequest(
      `/repos/${owner}/${repo}/contents/${filePath}${params}`,
      token
    );
  }

  /**
   * Get file content decoded
   */
  async getFileContent(
    owner: string,
    repo: string,
    filePath: string,
    ref?: string,
    token?: string
  ): Promise<{ content: string; sha: string; size: number }> {
    const response = await this.getContents(owner, repo, filePath, ref, token);
    
    if (Array.isArray(response)) {
      throw new Error(`${filePath} is a directory, not a file`);
    }

    if (response.type !== 'file' || !response.content) {
      throw new Error(`Cannot read content of ${response.type}`);
    }

    const content = Buffer.from(response.content, 'base64').toString('utf-8');
    return {
      content,
      sha: response.sha,
      size: response.size,
    };
  }

  /**
   * Clone repository to local filesystem
   */
  async cloneRepository(
    userId: string,
    request: CloneRepositoryRequest
  ): Promise<CloneResult> {
    const { owner, repo, branch = 'main', depth, credentialPlaceholder } = request;

    // Resolve credential if placeholder provided
    let token: string | undefined;
    if (credentialPlaceholder && this.credentialService) {
      const resolved = await this.credentialService.resolveCredential(
        userId,
        credentialPlaceholder,
        { serviceName: `${owner}/${repo}` }
      );
      if (resolved) {
        token = resolved.value.token;
      }
    }

    const repoPath = path.join(CLONE_BASE_PATH, userId, `${owner}-${repo}`);

    // Remove existing if present
    if (fs.existsSync(repoPath)) {
      await fs.promises.rm(repoPath, { recursive: true, force: true });
    }

    // Ensure parent directory exists
    await fs.promises.mkdir(path.dirname(repoPath), { recursive: true });

    // Build clone URL (with or without token)
    let cloneUrl = `https://github.com/${owner}/${repo}.git`;
    if (token) {
      cloneUrl = `https://${token}@github.com/${owner}/${repo}.git`;
    }

    // Build clone command
    let cloneCmd = `git clone ${cloneUrl} ${repoPath} --branch ${branch}`;
    if (depth) {
      cloneCmd += ` --depth ${depth}`;
    }

    try {
      await execAsync(cloneCmd, { timeout: 120000 });

      // Analyze project type
      const projectType = await this.detectProjectType(repoPath);
      const buildConfig = this.generateBuildConfig(projectType);

      logger.info('Repository cloned successfully', {
        owner,
        repo,
        branch,
        path: repoPath,
        projectType: projectType.type,
      });

      return {
        success: true,
        path: repoPath,
        repository: {
          name: repo,
          full_name: `${owner}/${repo}`,
          url: `https://github.com/${owner}/${repo}`,
          branch,
        },
        clonedAt: new Date().toISOString(),
        projectType,
        buildConfig,
      };
    } catch (error: any) {
      logger.error('Failed to clone repository', {
        owner,
        repo,
        error: error.message,
      });
      throw new Error(`Clone failed: ${error.message}`);
    }
  }

  /**
   * Analyze repository for project type and build configuration
   */
  async analyzeRepository(
    owner: string,
    repo: string,
    token?: string
  ): Promise<RepositoryAnalysis> {
    // Get repository info
    const repoInfo = await this.getRepository(owner, repo, token);

    // Get root contents
    const contents = (await this.getContents(owner, repo, '', undefined, token)) as GitHubContent[];
    const fileNames = contents.map((c) => c.name);

    // Detect files
    const files = {
      hasPackageJson: fileNames.includes('package.json'),
      hasRequirements: fileNames.includes('requirements.txt') || fileNames.includes('Pipfile'),
      hasPomXml: fileNames.includes('pom.xml'),
      hasGoMod: fileNames.includes('go.mod'),
      hasGemfile: fileNames.includes('Gemfile'),
      hasDockerfile: fileNames.includes('Dockerfile'),
      hasDockerCompose: fileNames.includes('docker-compose.yml') || fileNames.includes('docker-compose.yaml'),
      hasMakefile: fileNames.includes('Makefile'),
    };

    // Detect project type
    const projectType = this.inferProjectType(files, repoInfo.language);

    // Generate build config
    const buildConfig = this.generateBuildConfig(projectType);

    // Generate suggestions
    const suggestions: string[] = [];
    if (!files.hasDockerfile) {
      suggestions.push('Consider adding a Dockerfile for containerized builds');
    }
    if (projectType.type === 'nodejs' && !files.hasPackageJson) {
      suggestions.push('Missing package.json - initialize with npm init');
    }
    if (!fileNames.some((f) => f.includes('.github') || f.includes('.gitlab-ci') || f.includes('Jenkinsfile'))) {
      suggestions.push('No CI configuration detected - CallistoAI will generate one');
    }

    return {
      repository: {
        name: repoInfo.name,
        full_name: repoInfo.full_name,
        language: repoInfo.language,
        default_branch: repoInfo.default_branch,
      },
      projectType,
      buildConfig,
      files,
      suggestions,
    };
  }

  /**
   * Validate webhook signature
   */
  validateWebhookSignature(
    payload: string | Buffer,
    signature: string,
    algorithm: 'sha256' | 'sha1' = 'sha256'
  ): boolean {
    if (!this.webhookSecret) {
      throw new Error('Webhook secret not configured');
    }

    const payloadString = typeof payload === 'string' ? payload : payload.toString();
    const expectedSignature = `${algorithm}=${crypto
      .createHmac(algorithm, this.webhookSecret)
      .update(payloadString)
      .digest('hex')}`;

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }

  /**
   * Process webhook event
   */
  async processWebhookEvent(
    eventType: string,
    payload: any
  ): Promise<WebhookProcessResult> {
    logger.info('Processing webhook event', { eventType, repo: payload.repository?.full_name });

    switch (eventType) {
      case 'push':
        return this.handlePushEvent(payload);
      case 'pull_request':
        return this.handlePullRequestEvent(payload);
      case 'release':
        return this.handleReleaseEvent(payload);
      default:
        return {
          success: true,
          eventType,
          message: `Event ${eventType} received but not processed`,
        };
    }
  }

  /**
   * Get rate limit status
   */
  async getRateLimit(token?: string): Promise<RateLimitInfo> {
    const response = await this.makeRequest('/rate_limit', token);
    return response.rate;
  }

  // ============== Private Methods ==============

  private async makeRequest(endpoint: string, token?: string): Promise<any> {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'CallistoAI/1.0',
    };

    if (token) {
      headers.Authorization = `token ${token}`;
    } else if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
    }

    const response = await fetch(`${GITHUB_API_BASE}${endpoint}`, { headers });

    if (!response.ok) {
      const error = await response.json().catch(() => ({})) as { message?: string };
      throw new Error(error.message || `GitHub API error: ${response.status}`);
    }

    return response.json();
  }

  private getFromCache(key: string): any | null {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
      return cached.data;
    }
    return null;
  }

  private setCache(key: string, data: any): void {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  private async detectProjectType(repoPath: string): Promise<ProjectType> {
    const files = await fs.promises.readdir(repoPath);

    const hasPackageJson = files.includes('package.json');
    const hasRequirements = files.includes('requirements.txt') || files.includes('Pipfile');
    const hasPomXml = files.includes('pom.xml');
    const hasGoMod = files.includes('go.mod');
    const hasGemfile = files.includes('Gemfile');
    const hasDockerfile = files.includes('Dockerfile');
    const hasCsproj = files.some((f) => f.endsWith('.csproj'));

    // Check for CI configs
    const hasGitHubActions = files.includes('.github');
    const hasGitLabCI = files.includes('.gitlab-ci.yml');
    const hasJenkinsfile = files.includes('Jenkinsfile');

    let type: ProjectType['type'] = 'unknown';
    let language = 'unknown';
    let framework: string | undefined;
    let packageManager: string | undefined;

    if (hasPackageJson) {
      type = 'nodejs';
      language = 'JavaScript/TypeScript';
      packageManager = 'npm';
      
      // Try to detect framework
      try {
        const pkgJson = JSON.parse(
          await fs.promises.readFile(path.join(repoPath, 'package.json'), 'utf-8')
        );
        const deps = { ...pkgJson.dependencies, ...pkgJson.devDependencies };
        if (deps.react) framework = 'React';
        else if (deps.vue) framework = 'Vue';
        else if (deps.express) framework = 'Express';
        else if (deps.next) framework = 'Next.js';
        else if (deps.nest) framework = 'NestJS';
      } catch {}
    } else if (hasRequirements) {
      type = 'python';
      language = 'Python';
      packageManager = 'pip';
    } else if (hasPomXml) {
      type = 'java';
      language = 'Java';
      packageManager = 'maven';
    } else if (hasGoMod) {
      type = 'go';
      language = 'Go';
      packageManager = 'go modules';
    } else if (hasGemfile) {
      type = 'ruby';
      language = 'Ruby';
      packageManager = 'bundler';
    } else if (hasCsproj) {
      type = 'dotnet';
      language = 'C#';
      packageManager = 'nuget';
    } else if (hasDockerfile) {
      type = 'docker';
      language = 'Docker';
    }

    let ciType: string | undefined;
    if (hasGitHubActions) ciType = 'github-actions';
    else if (hasGitLabCI) ciType = 'gitlab-ci';
    else if (hasJenkinsfile) ciType = 'jenkins';

    return {
      type,
      language,
      framework,
      packageManager,
      hasDockerfile,
      hasCI: !!ciType,
      ciType,
    };
  }

  private inferProjectType(
    files: Record<string, boolean>,
    language: string | null
  ): ProjectType {
    let type: ProjectType['type'] = 'unknown';
    let detectedLanguage = language || 'unknown';
    let packageManager: string | undefined;

    if (files.hasPackageJson) {
      type = 'nodejs';
      detectedLanguage = 'JavaScript/TypeScript';
      packageManager = 'npm';
    } else if (files.hasRequirements) {
      type = 'python';
      detectedLanguage = 'Python';
      packageManager = 'pip';
    } else if (files.hasPomXml) {
      type = 'java';
      detectedLanguage = 'Java';
      packageManager = 'maven';
    } else if (files.hasGoMod) {
      type = 'go';
      detectedLanguage = 'Go';
      packageManager = 'go modules';
    } else if (files.hasGemfile) {
      type = 'ruby';
      detectedLanguage = 'Ruby';
      packageManager = 'bundler';
    } else if (files.hasDockerfile) {
      type = 'docker';
      detectedLanguage = 'Docker';
    }

    return {
      type,
      language: detectedLanguage,
      packageManager,
      hasDockerfile: files.hasDockerfile ?? false,
      hasCI: false,
    };
  }

  private generateBuildConfig(projectType: ProjectType): BuildConfig {
    const configs: Record<string, BuildConfig> = {
      nodejs: {
        installCommand: 'npm ci',
        buildCommand: 'npm run build',
        testCommand: 'npm test',
        timeout: 600000,
      },
      python: {
        installCommand: 'pip install -r requirements.txt',
        buildCommand: 'python setup.py build',
        testCommand: 'pytest',
        timeout: 600000,
      },
      java: {
        installCommand: 'mvn dependency:resolve',
        buildCommand: 'mvn clean package -DskipTests',
        testCommand: 'mvn test',
        timeout: 900000,
      },
      go: {
        installCommand: 'go mod download',
        buildCommand: 'go build -o app .',
        testCommand: 'go test ./...',
        timeout: 600000,
      },
      ruby: {
        installCommand: 'bundle install',
        buildCommand: 'bundle exec rake build',
        testCommand: 'bundle exec rspec',
        timeout: 600000,
      },
      dotnet: {
        installCommand: 'dotnet restore',
        buildCommand: 'dotnet build --configuration Release',
        testCommand: 'dotnet test',
        timeout: 600000,
      },
      docker: {
        buildCommand: 'docker build -t app .',
        testCommand: 'docker run --rm app test',
        dockerBuildCommand: 'docker build -t app .',
        timeout: 900000,
      },
      unknown: {
        buildCommand: 'make build || echo "No build step"',
        testCommand: 'make test || echo "No test step"',
        timeout: 600000,
      },
    };

    const defaultConfig: BuildConfig = {
      buildCommand: 'make build || echo "No build step"',
      testCommand: 'make test || echo "No test step"',
      timeout: 600000,
    };
    let config: BuildConfig = configs[projectType.type] ?? defaultConfig;

    if (projectType.hasDockerfile && projectType.type !== 'docker' && config) {
      config = { 
        buildCommand: config.buildCommand,
        testCommand: config.testCommand,
        installCommand: config.installCommand,
        timeout: config.timeout,
        environment: config.environment,
        dockerBuildCommand: 'docker build -t app .' 
      };
    }

    return config;
  }

  private async handlePushEvent(payload: any): Promise<WebhookProcessResult> {
    const branch = payload.ref?.replace('refs/heads/', '');
    const commitHash = payload.after;
    const repository = payload.repository;

    // Create build task
    const taskId = crypto.randomUUID();

    logger.info('Creating build task from push event', {
      taskId,
      repo: repository.full_name,
      branch,
      commit: commitHash?.slice(0, 7),
    });

    return {
      success: true,
      eventType: 'push',
      buildTask: {
        taskId,
        serviceName: repository.name,
        branch,
        commitHash,
      },
      message: `Build task created for push to ${branch}`,
    };
  }

  private async handlePullRequestEvent(payload: any): Promise<WebhookProcessResult> {
    const action = payload.action;
    const pr = payload.pull_request;
    const repository = payload.repository;

    // Only process opened/synchronized PRs
    if (!['opened', 'synchronize', 'reopened'].includes(action)) {
      return {
        success: true,
        eventType: 'pull_request',
        action,
        message: `PR action ${action} not processed`,
      };
    }

    const taskId = crypto.randomUUID();

    logger.info('Creating build task from PR event', {
      taskId,
      repo: repository.full_name,
      pr: pr.number,
      action,
    });

    return {
      success: true,
      eventType: 'pull_request',
      action,
      buildTask: {
        taskId,
        serviceName: repository.name,
        branch: pr.head.ref,
        commitHash: pr.head.sha,
      },
      message: `Build task created for PR #${pr.number}`,
    };
  }

  private async handleReleaseEvent(payload: any): Promise<WebhookProcessResult> {
    const action = payload.action;
    const release = payload.release;
    const repository = payload.repository;

    if (action !== 'published') {
      return {
        success: true,
        eventType: 'release',
        action,
        message: `Release action ${action} not processed`,
      };
    }

    const taskId = crypto.randomUUID();

    logger.info('Creating build task from release event', {
      taskId,
      repo: repository.full_name,
      tag: release.tag_name,
    });

    return {
      success: true,
      eventType: 'release',
      action,
      buildTask: {
        taskId,
        serviceName: repository.name,
        branch: release.tag_name,
        commitHash: release.target_commitish,
      },
      message: `Build task created for release ${release.tag_name}`,
    };
  }
}

// Export singleton factory
let githubServiceInstance: GitHubService | null = null;

export function getGitHubService(credentialService?: CredentialService): GitHubService {
  if (!githubServiceInstance) {
    githubServiceInstance = new GitHubService(credentialService);
  }
  return githubServiceInstance;
}
