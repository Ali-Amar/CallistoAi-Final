/**
 * Init Command
 * Initialize a new CallistoAI project with callisto.yaml
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import * as fs from 'fs';
import * as path from 'path';
import { getDefaultConfig, writeConfigFile, CallistoConfig, validateConfig } from '../lib/yaml-parser.js';

export const initCommand = new Command('init')
  .description('Initialize a new CallistoAI project')
  .option('-y, --yes', 'Use default values without prompting')
  .option('-t, --template <template>', 'Use a template (basic, microservices, monolith)')
  .option('-f, --force', 'Overwrite existing callisto.yaml')
  .action(async (options) => {
    if (options.yes) {
      await quickInit(options.template, options.force);
    } else {
      await interactiveInit(options.force);
    }
  });

/**
 * Quick initialization with defaults
 */
async function quickInit(template?: string, force?: boolean): Promise<void> {
  const configPath = path.join(process.cwd(), 'callisto.yaml');

  if (fs.existsSync(configPath) && !force) {
    console.error(chalk.red('\n❌ callisto.yaml already exists. Use --force to overwrite.\n'));
    return;
  }

  const spinner = ora('Creating callisto.yaml...').start();

  try {
    let config = getDefaultConfig();

    // Apply template if specified
    if (template) {
      config = applyTemplate(config, template);
    }

    // Try to detect project info
    const packageJsonPath = path.join(process.cwd(), 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
        config.name = packageJson.name || config.name;
        config.description = packageJson.description || config.description;
        if (packageJson.repository?.url) {
          config.repository = {
            url: packageJson.repository.url,
            defaultBranch: 'main',
          };
        }
      } catch {
        // Ignore package.json parsing errors
      }
    }

    if (writeConfigFile(config, configPath)) {
      spinner.succeed(chalk.green('callisto.yaml created!'));
      console.log(chalk.gray(`\n   Location: ${configPath}`));
      console.log(chalk.gray(`   Template: ${template || 'default'}\n`));
      showNextSteps();
    } else {
      spinner.fail(chalk.red('Failed to create callisto.yaml'));
    }
  } catch (error) {
    spinner.fail(chalk.red('Failed to create callisto.yaml'));
    console.error(chalk.red(`   ${(error as Error).message}\n`));
  }
}

/**
 * Interactive initialization
 */
async function interactiveInit(force?: boolean): Promise<void> {
  const configPath = path.join(process.cwd(), 'callisto.yaml');

  if (fs.existsSync(configPath) && !force) {
    const { overwrite } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'overwrite',
        message: 'callisto.yaml already exists. Overwrite?',
        default: false,
      },
    ]);

    if (!overwrite) {
      console.log(chalk.gray('\nCancelled\n'));
      return;
    }
  }

  console.log(chalk.cyan('\n🚀 Initialize CallistoAI Project\n'));

  // Try to detect defaults
  let defaultName = path.basename(process.cwd());
  let defaultDescription = '';
  let defaultRepoUrl = '';

  const packageJsonPath = path.join(process.cwd(), 'package.json');
  if (fs.existsSync(packageJsonPath)) {
    try {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
      defaultName = packageJson.name || defaultName;
      defaultDescription = packageJson.description || '';
      defaultRepoUrl = packageJson.repository?.url || '';
    } catch {
      // Ignore
    }
  }

  // Basic info
  const basicAnswers = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: 'Project name:',
      default: defaultName,
      validate: (input: string) => (input ? true : 'Project name is required'),
    },
    {
      type: 'input',
      name: 'description',
      message: 'Description:',
      default: defaultDescription,
    },
    {
      type: 'input',
      name: 'repoUrl',
      message: 'Repository URL:',
      default: defaultRepoUrl,
    },
    {
      type: 'input',
      name: 'defaultBranch',
      message: 'Default branch:',
      default: 'main',
    },
  ]);

  // Deployment strategy
  const deployAnswers = await inquirer.prompt([
    {
      type: 'list',
      name: 'strategy',
      message: 'Deployment strategy:',
      choices: [
        { name: 'Monolith (single container)', value: 'monolith' },
        { name: 'Microservices (multiple containers)', value: 'microservices' },
      ],
    },
    {
      type: 'list',
      name: 'platform',
      message: 'Primary cloud platform:',
      choices: [
        { name: 'Cloud Run (serverless containers)', value: 'cloudrun' },
        { name: 'GKE (Kubernetes)', value: 'gke' },
        { name: 'App Engine (PaaS)', value: 'appengine' },
      ],
    },
  ]);

  // Services (for microservices)
  let services: Array<{ name: string; path: string; port: number }> = [];
  if (deployAnswers.strategy === 'microservices') {
    const { configureServices } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'configureServices',
        message: 'Configure services now?',
        default: true,
      },
    ]);

    if (configureServices) {
      services = await configureServicesPrompt();
    }
  }

  // Environments
  const { configureEnvs } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'configureEnvs',
      message: 'Configure environments?',
      default: true,
    },
  ]);

  let environments: Record<string, { platform: string; region: string }> = {};
  if (configureEnvs) {
    environments = await configureEnvironmentsPrompt(deployAnswers.platform);
  } else {
    // Default environments
    environments = {
      development: { platform: deployAnswers.platform, region: 'us-central1' },
      staging: { platform: deployAnswers.platform, region: 'us-central1' },
      production: { platform: deployAnswers.platform, region: 'us-central1' },
    };
  }

  // Pipeline stages
  const { includePipeline } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'includePipeline',
      message: 'Include CI/CD pipeline stages?',
      default: true,
    },
  ]);

  // Build config
  const spinner = ora('Creating callisto.yaml...').start();

  try {
    const config: CallistoConfig = {
      version: '1.0',
      name: basicAnswers.name,
      description: basicAnswers.description || undefined,
      repository: basicAnswers.repoUrl
        ? {
            url: basicAnswers.repoUrl,
            defaultBranch: basicAnswers.defaultBranch,
          }
        : undefined,
      environments: Object.fromEntries(
        Object.entries(environments).map(([name, env]) => [
          name,
          {
            name,
            platform: env.platform as 'cloudrun' | 'gke' | 'appengine' | 'compute',
            region: env.region,
          },
        ])
      ),
      deploy: {
        strategy: deployAnswers.strategy,
        services:
          services.length > 0
            ? services.map((s) => ({
                name: s.name,
                path: s.path,
                port: s.port,
              }))
            : undefined,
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
      pipeline: includePipeline
        ? {
            stages: [
              { name: 'build', type: 'build' },
              { name: 'test', type: 'test', dependsOn: ['build'] },
              { name: 'deploy', type: 'deploy', dependsOn: ['test'], onFailure: 'rollback' },
            ],
            timeout: 3600,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 30,
              exponentialBackoff: true,
            },
          }
        : undefined,
    };

    // Validate config
    const validation = validateConfig(config);
    if (!validation.valid) {
      spinner.fail(chalk.red('Invalid configuration'));
      for (const error of validation.errors) {
        console.error(chalk.red(`   - ${error}`));
      }
      console.log('');
      return;
    }

    if (writeConfigFile(config, configPath)) {
      spinner.succeed(chalk.green('callisto.yaml created!'));
      console.log(chalk.gray(`\n   Location: ${configPath}\n`));
      showNextSteps();
    } else {
      spinner.fail(chalk.red('Failed to create callisto.yaml'));
    }
  } catch (error) {
    spinner.fail(chalk.red('Failed to create callisto.yaml'));
    console.error(chalk.red(`   ${(error as Error).message}\n`));
  }
}

/**
 * Configure services interactively
 */
async function configureServicesPrompt(): Promise<Array<{ name: string; path: string; port: number }>> {
  const services: Array<{ name: string; path: string; port: number }> = [];
  let addMore = true;

  console.log(chalk.gray('\nConfigure your microservices:\n'));

  while (addMore) {
    const service = await inquirer.prompt([
      {
        type: 'input',
        name: 'name',
        message: 'Service name:',
        validate: (input: string) => (input ? true : 'Service name is required'),
      },
      {
        type: 'input',
        name: 'path',
        message: 'Service path (relative):',
        default: (answers: { name: string }) => `./${answers.name}`,
      },
      {
        type: 'number',
        name: 'port',
        message: 'Service port:',
        default: 3000 + services.length,
      },
      {
        type: 'confirm',
        name: 'addMore',
        message: 'Add another service?',
        default: false,
      },
    ]);

    services.push({
      name: service.name,
      path: service.path,
      port: service.port,
    });

    addMore = service.addMore;
  }

  return services;
}

/**
 * Configure environments interactively
 */
async function configureEnvironmentsPrompt(
  defaultPlatform: string
): Promise<Record<string, { platform: string; region: string }>> {
  const environments: Record<string, { platform: string; region: string }> = {};
  const envNames = ['development', 'staging', 'production'];

  console.log(chalk.gray('\nConfigure environments:\n'));

  for (const envName of envNames) {
    const { configure } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'configure',
        message: `Configure ${envName}?`,
        default: true,
      },
    ]);

    if (configure) {
      const env = await inquirer.prompt([
        {
          type: 'list',
          name: 'platform',
          message: `${envName} platform:`,
          choices: ['cloudrun', 'gke', 'appengine'],
          default: defaultPlatform,
        },
        {
          type: 'list',
          name: 'region',
          message: `${envName} region:`,
          choices: [
            'us-central1',
            'us-east1',
            'us-west1',
            'europe-west1',
            'asia-east1',
            'asia-northeast1',
          ],
          default: 'us-central1',
        },
      ]);

      environments[envName] = {
        platform: env.platform,
        region: env.region,
      };
    }
  }

  return environments;
}

/**
 * Apply a template to config
 */
function applyTemplate(config: CallistoConfig, template: string): CallistoConfig {
  switch (template.toLowerCase()) {
    case 'basic':
      return {
        ...config,
        deploy: {
          strategy: 'monolith',
          healthCheck: {
            path: '/health',
            interval: 30,
            timeout: 10,
            retries: 3,
          },
        },
        pipeline: {
          stages: [
            { name: 'build', type: 'build' },
            { name: 'test', type: 'test', dependsOn: ['build'] },
            { name: 'deploy', type: 'deploy', dependsOn: ['test'] },
          ],
        },
      };

    case 'microservices':
      return {
        ...config,
        deploy: {
          strategy: 'microservices',
          services: [
            { name: 'api', path: './api', port: 3000 },
            { name: 'web', path: './web', port: 8080 },
            { name: 'worker', path: './worker' },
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
        environments: {
          development: {
            name: 'development',
            platform: 'cloudrun',
            region: 'us-central1',
          },
          staging: {
            name: 'staging',
            platform: 'cloudrun',
            region: 'us-central1',
          },
          production: {
            name: 'production',
            platform: 'gke',
            region: 'us-central1',
            autoScale: {
              minInstances: 2,
              maxInstances: 10,
            },
          },
        },
      };

    case 'monolith':
      return {
        ...config,
        deploy: {
          strategy: 'monolith',
          healthCheck: {
            path: '/health',
            interval: 30,
            timeout: 10,
            retries: 3,
          },
          rollback: {
            automatic: true,
            keepVersions: 3,
            onFailure: true,
          },
        },
      };

    default:
      console.warn(chalk.yellow(`Unknown template: ${template}. Using default.`));
      return config;
  }
}

/**
 * Show next steps after initialization
 */
function showNextSteps(): void {
  console.log(chalk.cyan('📋 Next Steps:\n'));
  console.log(chalk.gray('   1. Review and edit callisto.yaml'));
  console.log(chalk.gray('   2. Set up your API key:'));
  console.log(chalk.white('      callisto config set api-key <your-key>'));
  console.log(chalk.gray('   3. Start chatting:'));
  console.log(chalk.white('      callisto chat'));
  console.log(chalk.gray('   4. Run your first build:'));
  console.log(chalk.white('      callisto build -i'));
  console.log('');
}
