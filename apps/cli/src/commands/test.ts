/**
 * Test Command
 * Run and manage tests via CLI
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { apiClient } from '../lib/api-client.js';
import { loadConfig } from '../lib/yaml-parser.js';

export const testCommand = new Command('test')
  .description('Run and manage tests')
  .option('-p, --project <projectId>', 'Project ID')
  .option('-t, --types <types>', 'Test types (unit,integration,e2e)', 'unit')
  .option('-c, --coverage', 'Enable code coverage')
  .option('--parallel', 'Run tests in parallel')
  .option('-w, --watch', 'Watch test progress')
  .option('-i, --interactive', 'Interactive mode')
  .action(async (options) => {
    if (options.interactive) {
      await interactiveTest();
    } else {
      await runTests(options);
    }
  });

// Subcommands
testCommand
  .command('status <testRunId>')
  .description('Get test run status')
  .action(async (testRunId: string) => {
    await getTestStatus(testRunId);
  });

testCommand
  .command('results <testRunId>')
  .description('Get detailed test results')
  .option('-v, --verbose', 'Show detailed results')
  .action(async (testRunId: string, options) => {
    await getTestResults(testRunId, options.verbose);
  });

testCommand
  .command('coverage <testRunId>')
  .description('View code coverage report')
  .action(async (testRunId: string) => {
    await getCoverageReport(testRunId);
  });

testCommand
  .command('history')
  .description('View test history')
  .option('-p, --project <projectId>', 'Filter by project')
  .option('-n, --limit <number>', 'Number of runs to show', '10')
  .action(async (options) => {
    await getTestHistory(options.project);
  });

/**
 * Run tests
 */
async function runTests(options: {
  project?: string;
  types?: string;
  coverage?: boolean;
  parallel?: boolean;
  watch?: boolean;
}): Promise<void> {
  let projectId = options.project;

  // Try to load from callisto.yaml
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

  const testTypes = options.types?.split(',').map((t) => t.trim()) || ['unit'];

  console.log(chalk.cyan('\n🧪 Running Tests\n'));
  console.log(chalk.gray(`   Project: ${projectId}`));
  console.log(chalk.gray(`   Types: ${testTypes.join(', ')}`));
  console.log(chalk.gray(`   Coverage: ${options.coverage ? 'enabled' : 'disabled'}`));
  console.log(chalk.gray(`   Parallel: ${options.parallel ? 'yes' : 'no'}\n`));

  const spinner = ora('Starting tests...').start();

  try {
    const response = await apiClient.triggerTests({
      projectId,
      testTypes,
      coverage: options.coverage,
      parallel: options.parallel,
    });

    if (response.success && response.data) {
      spinner.succeed(chalk.green('Tests started!'));
      console.log(chalk.cyan(`   Test Run ID: ${response.data.testRunId}\n`));

      if (options.watch) {
        await watchTests(response.data.testRunId);
      } else {
        console.log(
          chalk.gray(`Run "callisto test status ${response.data.testRunId}" to check progress\n`)
        );
      }
    } else {
      spinner.fail(chalk.red('Failed to start tests'));
      console.error(chalk.red(`   ${response.error || 'Unknown error'}\n`));
    }
  } catch (error) {
    spinner.fail(chalk.red('Failed to start tests'));
    console.error(chalk.red(`   ${(error as Error).message}\n`));
    process.exit(1);
  }
}

/**
 * Interactive test mode
 */
async function interactiveTest(): Promise<void> {
  console.log(chalk.cyan('\n🧪 Interactive Test Runner\n'));

  const config = loadConfig();
  const defaultProject = config?.name || '';

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'projectId',
      message: 'Project ID:',
      default: defaultProject,
      validate: (input: string) => (input ? true : 'Project ID is required'),
    },
    {
      type: 'checkbox',
      name: 'testTypes',
      message: 'Select test types:',
      choices: [
        { name: 'Unit Tests', value: 'unit', checked: true },
        { name: 'Integration Tests', value: 'integration' },
        { name: 'E2E Tests', value: 'e2e' },
        { name: 'Performance Tests', value: 'performance' },
        { name: 'Security Tests', value: 'security' },
      ],
    },
    {
      type: 'confirm',
      name: 'coverage',
      message: 'Enable code coverage?',
      default: true,
    },
    {
      type: 'confirm',
      name: 'parallel',
      message: 'Run tests in parallel?',
      default: false,
    },
    {
      type: 'confirm',
      name: 'watch',
      message: 'Watch test progress?',
      default: true,
    },
  ]);

  await runTests({
    project: answers.projectId,
    types: answers.testTypes.join(','),
    coverage: answers.coverage,
    parallel: answers.parallel,
    watch: answers.watch,
  });
}

/**
 * Get test run status
 */
async function getTestStatus(testRunId: string): Promise<void> {
  const spinner = ora('Getting test status...').start();

  try {
    const response = await apiClient.getTestResults(testRunId);

    spinner.stop();

    if (response.success && response.data) {
      const status = response.data.status;
      const statusColor = getStatusColor(status);

      console.log(chalk.cyan(`\n🧪 Test Run: ${testRunId}`));
      console.log(`   Status: ${statusColor(status)}`);

      if (response.data.summary) {
        const summary = response.data.summary as {
          total: number;
          passed: number;
          failed: number;
          skipped: number;
        };
        console.log(chalk.gray('\n   Summary:'));
        console.log(chalk.green(`     ✓ Passed: ${summary.passed || 0}`));
        console.log(chalk.red(`     ✗ Failed: ${summary.failed || 0}`));
        console.log(chalk.yellow(`     ○ Skipped: ${summary.skipped || 0}`));
        console.log(chalk.gray(`     Total: ${summary.total || 0}`));
      }
      console.log('');
    } else {
      console.error(chalk.red(`\nError: ${response.error || 'Test run not found'}\n`));
    }
  } catch (error) {
    spinner.stop();
    console.error(chalk.red(`Error: ${(error as Error).message}\n`));
  }
}

/**
 * Watch test progress
 */
async function watchTests(testRunId: string): Promise<void> {
  console.log(chalk.gray('\nWatching test progress... (Ctrl+C to stop)\n'));

  const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  let frameIndex = 0;
  let lastStatus = '';

  const interval = setInterval(async () => {
    try {
      const response = await apiClient.getTestResults(testRunId);

      if (response.success && response.data) {
        const status = response.data.status;
        const statusColor = getStatusColor(status);

        process.stdout.write(`\r${frames[frameIndex]} Test status: ${statusColor(status)}   `);
        frameIndex = (frameIndex + 1) % frames.length;

        if (['completed', 'failed', 'passed'].includes(status.toLowerCase())) {
          clearInterval(interval);
          process.stdout.write('\r');

          if (status.toLowerCase() === 'passed' || status.toLowerCase() === 'completed') {
            console.log(chalk.green('✓ All tests passed!\n'));
          } else {
            console.log(chalk.red('✗ Some tests failed\n'));
          }

          // Show summary
          if (response.data.summary) {
            const summary = response.data.summary as {
              total: number;
              passed: number;
              failed: number;
              skipped: number;
            };
            console.log(chalk.cyan('📊 Results:'));
            console.log(chalk.green(`   ✓ Passed: ${summary.passed || 0}`));
            console.log(chalk.red(`   ✗ Failed: ${summary.failed || 0}`));
            console.log(chalk.yellow(`   ○ Skipped: ${summary.skipped || 0}`));
            console.log(chalk.gray(`   Total: ${summary.total || 0}\n`));
          }

          console.log(
            chalk.gray(`Run "callisto test results ${testRunId}" for detailed results\n`)
          );
        }

        lastStatus = status;
      }
    } catch {
      clearInterval(interval);
      console.error(chalk.red('\nError watching tests\n'));
    }
  }, 2000);

  process.on('SIGINT', () => {
    clearInterval(interval);
    console.log(chalk.gray(`\n\nStopped watching. Current status: ${lastStatus}\n`));
    process.exit(0);
  });
}

/**
 * Get detailed test results
 */
async function getTestResults(testRunId: string, verbose?: boolean): Promise<void> {
  const spinner = ora('Fetching test results...').start();

  try {
    const response = await apiClient.getTestResults(testRunId);

    spinner.stop();

    if (response.success && response.data) {
      console.log(chalk.cyan(`\n📊 Test Results: ${testRunId}\n`));

      const summary = response.data.summary as {
        total: number;
        passed: number;
        failed: number;
        skipped: number;
        duration: number;
        testSuites?: Array<{
          name: string;
          status: string;
          tests: number;
          passed: number;
          failed: number;
        }>;
      };

      if (summary) {
        // Summary table
        const summaryTable = new Table({
          style: { head: [], border: [] },
        });

        summaryTable.push(
          [chalk.gray('Total Tests:'), summary.total || 0],
          [chalk.green('Passed:'), summary.passed || 0],
          [chalk.red('Failed:'), summary.failed || 0],
          [chalk.yellow('Skipped:'), summary.skipped || 0],
          [chalk.gray('Duration:'), `${summary.duration || 0}s`]
        );

        console.log(summaryTable.toString());
        console.log('');

        // Detailed results if verbose
        if (verbose && summary.testSuites) {
          const detailTable = new Table({
            head: [
              chalk.cyan('Suite'),
              chalk.cyan('Status'),
              chalk.cyan('Tests'),
              chalk.cyan('Passed'),
              chalk.cyan('Failed'),
            ],
            style: { head: [], border: [] },
          });

          for (const suite of summary.testSuites) {
            const statusColor = getStatusColor(suite.status);
            detailTable.push([
              suite.name,
              statusColor(suite.status),
              suite.tests,
              chalk.green(suite.passed.toString()),
              suite.failed > 0 ? chalk.red(suite.failed.toString()) : '0',
            ]);
          }

          console.log(chalk.cyan('Test Suites:\n'));
          console.log(detailTable.toString());
          console.log('');
        }
      }
    } else {
      console.error(chalk.red(`\nError: ${response.error || 'Results not found'}\n`));
    }
  } catch (error) {
    spinner.stop();
    console.error(chalk.red(`Error: ${(error as Error).message}\n`));
  }
}

/**
 * Get coverage report
 */
async function getCoverageReport(testRunId: string): Promise<void> {
  console.log(chalk.cyan(`\n📈 Coverage Report: ${testRunId}\n`));

  // Placeholder for coverage data
  const table = new Table({
    head: [
      chalk.cyan('File'),
      chalk.cyan('Statements'),
      chalk.cyan('Branches'),
      chalk.cyan('Functions'),
      chalk.cyan('Lines'),
    ],
    style: { head: [], border: [] },
  });

  // Example data - in real implementation, this would come from API
  table.push(
    ['src/index.ts', '85%', '70%', '90%', '85%'],
    ['src/lib/utils.ts', '100%', '100%', '100%', '100%'],
    ['src/components/App.tsx', '75%', '60%', '80%', '75%']
  );

  console.log(table.toString());
  console.log(chalk.gray('\nNote: Coverage report not yet implemented in API\n'));
}

/**
 * Get test history
 */
async function getTestHistory(projectId?: string): Promise<void> {
  let project = projectId;
  if (!project) {
    const config = loadConfig();
    project = config?.name;
  }

  if (!project) {
    console.error(chalk.red('Error: Project ID required'));
    return;
  }

  console.log(chalk.cyan(`\n📜 Test History: ${project}\n`));

  const table = new Table({
    head: [
      chalk.cyan('Run ID'),
      chalk.cyan('Date'),
      chalk.cyan('Status'),
      chalk.cyan('Passed'),
      chalk.cyan('Failed'),
      chalk.cyan('Duration'),
    ],
    style: { head: [], border: [] },
  });

  // Placeholder data
  table.push(
    ['abc123', '2024-01-15 10:30', chalk.green('passed'), '45', '0', '2m 30s'],
    ['def456', '2024-01-14 15:45', chalk.red('failed'), '42', '3', '2m 15s'],
    ['ghi789', '2024-01-14 09:00', chalk.green('passed'), '45', '0', '2m 28s']
  );

  console.log(table.toString());
  console.log(chalk.gray('\nNote: Test history not yet implemented in API\n'));
}

/**
 * Get color function based on status
 */
function getStatusColor(status: string): (text: string) => string {
  switch (status.toLowerCase()) {
    case 'passed':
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
    case 'skipped':
      return chalk.gray;
    default:
      return chalk.white;
  }
}
