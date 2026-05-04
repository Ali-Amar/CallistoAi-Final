/**
 * GitHub Types
 * TypeScript definitions for GitHub integration
 */

export interface GitHubRepository {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
    id: number;
    avatar_url: string;
    type: string;
  };
  private: boolean;
  html_url: string;
  description: string | null;
  fork: boolean;
  url: string;
  clone_url: string;
  ssh_url: string;
  default_branch: string;
  language: string | null;
  visibility: string;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  size: number;
  stargazers_count: number;
  watchers_count: number;
  forks_count: number;
  open_issues_count: number;
  topics: string[];
  archived: boolean;
  disabled: boolean;
}

export interface GitHubBranch {
  name: string;
  commit: {
    sha: string;
    url: string;
  };
  protected: boolean;
}

export interface GitHubCommit {
  sha: string;
  commit: {
    author: {
      name: string;
      email: string;
      date: string;
    };
    committer: {
      name: string;
      email: string;
      date: string;
    };
    message: string;
  };
  author: {
    login: string;
    avatar_url: string;
  } | null;
  committer: {
    login: string;
    avatar_url: string;
  } | null;
  html_url: string;
}

export interface GitHubContent {
  name: string;
  path: string;
  sha: string;
  size: number;
  url: string;
  html_url: string;
  git_url: string;
  download_url: string | null;
  type: 'file' | 'dir' | 'symlink' | 'submodule';
  content?: string;
  encoding?: string;
}

export interface GitHubWebhookEvent {
  id: string;
  type: string;
  repository: {
    id: number;
    name: string;
    full_name: string;
    owner: string;
    url: string;
  };
  sender: {
    login: string;
    id: number;
  };
  ref?: string;
  branch?: string;
  before?: string;
  after?: string;
  commits?: GitHubCommit[];
  pull_request?: {
    number: number;
    title: string;
    state: string;
    head: {
      ref: string;
      sha: string;
    };
    base: {
      ref: string;
    };
  };
  action?: string;
  installation?: {
    id: number;
  };
}

export interface CloneRepositoryRequest {
  owner: string;
  repo: string;
  branch?: string;
  depth?: number;
  credentialPlaceholder?: string;
}

export interface CloneResult {
  success: boolean;
  path: string;
  repository: {
    name: string;
    full_name: string;
    url: string;
    branch: string;
  };
  clonedAt: string;
  projectType?: ProjectType;
  buildConfig?: BuildConfig;
}

export interface ProjectType {
  type: 'nodejs' | 'python' | 'java' | 'go' | 'ruby' | 'dotnet' | 'docker' | 'unknown';
  language: string;
  framework?: string;
  packageManager?: string;
  hasDockerfile: boolean;
  hasCI: boolean;
  ciType?: string;
}

export interface BuildConfig {
  buildCommand: string;
  testCommand: string;
  installCommand?: string;
  dockerBuildCommand?: string;
  timeout: number;
  environment?: Record<string, string>;
}

export interface RepositoryAnalysis {
  repository: {
    name: string;
    full_name: string;
    language: string | null;
    default_branch: string;
  };
  projectType: ProjectType;
  buildConfig: BuildConfig;
  files: {
    hasPackageJson: boolean;
    hasRequirements: boolean;
    hasPomXml: boolean;
    hasGoMod: boolean;
    hasGemfile: boolean;
    hasDockerfile: boolean;
    hasDockerCompose: boolean;
    hasMakefile: boolean;
  };
  suggestions: string[];
}

export interface WebhookProcessResult {
  success: boolean;
  eventType: string;
  action?: string;
  buildTask?: {
    taskId: string;
    serviceName: string;
    branch: string;
    commitHash: string;
  };
  message: string;
}

// Supported webhook event types
export type WebhookEventType = 
  | 'push'
  | 'pull_request'
  | 'release'
  | 'workflow_run'
  | 'create'
  | 'delete'
  | 'issues'
  | 'issue_comment';

// GitHub API rate limit info
export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
  used: number;
}
