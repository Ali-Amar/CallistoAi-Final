/**
 * Workflow Command
 * Execute complete deployment workflows from GitHub URLs
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { apiClient } from '../lib/api-client.js';

// Type definitions for API responses
interface WorkflowStep {
  id: string;
  name: string;
  type: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  duration?: number;
  error?: string;
}

interface WorkflowResult {
  success: boolean;
  workflowId: string;
  pipelineId: string;
  steps: WorkflowStep[];
  summary: string;
  projectInfo?: {
    name: string;
    url: string;
    type: string;
    branch: string;
  };
}

interface PreflightWarning {
  step: string;
  message: string;
  occurrences: number;
}

interface PreflightResult {
  canProceed: boolean;
  warnings: PreflightWarning[];
}

interface PipelineInfo {
  id: string;
  projectName: string;
  environment: string;
  status: string;
  errorCount: number;
  createdAt: string;
  nodes: Array<{
    id: string;
    type: string;
    label: string;
    status: string;
    error?: string;
    duration?: number;
  }>;
}

interface ErrorPattern {
  id: string;
  stepType: string;
  errorType: string;
  errorMessage: string;
  occurrences: number;
  resolution?: string;
}

export const workflowCommand = new Command('workflow')
  .description('Execute agentic deployment workflows from GitHub')
  .option('-u, --url <url>', 'GitHub repository URL')
  .option('-b, --branch <branch>', 'Branch to deploy', 'main')
  .option('-e, --env <environment>', 'Target environment', 'development')
  .option('-t, --target <target>', 'Deploy target (docker/kubernetes)', 'docker')
  .option('--skip-tests', 'Skip running tests')
  .option('-w, --watch', 'Watch workflow progress')
  .option('-i, --interactive', 'Interactive mode')
  .action(async (options) => {
    if (options.interactive) {
      await interactiveWorkflow();
    } else if (options.url) {
      await executeWorkflow(options);
    } else {
      console.log(chalk.yellow('\n⚠️  Please provide a GitHub URL or use --interactive mode\n'));
      console.log(chalk.gray('Examples:'));
      console.log(chalk.gray('  callisto workflow --url https://github.com/owner/repo'));
      console.log(chalk.gray('  callisto workflow -i'));
      console.log('');
    }
  });

// Subcommands
workflowCommand
  .command('run <url>')
  .description('Run workflow for a GitHub repository')
  .option('-b, --branch <branch>', 'Branch to deploy', 'main')
  .option('-e, --env <environment>', 'Target environment', 'development')
  .option('-t, --target <target>', 'Deploy target', 'docker')
  .option('--skip-tests', 'Skip running tests')
  .option('-w, --watch', 'Watch workflow progress')
  .action(async (url: string, options) => {
    await executeWorkflow({ ...options, url });
  });

workflowCommand
  .command('status <workflowId>')
  .description('Get workflow status')
  .option('-w, --watch', 'Watch for updates')
  .action(async (workflowId: string, options) => {
    await getWorkflowStatus(workflowId, options.watch);
  });

workflowCommand
  .command('list')
  .description('List recent workflows')
  .option('-n, --limit <number>', 'Number of workflows to show', '10')
  .action(async (options) => {
    await listWorkflows(parseInt(options.limit));
  });

workflowCommand
  .command('errors')
  .description('Show common error patterns')
  .option('-n, --limit <number>', 'Number of patterns to show', '10')
  .action(async (options) => {
    await showErrorPatterns(parseInt(options.limit));
  });

workflowCommand
  .command('preflight <url>')
  .description('Check for potential issues before running')
  .action(async (url: string) => {
    await preflightCheck(url);
  });

/**
 * Interactive workflow wizard
 */
async function interactiveWorkflow(): Promise<void> {
  console.log(chalk.cyan('\n🚀 CallistoAI Workflow Wizard\n'));

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'url',
      message: 'GitHub repository URL:',
      validate: (input: string) => {
        if (!input.trim()) return 'URL is required';
        if (!input.includes('github.com') && !input.match(/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/)) {
          return 'Please enter a valid GitHub URL or owner/repo';
        }
        return true;
      },
    },
    {
      type: 'input',
      name: 'branch',
      message: 'Branch to deploy:',
      default: 'main',
    },
    {
      type: 'list',
      name: 'environment',
      message: 'Target environment:',
      choices: ['development', 'staging', 'production'],
      default: 'development',
    },
    {
      type: 'list',
      name: 'target',
      message: 'Deployment target:',
      choices: ['docker', 'kubernetes'],
      default: 'docker',
    },
    {
      type: 'confirm',
      name: 'skipTests',
      message: 'Skip tests?',
      default: false,
    },
  ]);

  // Production confirmation
  if (answers.environment === 'production') {
    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: chalk.yellow('⚠️  Deploy to PRODUCTION? This is irreversible!'),
        default: false,
      },
    ]);

    if (!confirm) {
      console.log(chalk.gray('\nCancelled\n'));
      return;
    }
  }

  await executeWorkflow({
    url: answers.url,
    branch: answers.branch,
    env: answers.environment,
    target: answers.target,
    skipTests: answers.skipTests,
    watch: true,
  });
}

/**
 * Execute workflow
 */
async function executeWorkflow(options: {
  url: string;
  branch?: string;
  env?: string;
  target?: string;
  skipTests?: boolean;
  watch?: boolean;
}): Promise<void> {
  const spinner = ora('Starting workflow...').start();

  // Normalize URL
  let githubUrl = options.url;
  if (!githubUrl.includes('github.com')) {
    githubUrl = `https://github.com/${options.url}`;
  }

  // Extract project name for display
  const urlMatch = githubUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/);
  const projectName = urlMatch ? `${urlMatch[1]}/${urlMatch[2]}` : options.url;

  spinner.text = `Starting workflow for ${projectName}...`;

  try {
    // Preflight check first
    spinner.text = 'Running preflight checks...';
    const preflightResponse = await apiClient.post<PreflightResult>('/workflow/preflight', {
      githubUrl,
      environment: options.env || 'development',
    });

    const preflightData = preflightResponse.data;
    if (preflightData && preflightData.warnings && preflightData.warnings.length > 0) {
      spinner.warn('Potential issues detected');
      console.log(chalk.yellow('\n⚠️  Warnings:'));
      for (const warning of preflightData.warnings) {
        console.log(chalk.yellow(`   • ${warning.step}: ${warning.message} (${warning.occurrences} occurrences)`));
      }
      console.log('');

      const { proceed } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'proceed',
          message: 'Continue despite warnings?',
          default: true,
        },
      ]);

      if (!proceed) {
        console.log(chalk.gray('\nCancelled\n'));
        return;
      }

      spinner.start('Executing workflow...');
    }

    // Execute workflow
    const response = await apiClient.post<WorkflowResult>('/workflow/execute-sync', {
      githubUrl,
      branch: options.branch || 'main',
      environment: options.env || 'development',
      deployTarget: options.target || 'docker',
      skipTests: options.skipTests || false,
    });

    const result = response.data;
    if (result) {
      if (result.success) {
        spinner.succeed(chalk.green('Workflow completed successfully!'));
      } else {
        spinner.fail(chalk.red('Workflow failed'));
      }

      // Display results
      console.log(chalk.cyan(`\n📊 Workflow Results\n`));
      console.log(chalk.gray(`   Workflow ID: ${result.workflowId}`));
      console.log(chalk.gray(`   Pipeline ID: ${result.pipelineId}`));
      console.log(chalk.gray(`   Project: ${result.projectInfo?.name || projectName}`));
      console.log(chalk.gray(`   Type: ${result.projectInfo?.type || 'unknown'}`));
      console.log('');

      // Display steps
      console.log(chalk.bold('Steps:'));
      for (const step of result.steps || []) {
        const icon = step.status === 'completed' ? chalk.green('✓') :
                     step.status === 'failed' ? chalk.red('✗') :
                     step.status === 'running' ? chalk.blue('○') :
                     chalk.gray('○');
        const statusColor = step.status === 'completed' ? chalk.green :
                           step.status === 'failed' ? chalk.red :
                           chalk.gray;
        const duration = step.duration ? ` (${(step.duration / 1000).toFixed(1)}s)` : '';
        
        console.log(`   ${icon} ${step.name}: ${statusColor(step.status)}${duration}`);
        
        if (step.error) {
          console.log(chalk.red(`      Error: ${step.error}`));
        }
      }

      console.log('');
      console.log(chalk.bold('Summary:'));
      console.log(`   ${result.summary}`);
      console.log('');

      if (options.watch && !result.success) {
        console.log(chalk.gray(`Run "callisto workflow status ${result.workflowId}" for more details\n`));
      }
    } else {
      spinner.fail('No response from server');
    }

  } catch (error: unknown) {
    spinner.fail(chalk.red('Workflow execution failed'));
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error(chalk.red(`\n   Error: ${errorMsg}\n`));
  }
}

/**
 * Get workflow status
 */
async function getWorkflowStatus(workflowId: string, watch?: boolean): Promise<void> {
  const spinner = ora('Getting workflow status...').start();

  try {
    const response = await apiClient.get<PipelineInfo>(`/workflow/pipeline/${workflowId}`);

    spinner.stop();

    const pipeline = response.data;
    if (pipeline) {
      console.log(chalk.cyan(`\n📊 Pipeline Status: ${workflowId}\n`));
      console.log(chalk.gray(`   Project: ${pipeline.projectName}`));
      console.log(chalk.gray(`   Environment: ${pipeline.environment}`));
      console.log(chalk.gray(`   Status: ${pipeline.status}`));
      console.log(chalk.gray(`   Error Count: ${pipeline.errorCount}`));
      console.log('');

      if (pipeline.nodes && pipeline.nodes.length > 0) {
        console.log(chalk.bold('Pipeline Nodes:'));
        for (const node of pipeline.nodes) {
          const icon = node.status === 'completed' ? chalk.green('✓') :
                       node.status === 'failed' ? chalk.red('✗') :
                       node.status === 'running' ? chalk.blue('○') :
                       chalk.gray('○');
          const statusColor = node.status === 'completed' ? chalk.green :
                             node.status === 'failed' ? chalk.red :
                             chalk.gray;
          
          console.log(`   ${icon} ${node.label}: ${statusColor(node.status)}`);
          
          if (node.error) {
            console.log(chalk.red(`      Error: ${node.error}`));
          }
        }
        console.log('');
      }

      if (watch && pipeline.status === 'running') {
        console.log(chalk.gray('Watching for updates... (Ctrl+C to stop)\n'));
        // Poll for updates
        const interval = setInterval(async () => {
          try {
            const updateResponse = await apiClient.get<PipelineInfo>(`/workflow/pipeline/${workflowId}`);
            const updated = updateResponse.data;
            if (updated) {
              if (updated.status !== 'running') {
                clearInterval(interval);
                console.log(chalk.cyan(`\nFinal status: ${updated.status}\n`));
              }
            }
          } catch {
            clearInterval(interval);
          }
        }, 2000);

        process.on('SIGINT', () => {
          clearInterval(interval);
          console.log(chalk.gray('\n\nStopped watching\n'));
          process.exit(0);
        });
      }
    } else {
      console.error(chalk.red('\nPipeline not found\n'));
    }

  } catch (error: unknown) {
    spinner.fail('Failed to get status');
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error(chalk.red(`\n   Error: ${errorMsg}\n`));
  }
}

/**
 * List recent workflows
 */
async function listWorkflows(limit: number): Promise<void> {
  const spinner = ora('Loading workflows...').start();

  try {
    const response = await apiClient.get<{ pipelines: PipelineInfo[] }>(`/workflow/pipelines?limit=${limit}`);

    spinner.stop();

    const pipelines = response.data?.pipelines;
    if (pipelines && pipelines.length > 0) {
      console.log(chalk.cyan('\n📋 Recent Workflows\n'));

      const table = new Table({
        head: [
          chalk.cyan('ID'),
          chalk.cyan('Project'),
          chalk.cyan('Environment'),
          chalk.cyan('Status'),
          chalk.cyan('Errors'),
          chalk.cyan('Created'),
        ],
        style: { head: [], border: [] },
      });

      for (const pipeline of pipelines) {
        const statusColor = pipeline.status === 'completed' ? chalk.green :
                           pipeline.status === 'failed' ? chalk.red :
                           pipeline.status === 'running' ? chalk.blue :
                           chalk.gray;
        
        table.push([
          pipeline.id.slice(0, 8),
          pipeline.projectName || '-',
          pipeline.environment || '-',
          statusColor(pipeline.status),
          pipeline.errorCount || 0,
          new Date(pipeline.createdAt).toLocaleDateString(),
        ]);
      }

      console.log(table.toString());
      console.log('');
    } else {
      console.log(chalk.gray('\nNo workflows found\n'));
    }

  } catch (error: unknown) {
    spinner.fail('Failed to list workflows');
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error(chalk.red(`\n   Error: ${errorMsg}\n`));
  }
}

/**
 * Show common error patterns
 */
async function showErrorPatterns(limit: number): Promise<void> {
  const spinner = ora('Loading error patterns...').start();

  try {
    const response = await apiClient.get<{ patterns: ErrorPattern[] }>(`/workflow/errors?limit=${limit}`);

    spinner.stop();

    const patterns = response.data?.patterns;
    if (patterns && patterns.length > 0) {
      console.log(chalk.cyan('\n⚠️  Common Error Patterns\n'));

      for (const pattern of patterns) {
        console.log(chalk.red(`Error Type: ${pattern.errorType}`));
        console.log(chalk.gray(`   Message: ${pattern.errorMessage}`));
        console.log(chalk.gray(`   Occurrences: ${pattern.occurrences}`));
        if (pattern.resolution) {
          console.log(chalk.green(`   Suggested Fix: ${pattern.resolution}`));
        }
        console.log('');
      }
    } else {
      console.log(chalk.gray('\nNo error patterns recorded yet\n'));
    }

  } catch (error: unknown) {
    spinner.fail('Failed to load error patterns');
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error(chalk.red(`\n   Error: ${errorMsg}\n`));
  }
}

/**
 * Preflight check
 */
async function preflightCheck(url: string): Promise<void> {
  const spinner = ora('Running preflight checks...').start();

  let githubUrl = url;
  if (!githubUrl.includes('github.com')) {
    githubUrl = `https://github.com/${url}`;
  }

  try {
    const response = await apiClient.post<PreflightResult>('/workflow/preflight', {
      githubUrl,
    });

    spinner.stop();

    const result = response.data;
    if (result) {
      if (result.warnings?.length > 0) {
        console.log(chalk.yellow('\n⚠️  Potential Issues Detected\n'));

        for (const warning of result.warnings) {
          console.log(chalk.yellow(`   • ${warning.step}: ${warning.message}`));
          console.log(chalk.gray(`     (${warning.occurrences} previous occurrences)`));
          console.log('');
        }

        console.log(chalk.gray('Consider these issues before proceeding with deployment.\n'));
      } else {
        console.log(chalk.green('\n✓ No known issues detected!\n'));
        console.log(chalk.gray(`   Repository: ${githubUrl}`));
        console.log(chalk.gray('   You can proceed with the workflow.\n'));
      }

      console.log(chalk.bold(`Can proceed: ${result.canProceed ? chalk.green('Yes') : chalk.red('No')}\n`));
    }

  } catch (error: unknown) {
    spinner.fail('Preflight check failed');
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error(chalk.red(`\n   Error: ${errorMsg}\n`));
  }
}
