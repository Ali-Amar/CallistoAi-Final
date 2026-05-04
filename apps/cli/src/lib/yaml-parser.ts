/**
 * YAML Parser for Callisto Pipeline Configuration
 * Parses callisto.yaml files for pipeline automation
 */

import * as fs from 'fs';
import * as path from 'path';
import YAML from 'yaml';
import chalk from 'chalk';

// ========================
// Types
// ========================

export interface CallistoConfig {
  version: string;
  name: string;
  description?: string;
  repository?: RepositoryConfig;
  environments?: Record<string, EnvironmentConfig>;
  pipeline?: PipelineConfig;
  deploy?: DeployConfig;
  notifications?: NotificationConfig;
}

export interface RepositoryConfig {
  url: string;
  branch?: string;
  defaultBranch?: string;
}

export interface EnvironmentConfig {
  name: string;
  platform: 'cloudrun' | 'gke' | 'appengine' | 'compute';
  region?: string;
  project?: string;
  autoScale?: AutoScaleConfig;
  resources?: ResourceConfig;
  secrets?: string[];
  env?: Record<string, string>;
}

export interface AutoScaleConfig {
  minInstances?: number;
  maxInstances?: number;
  targetCpuUtilization?: number;
  targetMemoryUtilization?: number;
}

export interface ResourceConfig {
  cpu?: string;
  memory?: string;
  disk?: string;
}

export interface PipelineConfig {
  stages: PipelineStage[];
  parallel?: boolean;
  timeout?: number;
  retryPolicy?: RetryPolicy;
}

export interface PipelineStage {
  name: string;
  type: 'build' | 'test' | 'deploy' | 'custom';
  enabled?: boolean;
  dependsOn?: string[];
  config?: Record<string, unknown>;
  onFailure?: 'continue' | 'abort' | 'rollback';
}

export interface RetryPolicy {
  maxRetries?: number;
  retryDelay?: number;
  exponentialBackoff?: boolean;
}

export interface DeployConfig {
  strategy: 'monolith' | 'microservices';
  services?: ServiceConfig[];
  healthCheck?: HealthCheckConfig;
  rollback?: RollbackConfig;
}

export interface ServiceConfig {
  name: string;
  path?: string;
  dockerfile?: string;
  port?: number;
  replicas?: number;
  dependencies?: string[];
}

export interface HealthCheckConfig {
  path?: string;
  interval?: number;
  timeout?: number;
  retries?: number;
}

export interface RollbackConfig {
  automatic?: boolean;
  keepVersions?: number;
  onFailure?: boolean;
}

export interface NotificationConfig {
  slack?: SlackNotification;
  email?: EmailNotification;
  webhook?: WebhookNotification;
}

export interface SlackNotification {
  webhook: string;
  channel?: string;
  onSuccess?: boolean;
  onFailure?: boolean;
}

export interface EmailNotification {
  recipients: string[];
  onSuccess?: boolean;
  onFailure?: boolean;
}

export interface WebhookNotification {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
}

// ========================
// Parser Functions
// ========================

const CONFIG_FILE_NAMES = ['callisto.yaml', 'callisto.yml', '.callisto.yaml', '.callisto.yml'];

/**
 * Find callisto.yaml in the current directory or parent directories
 */
export function findConfigFile(startPath: string = process.cwd()): string | null {
  let currentPath = path.resolve(startPath);

  // Search up to 10 levels
  for (let i = 0; i < 10; i++) {
    for (const configName of CONFIG_FILE_NAMES) {
      const configPath = path.join(currentPath, configName);
      if (fs.existsSync(configPath)) {
        return configPath;
      }
    }

    const parentPath = path.dirname(currentPath);
    if (parentPath === currentPath) {
      break; // Reached root
    }
    currentPath = parentPath;
  }

  return null;
}

/**
 * Parse a callisto.yaml file
 */
export function parseConfigFile(filePath: string): CallistoConfig | null {
  try {
    if (!fs.existsSync(filePath)) {
      console.error(chalk.red(`Config file not found: ${filePath}`));
      return null;
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const config = YAML.parse(content) as CallistoConfig;

    // Validate required fields
    if (!config.version) {
      console.error(chalk.red('Config error: "version" is required'));
      return null;
    }

    if (!config.name) {
      console.error(chalk.red('Config error: "name" is required'));
      return null;
    }

    return config;
  } catch (error) {
    if (error instanceof YAML.YAMLParseError) {
      console.error(chalk.red(`YAML parsing error: ${error.message}`));
    } else {
      console.error(chalk.red(`Error reading config: ${(error as Error).message}`));
    }
    return null;
  }
}

/**
 * Load and parse config from current directory
 */
export function loadConfig(startPath?: string): CallistoConfig | null {
  const configPath = findConfigFile(startPath);
  
  if (!configPath) {
    return null;
  }

  return parseConfigFile(configPath);
}

/**
 * Validate a callisto config
 */
export function validateConfig(config: CallistoConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Required fields
  if (!config.version) {
    errors.push('Missing required field: version');
  }

  if (!config.name) {
    errors.push('Missing required field: name');
  }

  // Validate version
  if (config.version && !['1.0', '1.1', '2.0'].includes(config.version)) {
    errors.push(`Invalid version: ${config.version}. Supported versions: 1.0, 1.1, 2.0`);
  }

  // Validate deploy strategy
  if (config.deploy?.strategy) {
    if (!['monolith', 'microservices'].includes(config.deploy.strategy)) {
      errors.push(`Invalid deploy strategy: ${config.deploy.strategy}`);
    }
  }

  // Validate pipeline stages
  if (config.pipeline?.stages) {
    for (const stage of config.pipeline.stages) {
      if (!stage.name) {
        errors.push('Pipeline stage missing name');
      }
      if (!stage.type) {
        errors.push(`Pipeline stage "${stage.name}" missing type`);
      }
      if (!['build', 'test', 'deploy', 'custom'].includes(stage.type)) {
        errors.push(`Invalid stage type: ${stage.type} for stage "${stage.name}"`);
      }
    }
  }

  // Validate environments
  if (config.environments) {
    for (const [envName, envConfig] of Object.entries(config.environments)) {
      if (!envConfig.platform) {
        errors.push(`Environment "${envName}" missing platform`);
      }
      if (
        envConfig.platform &&
        !['cloudrun', 'gke', 'appengine', 'compute'].includes(envConfig.platform)
      ) {
        errors.push(`Invalid platform: ${envConfig.platform} for environment "${envName}"`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Get a default config template
 */
export function getDefaultConfig(): CallistoConfig {
  return {
    version: '1.0',
    name: 'my-project',
    description: 'My CallistoAI project',
    repository: {
      url: 'https://github.com/user/repo',
      defaultBranch: 'main',
    },
    environments: {
      development: {
        name: 'development',
        platform: 'cloudrun',
        region: 'us-central1',
        resources: {
          cpu: '1',
          memory: '512Mi',
        },
      },
      staging: {
        name: 'staging',
        platform: 'cloudrun',
        region: 'us-central1',
        resources: {
          cpu: '2',
          memory: '1Gi',
        },
      },
      production: {
        name: 'production',
        platform: 'gke',
        region: 'us-central1',
        autoScale: {
          minInstances: 2,
          maxInstances: 10,
          targetCpuUtilization: 70,
        },
        resources: {
          cpu: '4',
          memory: '4Gi',
        },
      },
    },
    pipeline: {
      stages: [
        {
          name: 'build',
          type: 'build',
          config: {
            dockerfile: './Dockerfile',
          },
        },
        {
          name: 'unit-tests',
          type: 'test',
          dependsOn: ['build'],
          config: {
            testTypes: ['unit'],
            coverage: true,
          },
        },
        {
          name: 'integration-tests',
          type: 'test',
          dependsOn: ['unit-tests'],
          config: {
            testTypes: ['integration'],
          },
        },
        {
          name: 'deploy',
          type: 'deploy',
          dependsOn: ['integration-tests'],
          onFailure: 'rollback',
        },
      ],
      timeout: 3600,
      retryPolicy: {
        maxRetries: 3,
        retryDelay: 30,
        exponentialBackoff: true,
      },
    },
    deploy: {
      strategy: 'microservices',
      services: [
        {
          name: 'api',
          path: './api',
          port: 3000,
          replicas: 2,
        },
        {
          name: 'ui',
          path: './ui',
          port: 8080,
          replicas: 2,
        },
        {
          name: 'workers',
          path: './workers',
          replicas: 3,
        },
      ],
      healthCheck: {
        path: '/health',
        interval: 30,
        timeout: 10,
        retries: 3,
      },
      rollback: {
        automatic: true,
        keepVersions: 5,
        onFailure: true,
      },
    },
    notifications: {
      slack: {
        webhook: '${SLACK_WEBHOOK_URL}',
        channel: '#deployments',
        onSuccess: true,
        onFailure: true,
      },
    },
  };
}

/**
 * Write a config to file
 */
export function writeConfigFile(config: CallistoConfig, filePath: string): boolean {
  try {
    const yamlContent = YAML.stringify(config, {
      indent: 2,
      lineWidth: 120,
    });

    fs.writeFileSync(filePath, yamlContent, 'utf-8');
    return true;
  } catch (error) {
    console.error(chalk.red(`Error writing config: ${(error as Error).message}`));
    return false;
  }
}

/**
 * Merge environment variables into config
 */
export function resolveEnvVariables(config: CallistoConfig): CallistoConfig {
  const configStr = JSON.stringify(config);
  const resolved = configStr.replace(/\$\{([^}]+)\}/g, (_, envVar) => {
    return process.env[envVar] || '';
  });
  return JSON.parse(resolved);
}

/**
 * Get stages in execution order (respecting dependencies)
 */
export function getStagesInOrder(config: CallistoConfig): PipelineStage[] {
  if (!config.pipeline?.stages) {
    return [];
  }

  const stages = config.pipeline.stages.filter((s) => s.enabled !== false);
  const ordered: PipelineStage[] = [];
  const visited = new Set<string>();

  function visit(stage: PipelineStage): void {
    if (visited.has(stage.name)) {
      return;
    }

    // Visit dependencies first
    if (stage.dependsOn) {
      for (const depName of stage.dependsOn) {
        const dep = stages.find((s) => s.name === depName);
        if (dep) {
          visit(dep);
        }
      }
    }

    visited.add(stage.name);
    ordered.push(stage);
  }

  for (const stage of stages) {
    visit(stage);
  }

  return ordered;
}

/**
 * Pretty print config for display
 */
export function formatConfig(config: CallistoConfig): string {
  const lines: string[] = [];

  lines.push(chalk.bold.cyan(`\n📋 ${config.name}`));
  if (config.description) {
    lines.push(chalk.gray(`   ${config.description}`));
  }
  lines.push(chalk.gray(`   Version: ${config.version}`));

  if (config.repository) {
    lines.push(chalk.bold('\n📦 Repository:'));
    lines.push(`   URL: ${config.repository.url}`);
    if (config.repository.defaultBranch) {
      lines.push(`   Branch: ${config.repository.defaultBranch}`);
    }
  }

  if (config.environments) {
    lines.push(chalk.bold('\n🌍 Environments:'));
    for (const [name, env] of Object.entries(config.environments)) {
      lines.push(`   ${chalk.yellow(name)}: ${env.platform} (${env.region || 'default'})`);
    }
  }

  if (config.pipeline?.stages) {
    lines.push(chalk.bold('\n🔄 Pipeline Stages:'));
    for (const stage of config.pipeline.stages) {
      const status = stage.enabled === false ? chalk.gray('(disabled)') : '';
      lines.push(`   ${chalk.green('→')} ${stage.name} [${stage.type}] ${status}`);
    }
  }

  if (config.deploy) {
    lines.push(chalk.bold('\n🚀 Deployment:'));
    lines.push(`   Strategy: ${config.deploy.strategy}`);
    if (config.deploy.services) {
      lines.push(`   Services: ${config.deploy.services.map((s) => s.name).join(', ')}`);
    }
  }

  return lines.join('\n');
}
