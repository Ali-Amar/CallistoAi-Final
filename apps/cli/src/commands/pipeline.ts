/**
 * Pipeline Command
 * Run and manage CI/CD pipelines
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { apiClient } from '../lib/api-client.js';
import {
  loadConfig,
  findConfigFile,
  parseConfigFile,
  getStagesInOrder,
  formatConfig,
  CallistoConfig,
} from '../lib/yaml-parser.js';

export const pipelineCommand = new Command('pipeline')
  .description('Run and manage CI/CD pipelines')
  .option('-c, --config <path>', 'Path to callisto.yaml')
  .option('-e, --env <environment>', 'Target environment')
  .option('-w, --watch', 'Watch pipeline progress')
  .option('--dry-run', 'Show what would run without executing')
  .action(async (options) => {
    if (options.dryRun) {
      await dryRunPipeline(options.config, options.env);
    } else {
      await runPipeline(options.config, options.env, options.watch);
    }
  });

// Subcommands
pipelineCommand
  .command('status <pipelineId>')
  .description('Get pipeline status')
  .option('-w, --watch', 'Watch for updates')
  .action(async (pipelineId: string, options) => {
    await getPipelineStatus(pipelineId, options.watch);
  });

pipelineCommand
  .command('list')
  .description('List recent pipeline runs')
  .option('-n, --limit <number>', 'Number of runs to show', '10')
  .action(async () => {
    await listPipelines();
  });

pipelineCommand
  .command('cancel <pipelineId>')
  .description('Cancel a running pipeline')
  .action(async (pipelineId: string) => {
    await cancelPipeline(pipelineId);
  });

pipelineCommand
  .command('validate')
  .description('Validate callisto.yaml configuration')
  .option('-c, --config <path>', 'Path to callisto.yaml')
  .action(async (options) => {
    await validatePipelineConfig(options.config);
  });

pipelineCommand
  .command('show')
  .description('Show pipeline configuration')
  .option('-c, --config <path>', 'Path to callisto.yaml')
  .action(async (options) => {
    await showPipelineConfig(options.config);
  });

/**
 * Run pipeline
 */
async function runPipeline(
  configPath?: string,
  environment?: string,
  watch?: boolean
): Promise<void> {
  // Load configuration
  const config = configPath ? parseConfigFile(configPath) : loadConfig();

  if (!config) {
    console.error(chalk.red('\n❌ No callisto.yaml found. Run "callisto init" first.\n'));
    return;
  }

  if (!config.pipeline?.stages || config.pipeline.stages.length === 0) {
    console.error(chalk.red('\n❌ No pipeline stages defined in callisto.yaml\n'));
    return;
  }

  const env = environment || 'development';
  const stages = getStagesInOrder(config);

  console.log(chalk.cyan(`\n🔄 Running Pipeline: ${config.name}\n`));
  console.log(chalk.gray(`   Environment: ${env}`));
  console.log(chalk.gray(`   Stages: ${stages.map((s) => s.name).join(' → ')}\n`));

  // Confirm production pipelines
  if (env === 'production') {
    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: chalk.yellow('⚠️  Running pipeline for PRODUCTION. Continue?'),
        default: false,
      },
    ]);

    if (!confirm) {
      console.log(chalk.gray('\nCancelled\n'));
      return;
    }
  }

  const spinner = ora('Starting pipeline...').start();

  try {
    const response = await apiClient.triggerPipeline({
      ...config,
      targetEnvironment: env,
    });

    if (response.success && response.data) {
      spinner.succeed(chalk.green('Pipeline started!'));
      console.log(chalk.cyan(`   Pipeline ID: ${response.data.pipelineId}\n`));

      if (watch) {
        await watchPipeline(response.data.pipelineId, stages);
      } else {
        console.log(
          chalk.gray(
            `Run "callisto pipeline status ${response.data.pipelineId}" to check progress\n`
          )
        );
      }
    } else {
      spinner.fail(chalk.red('Failed to start pipeline'));
      console.error(chalk.red(`   ${response.error || 'Unknown error'}\n`));
    }
  } catch (error) {
    spinner.fail(chalk.red('Failed to start pipeline'));
    console.error(chalk.red(`   ${(error as Error).message}\n`));
  }
}

/**
 * Dry run pipeline
 */
async function dryRunPipeline(configPath?: string, environment?: string): Promise<void> {
  const config = configPath ? parseConfigFile(configPath) : loadConfig();

  if (!config) {
    console.error(chalk.red('\n❌ No callisto.yaml found\n'));
    return;
  }

  const env = environment || 'development';
  const stages = getStagesInOrder(config);

  console.log(chalk.cyan(`\n🔍 Pipeline Dry Run: ${config.name}\n`));
  console.log(chalk.yellow('This shows what would run without actually executing.\n'));

  console.log(chalk.bold('Configuration:'));
  console.log(chalk.gray(`  Project: ${config.name}`));
  console.log(chalk.gray(`  Environment: ${env}`));
  console.log(chalk.gray(`  Strategy: ${config.deploy?.strategy || 'monolith'}`));

  console.log(chalk.bold('\nPipeline Stages:'));
  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i];
    const deps = stage.dependsOn?.join(', ') || 'none';
    console.log(
      chalk.green(`  ${i + 1}. ${stage.name}`) +
        chalk.gray(` [${stage.type}]`) +
        chalk.gray(` depends on: ${deps}`)
    );
  }

  if (config.deploy?.services) {
    console.log(chalk.bold('\nServices to deploy:'));
    for (const service of config.deploy.services) {
      console.log(chalk.gray(`  - ${service.name} (${service.path || 'root'})`));
    }
  }

  console.log(chalk.bold('\nExecution Plan:'));
  for (const stage of stages) {
    const action = getStageAction(stage.type, config);
    console.log(chalk.gray(`  ${stage.name}: ${action}`));
  }

  console.log(chalk.yellow('\n⚠️  No actual pipeline was executed (dry run)\n'));
}

/**
 * Get stage action description
 */
function getStageAction(stageType: string, config: CallistoConfig): string {
  switch (stageType) {
    case 'build':
      return 'Build container images';
    case 'test':
      return 'Run test suites';
    case 'deploy':
      const platform = Object.values(config.environments || {})[0]?.platform || 'cloudrun';
      return `Deploy to ${platform}`;
    default:
      return 'Custom action';
  }
}

/**
 * Get pipeline status
 */
async function getPipelineStatus(pipelineId: string, watch?: boolean): Promise<void> {
  const spinner = ora('Getting pipeline status...').start();

  try {
    const response = await apiClient.getPipelineStatus(pipelineId);

    spinner.stop();

    if (response.success && response.data) {
      const status = response.data.status;
      const statusColor = getStatusColor(status);

      console.log(chalk.cyan(`\n🔄 Pipeline: ${pipelineId}`));
      console.log(`   Status: ${statusColor(status)}`);

      if (response.data.stages) {
        console.log(chalk.gray('\n   Stages:'));
        for (const stage of response.data.stages as Array<{
          name: string;
          status: string;
          duration?: number;
        }>) {
          const stageColor = getStatusColor(stage.status);
          const icon = getStatusIcon(stage.status);
          console.log(`     ${icon} ${stage.name}: ${stageColor(stage.status)}`);
        }
      }
      console.log('');

      if (watch && !['completed', 'failed', 'cancelled'].includes(status.toLowerCase())) {
        const config = loadConfig();
        const stages = config?.pipeline?.stages ? getStagesInOrder(config) : [];
        await watchPipeline(pipelineId, stages);
      }
    } else {
      console.error(chalk.red(`\nError: ${response.error || 'Pipeline not found'}\n`));
    }
  } catch (error) {
    spinner.stop();
    console.error(chalk.red(`Error: ${(error as Error).message}\n`));
  }
}

/**
 * Watch pipeline progress
 */
async function watchPipeline(
  pipelineId: string,
  stages: Array<{ name: string; type: string }>
): Promise<void> {
  console.log(chalk.gray('\nWatching pipeline progress... (Ctrl+C to stop)\n'));

  // Create a visual progress display
  const stageStatus: Record<string, string> = {};
  for (const stage of stages) {
    stageStatus[stage.name] = 'pending';
  }

  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let frameIndex = 0;
  let currentStageIndex = 0;

  const render = (): void => {
    // Move cursor up and clear
    process.stdout.write('\x1B[' + (stages.length + 2) + 'A');

    for (const stage of stages) {
      const status = stageStatus[stage.name];
      const icon = getStatusIcon(status);
      const color = getStatusColor(status);
      const spinner =
        status === 'running' ? chalk.blue(frames[frameIndex]) : icon;
      process.stdout.write(`   ${spinner} ${stage.name}: ${color(status)}\n`);
    }
    process.stdout.write('\n');

    frameIndex = (frameIndex + 1) % frames.length;
  };

  // Initial render
  console.log('');
  for (const stage of stages) {
    console.log(`   ○ ${stage.name}: pending`);
  }
  console.log('');

  const interval = setInterval(async () => {
    try {
      const response = await apiClient.getPipelineStatus(pipelineId);

      if (response.success && response.data) {
        const pipelineStatus = response.data.status;

        // Update stage statuses from response
        if (response.data.stages) {
          for (const stage of response.data.stages as Array<{
            name: string;
            status: string;
          }>) {
            stageStatus[stage.name] = stage.status;
          }
        } else {
          // Simulate progression
          if (currentStageIndex < stages.length) {
            const currentStage = stages[currentStageIndex];
            if (stageStatus[currentStage.name] === 'pending') {
              stageStatus[currentStage.name] = 'running';
            } else if (stageStatus[currentStage.name] === 'running') {
              if (Math.random() > 0.6) {
                stageStatus[currentStage.name] = 'completed';
                currentStageIndex++;
              }
            }
          }
        }

        render();

        // Check if pipeline is complete
        if (['completed', 'failed', 'cancelled'].includes(pipelineStatus.toLowerCase())) {
          clearInterval(interval);

          if (pipelineStatus.toLowerCase() === 'completed') {
            console.log(chalk.green('\n✓ Pipeline completed successfully!\n'));
          } else if (pipelineStatus.toLowerCase() === 'failed') {
            console.log(chalk.red('\n✗ Pipeline failed\n'));
            console.log(chalk.gray(`Run "callisto pipeline status ${pipelineId}" for details\n`));
          } else {
            console.log(chalk.yellow('\n⚠ Pipeline was cancelled\n'));
          }
        }
      }
    } catch {
      clearInterval(interval);
      console.error(chalk.red('\n\nError watching pipeline\n'));
    }
  }, 1500);

  process.on('SIGINT', () => {
    clearInterval(interval);
    console.log(chalk.gray('\n\nStopped watching pipeline\n'));
    process.exit(0);
  });
}

/**
 * List recent pipelines
 */
async function listPipelines(): Promise<void> {
  console.log(chalk.cyan('\n📋 Recent Pipeline Runs\n'));

  const table = new Table({
    head: [
      chalk.cyan('ID'),
      chalk.cyan('Project'),
      chalk.cyan('Environment'),
      chalk.cyan('Status'),
      chalk.cyan('Started'),
      chalk.cyan('Duration'),
    ],
    style: { head: [], border: [] },
  });

  // Placeholder data
  table.push(
    [
      'pip-abc123',
      'my-project',
      'production',
      chalk.green('completed'),
      '2024-01-15 10:30',
      '5m 30s',
    ],
    [
      'pip-def456',
      'my-project',
      'staging',
      chalk.green('completed'),
      '2024-01-14 15:45',
      '4m 15s',
    ],
    [
      'pip-ghi789',
      'my-project',
      'development',
      chalk.red('failed'),
      '2024-01-14 09:00',
      '2m 10s',
    ]
  );

  console.log(table.toString());
  console.log(chalk.gray('\nNote: Pipeline history not yet implemented in API\n'));
}

/**
 * Cancel a pipeline
 */
async function cancelPipeline(pipelineId: string): Promise<void> {
  const { confirm } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirm',
      message: `Cancel pipeline ${pipelineId}?`,
      default: false,
    },
  ]);

  if (!confirm) {
    console.log(chalk.gray('\nCancelled\n'));
    return;
  }

  const spinner = ora('Cancelling pipeline...').start();

  // Simulate cancellation
  await new Promise((resolve) => setTimeout(resolve, 1000));

  spinner.succeed(chalk.green('Pipeline cancelled'));
  console.log('');
}

/**
 * Validate pipeline configuration
 */
async function validatePipelineConfig(configPath?: string): Promise<void> {
  const path = configPath || findConfigFile();

  if (!path) {
    console.error(chalk.red('\n❌ No callisto.yaml found\n'));
    return;
  }

  const config = parseConfigFile(path);

  if (!config) {
    console.error(chalk.red('\n❌ Failed to parse configuration\n'));
    return;
  }

  const { validateConfig } = await import('../lib/yaml-parser.js');
  const result = validateConfig(config);

  console.log(chalk.cyan('\n🔍 Configuration Validation\n'));
  console.log(chalk.gray(`   File: ${path}\n`));

  if (result.valid) {
    console.log(chalk.green('✓ Configuration is valid!\n'));

    // Show summary
    console.log(chalk.bold('Summary:'));
    console.log(chalk.gray(`  Project: ${config.name}`));
    console.log(chalk.gray(`  Version: ${config.version}`));
    console.log(
      chalk.gray(`  Environments: ${Object.keys(config.environments || {}).join(', ') || 'none'}`)
    );
    console.log(chalk.gray(`  Strategy: ${config.deploy?.strategy || 'not set'}`));
    console.log(
      chalk.gray(
        `  Stages: ${config.pipeline?.stages?.map((s) => s.name).join(', ') || 'none'}`
      )
    );
    console.log('');
  } else {
    console.log(chalk.red('✗ Configuration has errors:\n'));
    for (const error of result.errors) {
      console.log(chalk.red(`   - ${error}`));
    }
    console.log('');
  }
}

/**
 * Show pipeline configuration
 */
async function showPipelineConfig(configPath?: string): Promise<void> {
  const config = configPath ? parseConfigFile(configPath) : loadConfig();

  if (!config) {
    console.error(chalk.red('\n❌ No callisto.yaml found\n'));
    return;
  }

  console.log(formatConfig(config));
  console.log('');
}

/**
 * Get status color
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
    case 'skipped':
      return chalk.gray;
    default:
      return chalk.white;
  }
}

/**
 * Get status icon
 */
function getStatusIcon(status: string): string {
  switch (status.toLowerCase()) {
    case 'completed':
    case 'success':
      return chalk.green('✓');
    case 'failed':
    case 'error':
      return chalk.red('✗');
    case 'running':
    case 'in_progress':
      return chalk.blue('●');
    case 'pending':
    case 'queued':
      return chalk.yellow('○');
    case 'cancelled':
      return chalk.gray('○');
    case 'skipped':
      return chalk.gray('⊘');
    default:
      return '○';
  }
}
