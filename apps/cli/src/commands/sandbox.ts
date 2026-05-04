import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { apiClient } from '../lib/api-client.js';

interface SandboxVerifyResult {
  ok: boolean;
  command: string;
  timeoutMs: number;
  durationMs: number;
  stdout: string;
  stderr: string;
}

interface SandboxSafetyResult {
  dockerAvailable: boolean;
  isolationSmokeCheck: boolean;
  recommendedImage: string;
  networkMode: string;
  notes: string[];
}

export const sandboxCommand = new Command('sandbox')
  .description('Run sandboxed verification checks through the API');

sandboxCommand
  .command('safety-check')
  .description('Run Docker availability and isolation smoke checks')
  .action(async () => {
    const spinner = ora('Running sandbox safety checks...').start();

    try {
      const response = await apiClient.post<SandboxSafetyResult>('/sandbox/safety-check');
      spinner.stop();

      if (!response.success || !response.data) {
        console.log(chalk.red(`\nSandbox safety check failed: ${response.error || 'Unknown error'}\n`));
        return;
      }

      const data = response.data;
      console.log(chalk.cyan('\nSandbox Safety Check\n'));
      console.log(`Docker available: ${data.dockerAvailable ? chalk.green('yes') : chalk.red('no')}`);
      console.log(`Isolation smoke check: ${data.isolationSmokeCheck ? chalk.green('passed') : chalk.red('failed')}`);
      console.log(`Recommended image: ${chalk.gray(data.recommendedImage)}`);
      console.log(`Network mode: ${chalk.gray(data.networkMode)}`);
      console.log(chalk.gray('\nNotes:'));
      for (const note of data.notes || []) {
        console.log(chalk.gray(`- ${note}`));
      }
      console.log('');
    } catch (error) {
      spinner.fail(chalk.red(`Sandbox safety check failed: ${(error as Error).message}`));
    }
  });

sandboxCommand
  .command('verify')
  .description('Execute an isolated command in Docker sandbox')
  .requiredOption('-c, --command <command>', 'Command to run inside sandbox container')
  .option('-t, --timeout <ms>', 'Timeout in milliseconds', '90000')
  .option('--image <image>', 'Docker image to use')
  .option('--network <mode>', 'Network mode: none or bridge', 'none')
  .option('--workspace <path>', 'Workspace root to mount into /workspace')
  .option('--rw', 'Use read-write mount (default is read-only)')
  .action(async (options) => {
    const spinner = ora('Executing sandbox verification command...').start();

    try {
      const response = await apiClient.post<SandboxVerifyResult>('/sandbox/verify', {
        command: options.command,
        timeoutMs: Number.parseInt(options.timeout, 10),
        image: options.image,
        networkMode: options.network,
        workspaceRoot: options.workspace,
        readOnlyMount: options.rw ? false : true,
      });

      spinner.stop();

      if (!response.success || !response.data) {
        console.log(chalk.red(`\nSandbox command failed: ${response.error || 'Unknown error'}\n`));
        return;
      }

      const data = response.data;
      console.log(chalk.cyan('\nSandbox Verification Result\n'));
      console.log(`Command: ${chalk.gray(data.command)}`);
      console.log(`Duration: ${chalk.gray(`${data.durationMs}ms`)}`);
      console.log(`Timeout: ${chalk.gray(`${data.timeoutMs}ms`)}`);

      if (data.stdout && data.stdout.trim().length > 0) {
        console.log(chalk.green('\nSTDOUT:'));
        console.log(data.stdout);
      }

      if (data.stderr && data.stderr.trim().length > 0) {
        console.log(chalk.yellow('\nSTDERR:'));
        console.log(data.stderr);
      }

      console.log('');
    } catch (error) {
      spinner.fail(chalk.red(`Sandbox verification failed: ${(error as Error).message}`));
    }
  });
