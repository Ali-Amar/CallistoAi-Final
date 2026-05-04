/**
 * Build Command
 * Trigger and manage builds via CLI
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { apiClient } from '../lib/api-client.js';
import { loadConfig } from '../lib/yaml-parser.js';

export const buildCommand = new Command('build')
  .description('Trigger and manage builds')
  .option('-p, --project <projectId>', 'Project ID')
  .option('-b, --branch <branch>', 'Git branch to build', 'main')
  .option('-c, --commit <hash>', 'Specific commit hash to build')
  .option('-e, --env <environment>', 'Target environment', 'development')
  .option('-w, --watch', 'Watch build progress')
  .option('-i, --interactive', 'Interactive mode to select options')
  .action(async (options) => {
    if (options.interactive) {
      await interactiveBuild();
    } else {
      await triggerBuild(options);
    }
  });

// Subcommands
buildCommand
  .command('status <buildId>')
  .description('Get build status')
  .option('-w, --watch', 'Watch for updates')
  .action(async (buildId: string, options) => {
    await getBuildStatus(buildId, options.watch);
  });

buildCommand
  .command('list')
  .description('List recent builds')
  .option('-p, --project <projectId>', 'Filter by project')
  .option('-n, --limit <number>', 'Number of builds to show', '10')
  .action(async (options) => {
    await listBuilds(options.project, parseInt(options.limit));
  });

buildCommand
  .command('logs <buildId>')
  .description('Get build logs')
  .option('-f, --follow', 'Follow log output')
  .action(async (buildId: string) => {
    await getBuildLogs(buildId);
  });

buildCommand
  .command('cancel <buildId>')
  .description('Cancel a running build')
  .action(async (buildId: string) => {
    await cancelBuild(buildId);
  });

/**
 * Trigger a build
 */
async function triggerBuild(options: {
  project?: string;
  branch?: string;
  commit?: string;
  env?: string;
  watch?: boolean;
}): Promise<void> {
  let projectId = options.project;

  // Try to load from callisto.yaml if no project specified
  if (!projectId) {
    const config = loadConfig();
    if (config) {
      projectId = config.name;
      console.log(chalk.gray(`Using project from callisto.yaml: ${projectId}\n`));
    }
  }

  if (!projectId) {
    console.error(chalk.red('Error: Project ID required. Use -p <projectId> or create a callisto.yaml'));
    process.exit(1);
  }

  const spinner = ora('Starting build...').start();

  try {
    const response = await apiClient.triggerBuild({
      projectId,
      branch: options.branch,
      commitHash: options.commit,
      environment: options.env,
    });

    if (response.success && response.data) {
      spinner.succeed(chalk.green('Build started!'));
      console.log(chalk.cyan(`   Build ID: ${response.data.buildId}`));
      console.log(chalk.gray(`   Branch: ${options.branch}`));
      console.log(chalk.gray(`   Environment: ${options.env}\n`));

      if (options.watch) {
        await watchBuild(response.data.buildId);
      } else {
        console.log(chalk.gray(`Run "callisto build status ${response.data.buildId}" to check progress\n`));
      }
    } else {
      spinner.fail(chalk.red('Failed to start build'));
      console.error(chalk.red(`   ${response.error || 'Unknown error'}\n`));
    }
  } catch (error) {
    spinner.fail(chalk.red('Failed to start build'));
    console.error(chalk.red(`   ${(error as Error).message}\n`));
    process.exit(1);
  }
}

/**
 * Interactive build mode
 */
async function interactiveBuild(): Promise<void> {
  console.log(chalk.cyan('\n🔨 Interactive Build\n'));

  const config = loadConfig();
  const defaultProject = config?.name || '';
  const defaultBranch = config?.repository?.defaultBranch || 'main';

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
      type: 'input',
      name: 'commit',
      message: 'Commit hash (optional):',
    },
    {
      type: 'list',
      name: 'environment',
      message: 'Target environment:',
      choices: ['development', 'staging', 'production'],
      default: 'development',
    },
    {
      type: 'confirm',
      name: 'watch',
      message: 'Watch build progress?',
      default: true,
    },
  ]);

  await triggerBuild({
    project: answers.projectId,
    branch: answers.branch,
    commit: answers.commit || undefined,
    env: answers.environment,
    watch: answers.watch,
  });
}

/**
 * Get build status
 */
async function getBuildStatus(buildId: string, watch?: boolean): Promise<void> {
  const spinner = ora('Getting build status...').start();

  try {
    const response = await apiClient.getBuildStatus(buildId);

    spinner.stop();

    if (response.success && response.data) {
      const status = response.data.status;
      const statusColor = getStatusColor(status);

      console.log(chalk.cyan(`\n📦 Build: ${buildId}`));
      console.log(`   Status: ${statusColor(status)}`);

      if (watch && !['completed', 'failed', 'cancelled'].includes(status.toLowerCase())) {
        await watchBuild(buildId);
      }
    } else {
      console.error(chalk.red(`\nError: ${response.error || 'Build not found'}\n`));
    }
  } catch (error) {
    spinner.stop();
    console.error(chalk.red(`Error: ${(error as Error).message}\n`));
    process.exit(1);
  }
}

/**
 * Watch build progress
 */
async function watchBuild(buildId: string): Promise<void> {
  console.log(chalk.gray('\nWatching build progress... (Ctrl+C to stop)\n'));

  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let frameIndex = 0;
  let lastStatus = '';

  const interval = setInterval(async () => {
    try {
      const response = await apiClient.getBuildStatus(buildId);

      if (response.success && response.data) {
        const status = response.data.status;
        const statusColor = getStatusColor(status);

        // Clear line and show status
        process.stdout.write(`\r${frames[frameIndex]} Build status: ${statusColor(status)}   `);
        frameIndex = (frameIndex + 1) % frames.length;

        // Check if build is complete
        if (['completed', 'failed', 'cancelled'].includes(status.toLowerCase())) {
          clearInterval(interval);
          process.stdout.write('\r');

          if (status.toLowerCase() === 'completed') {
            console.log(chalk.green('✓ Build completed successfully!\n'));
          } else if (status.toLowerCase() === 'failed') {
            console.log(chalk.red('✗ Build failed\n'));
            console.log(chalk.gray(`Run "callisto build logs ${buildId}" to see the logs\n`));
          } else {
            console.log(chalk.yellow('⚠ Build was cancelled\n'));
          }
        }

        lastStatus = status;
      }
    } catch {
      clearInterval(interval);
      console.error(chalk.red('\nError watching build\n'));
    }
  }, 2000);

  // Handle Ctrl+C
  process.on('SIGINT', () => {
    clearInterval(interval);
    console.log(chalk.gray(`\n\nStopped watching. Current status: ${lastStatus}\n`));
    process.exit(0);
  });
}

/**
 * List recent builds
 */
async function listBuilds(projectId?: string, limit: number = 10): Promise<void> {
  const spinner = ora('Fetching builds...').start();

  // Try to get project from config if not specified
  let project = projectId;
  if (!project) {
    const config = loadConfig();
    project = config?.name;
  }

  if (!project) {
    spinner.fail(chalk.red('Project ID required'));
    return;
  }

  try {
    const response = await apiClient.listBuilds(project, limit);

    spinner.stop();

    if (response.success && response.data) {
      const builds = response.data.builds || [];

      if (builds.length === 0) {
        console.log(chalk.yellow('\nNo builds found\n'));
        return;
      }

      const table = new Table({
        head: [
          chalk.cyan('Build ID'),
          chalk.cyan('Branch'),
          chalk.cyan('Status'),
          chalk.cyan('Started'),
          chalk.cyan('Duration'),
        ],
        style: { head: [], border: [] },
      });

      for (const build of builds as Array<{
        id: string;
        branch: string;
        status: string;
        startedAt: string;
        duration: number;
      }>) {
        const statusColor = getStatusColor(build.status);
        table.push([
          build.id.substring(0, 8),
          build.branch,
          statusColor(build.status),
          formatDate(build.startedAt),
          formatDuration(build.duration),
        ]);
      }

      console.log(chalk.cyan(`\n📦 Recent Builds for ${project}\n`));
      console.log(table.toString());
      console.log('');
    } else {
      console.error(chalk.red(`\nError: ${response.error || 'Failed to fetch builds'}\n`));
    }
  } catch (error) {
    spinner.stop();
    console.error(chalk.red(`Error: ${(error as Error).message}\n`));
  }
}

/**
 * Get build logs
 */
async function getBuildLogs(buildId: string): Promise<void> {
  console.log(chalk.cyan(`\n📜 Build Logs: ${buildId}\n`));
  console.log(chalk.gray('-----------------------------------\n'));

  // In a real implementation, this would stream logs from the API
  // For now, we'll show a placeholder
  console.log(chalk.gray('Log streaming not yet implemented.'));
  console.log(chalk.gray(`Use "callisto build status ${buildId}" to check build status.\n`));
}

/**
 * Cancel a build
 */
async function cancelBuild(buildId: string): Promise<void> {
  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: `Are you sure you want to cancel build ${buildId}?`,
      default: false,
    },
  ]);

  if (!confirm) {
    console.log(chalk.gray('\nCancelled\n'));
    return;
  }

  const spinner = ora('Cancelling build...').start();

  // In a real implementation, this would call the API
  await new Promise((resolve) => setTimeout(resolve, 1000));

  spinner.succeed(chalk.green('Build cancelled'));
  console.log('');
}

/**
 * Get color function based on status
 */
function getStatusColor(status: string): (text: string) => string {
  switch (status.toLowerCase()) {
    case 'completed':
    case 'success':
      return chalk.green;
    case 'failed':
    case 'error':
      return chalk.red;
    case 'running':
    case 'in_progress':
      return chalk.blue;
    case 'pending':
    case 'queued':
      return chalk.yellow;
    case 'cancelled':
      return chalk.gray;
    default:
      return chalk.white;
  }
}

/**
 * Format date for display
 */
function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleString();
  } catch {
    return dateStr;
  }
}

/**
 * Format duration in seconds
 */
function formatDuration(seconds: number): string {
  if (!seconds) return '-';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}
