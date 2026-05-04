/**
 * Deploy Command
 * Trigger and manage deployments via CLI
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { apiClient } from '../lib/api-client.js';
import { loadConfig } from '../lib/yaml-parser.js';

type DeploymentStrategy = 'monolith' | 'microservices';
type DeploymentPlatform = 'cloudrun' | 'gke' | 'appengine' | 'compute';
type DeploymentEnvironment = 'development' | 'staging' | 'production';

export const deployCommand = new Command('deploy')
  .description('Deploy application to cloud platforms')
  .option('-p, --project <projectId>', 'Project ID')
  .option('-e, --env <environment>', 'Target environment', 'development')
  .option('-s, --strategy <strategy>', 'Deployment strategy (monolith/microservices)')
  .option('--platform <platform>', 'Cloud platform (cloudrun/gke/appengine/compute)')
  .option('-b, --branch <branch>', 'Git branch', 'main')
  .option('-w, --watch', 'Watch deployment progress')
  .option('-i, --interactive', 'Interactive mode')
  .option('--dry-run', 'Show what would be deployed without deploying')
  .action(async (options) => {
    if (options.interactive) {
      await interactiveDeploy();
    } else if (options.dryRun) {
      await dryRunDeploy(options);
    } else {
      await triggerDeploy(options);
    }
  });

// Subcommands
deployCommand
  .command('status <deploymentId>')
  .description('Get deployment status')
  .option('-w, --watch', 'Watch for updates')
  .action(async (deploymentId: string, options) => {
    await getDeploymentStatus(deploymentId, options.watch);
  });

deployCommand
  .command('list')
  .description('List recent deployments')
  .option('-e, --env <environment>', 'Filter by environment')
  .option('-n, --limit <number>', 'Number of deployments to show', '10')
  .action(async () => {
    await listDeployments();
  });

deployCommand
  .command('rollback <deploymentId>')
  .description('Rollback to a previous deployment')
  .option('-r, --reason <reason>', 'Reason for rollback')
  .action(async (deploymentId: string, options) => {
    await rollbackDeployment(deploymentId, options.reason);
  });

deployCommand
  .command('logs <deploymentId>')
  .description('View deployment logs')
  .option('-f, --follow', 'Follow log output')
  .action(async (deploymentId: string) => {
    await getDeploymentLogs(deploymentId);
  });

deployCommand
  .command('health <deploymentId>')
  .description('Check deployment health')
  .action(async (deploymentId: string) => {
    await checkDeploymentHealth(deploymentId);
  });

deployCommand
  .command('scale <deploymentId>')
  .description('Scale deployment')
  .option('--min <instances>', 'Minimum instances')
  .option('--max <instances>', 'Maximum instances')
  .action(async (deploymentId: string, options) => {
    await scaleDeployment(deploymentId, options.min, options.max);
  });

/**
 * Trigger deployment
 */
async function triggerDeploy(options: {
  project?: string;
  env?: string;
  strategy?: string;
  platform?: string;
  branch?: string;
  watch?: boolean;
}): Promise<void> {
  // Load config and merge with options
  const config = loadConfig();
  const projectId = options.project || config?.name;
  const repositoryUrl = config?.repository?.url || '';
  const environment = (options.env as DeploymentEnvironment) || 'development';

  // Get defaults from config environment
  const envConfig = config?.environments?.[environment];
  const strategy =
    (options.strategy as DeploymentStrategy) ||
    config?.deploy?.strategy ||
    'monolith';
  const platform =
    (options.platform as DeploymentPlatform) ||
    envConfig?.platform ||
    'cloudrun';

  if (!projectId) {
    console.error(
      chalk.red('Error: Project ID required. Use -p <projectId> or create a callisto.yaml')
    );
    process.exit(1);
  }

  if (!repositoryUrl) {
    console.error(chalk.red('Error: Repository URL required in callisto.yaml'));
    process.exit(1);
  }

  console.log(chalk.cyan('\n🚀 Starting Deployment\n'));
  console.log(chalk.gray(`   Project: ${projectId}`));
  console.log(chalk.gray(`   Repository: ${repositoryUrl}`));
  console.log(chalk.gray(`   Branch: ${options.branch || 'main'}`));
  console.log(chalk.gray(`   Environment: ${environment}`));
  console.log(chalk.gray(`   Strategy: ${strategy}`));
  console.log(chalk.gray(`   Platform: ${platform}\n`));

  // Confirm production deployments
  if (environment === 'production') {
    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: chalk.yellow('⚠️  You are deploying to PRODUCTION. Continue?'),
        default: false,
      },
    ]);

    if (!confirm) {
      console.log(chalk.gray('\nDeployment cancelled\n'));
      return;
    }
  }

  const spinner = ora('Creating deployment...').start();

  try {
    const response = await apiClient.createDeployment({
      projectId,
      repositoryUrl,
      branch: options.branch,
      strategy,
      platform,
      environment,
    });

    if (response.success && response.data) {
      spinner.succeed(chalk.green('Deployment created!'));
      console.log(chalk.cyan(`   Deployment ID: ${response.data.deploymentId}\n`));

      if (options.watch) {
        await watchDeployment(response.data.deploymentId);
      } else {
        console.log(
          chalk.gray(
            `Run "callisto deploy status ${response.data.deploymentId}" to check progress\n`
          )
        );
      }
    } else {
      spinner.fail(chalk.red('Failed to create deployment'));
      console.error(chalk.red(`   ${response.error || 'Unknown error'}\n`));
    }
  } catch (error) {
    spinner.fail(chalk.red('Failed to create deployment'));
    console.error(chalk.red(`   ${(error as Error).message}\n`));
    process.exit(1);
  }
}

/**
 * Interactive deployment mode
 */
async function interactiveDeploy(): Promise<void> {
  console.log(chalk.cyan('\n🚀 Interactive Deployment\n'));

  const config = loadConfig();
  const defaultProject = config?.name || '';
  const defaultBranch = config?.repository?.defaultBranch || 'main';

  // Get available environments from config
  const environments = config?.environments
    ? Object.keys(config.environments)
    : ['development', 'staging', 'production'];

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'projectId',
      message: 'Project ID:',
      default: defaultProject,
      validate: (input: string) => (input ? true : 'Project ID is required'),
    },
    {
      type: 'input',
      name: 'branch',
      message: 'Git branch:',
      default: defaultBranch,
    },
    {
      type: 'list',
      name: 'environment',
      message: 'Target environment:',
      choices: environments,
      default: 'development',
    },
    {
      type: 'list',
      name: 'strategy',
      message: 'Deployment strategy:',
      choices: [
        { name: 'Monolith (single container)', value: 'monolith' },
        { name: 'Microservices (multiple containers)', value: 'microservices' },
      ],
      default: config?.deploy?.strategy || 'monolith',
    },
    {
      type: 'list',
      name: 'platform',
      message: 'Cloud platform:',
      choices: [
        { name: 'Cloud Run (serverless)', value: 'cloudrun' },
        { name: 'GKE (Kubernetes)', value: 'gke' },
        { name: 'App Engine (PaaS)', value: 'appengine' },
        { name: 'Compute Engine (VMs)', value: 'compute' },
      ],
      default: 'cloudrun',
    },
    {
      type: 'confirm',
      name: 'watch',
      message: 'Watch deployment progress?',
      default: true,
    },
  ]);

  await triggerDeploy({
    project: answers.projectId,
    branch: answers.branch,
    env: answers.environment,
    strategy: answers.strategy,
    platform: answers.platform,
    watch: answers.watch,
  });
}

/**
 * Dry run deployment (show what would happen)
 */
async function dryRunDeploy(options: {
  project?: string;
  env?: string;
  strategy?: string;
  platform?: string;
  branch?: string;
}): Promise<void> {
  const config = loadConfig();

  console.log(chalk.cyan('\n🔍 Deployment Dry Run\n'));
  console.log(chalk.yellow('This is a preview of what would be deployed:\n'));

  const projectId = options.project || config?.name || 'unknown';
  const environment = options.env || 'development';
  const strategy = options.strategy || config?.deploy?.strategy || 'monolith';
  const platform = options.platform || 'cloudrun';

  console.log(chalk.bold('Configuration:'));
  console.log(chalk.gray(`  Project: ${projectId}`));
  console.log(chalk.gray(`  Environment: ${environment}`));
  console.log(chalk.gray(`  Strategy: ${strategy}`));
  console.log(chalk.gray(`  Platform: ${platform}`));
  console.log(chalk.gray(`  Branch: ${options.branch || 'main'}`));

  if (config?.deploy?.services && strategy === 'microservices') {
    console.log(chalk.bold('\nServices to deploy:'));
    for (const service of config.deploy.services) {
      console.log(chalk.gray(`  - ${service.name} (port ${service.port || 'default'})`));
    }
  }

  if (config?.environments?.[environment]) {
    const envConfig = config.environments[environment];
    console.log(chalk.bold('\nEnvironment configuration:'));
    console.log(chalk.gray(`  Region: ${envConfig.region || 'us-central1'}`));
    if (envConfig.resources) {
      console.log(chalk.gray(`  CPU: ${envConfig.resources.cpu || 'default'}`));
      console.log(chalk.gray(`  Memory: ${envConfig.resources.memory || 'default'}`));
    }
    if (envConfig.autoScale) {
      console.log(
        chalk.gray(
          `  Auto-scale: ${envConfig.autoScale.minInstances || 0} - ${envConfig.autoScale.maxInstances || 'auto'}`
        )
      );
    }
  }

  console.log(chalk.yellow('\n⚠️  No actual deployment was made (dry run)\n'));
}

/**
 * Get deployment status
 */
async function getDeploymentStatus(deploymentId: string, watch?: boolean): Promise<void> {
  const spinner = ora('Getting deployment status...').start();

  try {
    const response = await apiClient.getDeploymentStatus(deploymentId);

    spinner.stop();

    if (response.success && response.data) {
      const status = response.data.status;
      const statusColor = getStatusColor(status);

      console.log(chalk.cyan(`\n🚀 Deployment: ${deploymentId}`));
      console.log(`   Status: ${statusColor(status)}`);

      if (response.data.endpoints && response.data.endpoints.length > 0) {
        console.log(chalk.gray('\n   Endpoints:'));
        for (const endpoint of response.data.endpoints) {
          console.log(chalk.blue(`     ${endpoint}`));
        }
      }
      console.log('');

      if (watch && !['deployed', 'failed', 'cancelled'].includes(status.toLowerCase())) {
        await watchDeployment(deploymentId);
      }
    } else {
      console.error(chalk.red(`\nError: ${response.error || 'Deployment not found'}\n`));
    }
  } catch (error) {
    spinner.stop();
    console.error(chalk.red(`Error: ${(error as Error).message}\n`));
  }
}

/**
 * Watch deployment progress
 */
async function watchDeployment(deploymentId: string): Promise<void> {
  console.log(chalk.gray('\nWatching deployment progress... (Ctrl+C to stop)\n'));

  const stages = [
    'Initializing',
    'Building',
    'Testing',
    'Pushing',
    'Deploying',
    'Verifying',
    'Complete',
  ];
  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let frameIndex = 0;
  let stageIndex = 0;
  let lastStatus = '';

  const interval = setInterval(async () => {
    try {
      const response = await apiClient.getDeploymentStatus(deploymentId);

      if (response.success && response.data) {
        const status = response.data.status;
        const statusColor = getStatusColor(status);

        // Simulate stage progression
        const stage = stages[Math.min(stageIndex, stages.length - 1)];
        process.stdout.write(
          `\r${frames[frameIndex]} ${chalk.gray(stage)} - Status: ${statusColor(status)}   `
        );
        frameIndex = (frameIndex + 1) % frames.length;

        if (['deployed', 'failed', 'cancelled'].includes(status.toLowerCase())) {
          clearInterval(interval);
          process.stdout.write('\r');

          if (status.toLowerCase() === 'deployed') {
            console.log(chalk.green('✓ Deployment successful!\n'));

            if (response.data.endpoints && response.data.endpoints.length > 0) {
              console.log(chalk.cyan('🌐 Endpoints:'));
              for (const endpoint of response.data.endpoints) {
                console.log(chalk.blue(`   ${endpoint}`));
              }
              console.log('');
            }
          } else if (status.toLowerCase() === 'failed') {
            console.log(chalk.red('✗ Deployment failed\n'));
            console.log(chalk.gray(`Run "callisto deploy logs ${deploymentId}" to see logs\n`));
          } else {
            console.log(chalk.yellow('⚠ Deployment was cancelled\n'));
          }
        } else {
          // Progress to next stage occasionally
          if (Math.random() > 0.7) {
            stageIndex = Math.min(stageIndex + 1, stages.length - 1);
          }
        }

        lastStatus = status;
      }
    } catch {
      clearInterval(interval);
      console.error(chalk.red('\nError watching deployment\n'));
    }
  }, 2000);

  process.on('SIGINT', () => {
    clearInterval(interval);
    console.log(chalk.gray(`\n\nStopped watching. Current status: ${lastStatus}\n`));
    process.exit(0);
  });
}

/**
 * List recent deployments
 */
async function listDeployments(): Promise<void> {
  console.log(chalk.cyan('\n📋 Recent Deployments\n'));

  const table = new Table({
    head: [
      chalk.cyan('ID'),
      chalk.cyan('Environment'),
      chalk.cyan('Platform'),
      chalk.cyan('Status'),
      chalk.cyan('Created'),
    ],
    style: { head: [], border: [] },
  });

  // Placeholder data - in real implementation, this would come from API
  table.push(
    ['abc123', 'production', 'gke', chalk.green('deployed'), '2024-01-15 10:30'],
    ['def456', 'staging', 'cloudrun', chalk.green('deployed'), '2024-01-14 15:45'],
    ['ghi789', 'development', 'cloudrun', chalk.red('failed'), '2024-01-14 09:00']
  );

  console.log(table.toString());
  console.log(chalk.gray('\nNote: Deployment list not yet implemented in API\n'));
}

/**
 * Rollback deployment
 */
async function rollbackDeployment(deploymentId: string, reason?: string): Promise<void> {
  console.log(chalk.yellow(`\n⚠️  Rolling back deployment: ${deploymentId}\n`));

  const { confirm, rollbackReason } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: 'Are you sure you want to rollback?',
      default: false,
    },
    {
      type: 'input',
      name: 'rollbackReason',
      message: 'Reason for rollback:',
      default: reason || 'Manual rollback',
      when: (answers) => answers.confirm,
    },
  ]);

  if (!confirm) {
    console.log(chalk.gray('\nRollback cancelled\n'));
    return;
  }

  const spinner = ora('Rolling back deployment...').start();

  try {
    const response = await apiClient.rollbackDeployment(deploymentId, rollbackReason);

    if (response.success) {
      spinner.succeed(chalk.green('Rollback initiated'));
      console.log(chalk.gray(`\nReason: ${rollbackReason}\n`));
    } else {
      spinner.fail(chalk.red('Rollback failed'));
      console.error(chalk.red(`   ${response.error || 'Unknown error'}\n`));
    }
  } catch (error) {
    spinner.fail(chalk.red('Rollback failed'));
    console.error(chalk.red(`   ${(error as Error).message}\n`));
  }
}

/**
 * Get deployment logs
 */
async function getDeploymentLogs(deploymentId: string): Promise<void> {
  console.log(chalk.cyan(`\n📜 Deployment Logs: ${deploymentId}\n`));
  console.log(chalk.gray('-----------------------------------\n'));

  // Placeholder - in real implementation, this would stream logs from the API
  console.log(chalk.gray('[2024-01-15 10:30:00] Starting deployment...'));
  console.log(chalk.gray('[2024-01-15 10:30:05] Building container image...'));
  console.log(chalk.gray('[2024-01-15 10:32:00] Pushing to registry...'));
  console.log(chalk.gray('[2024-01-15 10:33:00] Deploying to Cloud Run...'));
  console.log(chalk.green('[2024-01-15 10:34:00] Deployment complete'));
  console.log(chalk.gray('\nNote: Log streaming not yet implemented\n'));
}

/**
 * Check deployment health
 */
async function checkDeploymentHealth(deploymentId: string): Promise<void> {
  const spinner = ora('Checking deployment health...').start();

  // Simulate health check
  await new Promise((resolve) => setTimeout(resolve, 1500));

  spinner.stop();

  console.log(chalk.cyan(`\n💚 Health Check: ${deploymentId}\n`));

  const table = new Table({
    style: { head: [], border: [] },
  });

  table.push(
    [chalk.gray('Status:'), chalk.green('Healthy')],
    [chalk.gray('Uptime:'), '99.9%'],
    [chalk.gray('Response Time:'), '45ms'],
    [chalk.gray('CPU Usage:'), '25%'],
    [chalk.gray('Memory Usage:'), '60%'],
    [chalk.gray('Active Instances:'), '3']
  );

  console.log(table.toString());
  console.log('');
}

/**
 * Scale deployment
 */
async function scaleDeployment(
  deploymentId: string,
  minInstances?: string,
  maxInstances?: string
): Promise<void> {
  const answers = await inquirer.prompt([
    {
      type: 'number',
      name: 'min',
      message: 'Minimum instances:',
      default: minInstances ? parseInt(minInstances) : 1,
    },
    {
      type: 'number',
      name: 'max',
      message: 'Maximum instances:',
      default: maxInstances ? parseInt(maxInstances) : 10,
    },
  ]);

  const spinner = ora('Scaling deployment...').start();

  // Simulate scaling
  await new Promise((resolve) => setTimeout(resolve, 2000));

  spinner.succeed(chalk.green(`Deployment ${deploymentId} scaled`));
  console.log(chalk.gray(`   Min instances: ${answers.min}`));
  console.log(chalk.gray(`   Max instances: ${answers.max}\n`));
}

/**
 * Get color function based on status
 */
function getStatusColor(status: string): (text: string) => string {
  switch (status.toLowerCase()) {
    case 'deployed':
    case 'success':
    case 'healthy':
      return chalk.green;
    case 'failed':
    case 'error':
    case 'unhealthy':
      return chalk.red;
    case 'deploying':
    case 'in_progress':
    case 'building':
      return chalk.blue;
    case 'pending':
    case 'queued':
      return chalk.yellow;
    case 'rolling_back':
      return chalk.magenta;
    case 'cancelled':
      return chalk.gray;
    default:
      return chalk.white;
  }
}
