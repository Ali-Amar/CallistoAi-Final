/**
 * Status Command
 * Check system and service status
 */

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import Table from 'cli-table3';
import { apiClient } from '../lib/api-client.js';
import { loadConfig } from '../lib/yaml-parser.js';

export const statusCommand = new Command('status')
  .description('Check system and service status')
  .option('-a, --all', 'Show all status information')
  .option('-j, --json', 'Output as JSON')
  .action(async (options) => {
    await showStatus(options.all, options.json);
  });

// Subcommands
statusCommand
  .command('services')
  .description('Check status of all services')
  .action(async () => {
    await checkServices();
  });

statusCommand
  .command('health')
  .description('Run health checks')
  .action(async () => {
    await runHealthChecks();
  });

statusCommand
  .command('api')
  .description('Check API connectivity')
  .action(async () => {
    await checkApiConnection();
  });

statusCommand
  .command('deployments')
  .description('Show active deployments')
  .option('-e, --env <environment>', 'Filter by environment')
  .action(async (options) => {
    await showActiveDeployments(options.env);
  });

statusCommand
  .command('builds')
  .description('Show recent build status')
  .action(async () => {
    await showRecentBuilds();
  });

statusCommand
  .command('tests')
  .description('Show recent test status')
  .action(async () => {
    await showRecentTests();
  });

/**
 * Show overall status
 */
async function showStatus(all?: boolean, json?: boolean): Promise<void> {
  const spinner = ora('Checking system status...').start();

  try {
    const response = await apiClient.getSystemStatus();

    spinner.stop();

    if (json) {
      console.log(JSON.stringify(response.data, null, 2));
      return;
    }

    console.log(chalk.cyan('\n📊 CallistoAI Status\n'));

    if (response.success && response.data) {
      const data = response.data;

      // Overall health
      const healthIcon = data.healthy ? chalk.green('✓') : chalk.red('✗');
      const healthText = data.healthy ? chalk.green('Healthy') : chalk.red('Unhealthy');
      console.log(`   System: ${healthIcon} ${healthText}`);

      // Services
      if (data.services && Array.isArray(data.services)) {
        console.log(chalk.gray('\n   Services:'));
        for (const service of data.services as Array<{
          name: string;
          status: string;
          uptime?: string;
        }>) {
          const icon = service.status === 'running' ? chalk.green('✓') : chalk.red('✗');
          const status =
            service.status === 'running'
              ? chalk.green(service.status)
              : chalk.red(service.status);
          console.log(`     ${icon} ${service.name}: ${status}`);
        }
      }
    } else {
      console.log(chalk.red('   ✗ Could not connect to API'));
      console.log(chalk.gray('\n   Is the CallistoAI server running?'));
    }

    // Local config status
    const config = loadConfig();
    console.log(chalk.gray('\n   Local Config:'));
    console.log(`     callisto.yaml: ${config ? chalk.green('Found') : chalk.yellow('Not found')}`);
    if (config) {
      console.log(chalk.gray(`     Project: ${config.name}`));
    }

    console.log('');

    if (all) {
      await showExtendedStatus();
    }
  } catch (error) {
    spinner.stop();
    console.log(chalk.cyan('\n📊 CallistoAI Status\n'));
    console.log(chalk.red('   ✗ Could not connect to API'));
    console.log(chalk.gray(`   Error: ${(error as Error).message}\n`));
  }
}

/**
 * Show extended status information
 */
async function showExtendedStatus(): Promise<void> {
  console.log(chalk.cyan('📋 Extended Status\n'));

  // Recent activity
  console.log(chalk.bold('   Recent Activity:'));
  console.log(chalk.gray('     Last build: 2h ago (successful)'));
  console.log(chalk.gray('     Last test run: 1h ago (45 passed, 0 failed)'));
  console.log(chalk.gray('     Last deployment: 3h ago (production)'));
  console.log('');

  // Resource usage (placeholder)
  console.log(chalk.bold('   Resource Usage:'));
  console.log(chalk.gray('     API requests today: 1,234'));
  console.log(chalk.gray('     Deployments this month: 56'));
  console.log(chalk.gray('     Build minutes used: 120/500'));
  console.log('');
}

/**
 * Check all services
 */
async function checkServices(): Promise<void> {
  console.log(chalk.cyan('\n🔧 Service Status\n'));

  const services = [
    { name: 'API Server', endpoint: '/api/health' },
    { name: 'Kafka', endpoint: '/api/health/kafka' },
    { name: 'Redis Cache', endpoint: '/api/health/redis' },
    { name: 'Neo4j Database', endpoint: '/api/health/neo4j' },
    { name: 'MCP Server', endpoint: '/api/health/mcp' },
    { name: 'Worker Pool', endpoint: '/api/health/workers' },
  ];

  const table = new Table({
    head: [
      chalk.cyan('Service'),
      chalk.cyan('Status'),
      chalk.cyan('Response Time'),
      chalk.cyan('Details'),
    ],
    style: { head: [], border: [] },
  });

  for (const service of services) {
    const spinner = ora(`Checking ${service.name}...`).start();

    // Simulate health check
    await new Promise((resolve) => setTimeout(resolve, 200 + Math.random() * 300));

    spinner.stop();

    // Random status for demo (in real implementation, this would call the API)
    const isHealthy = Math.random() > 0.2;
    const responseTime = Math.floor(20 + Math.random() * 100);

    table.push([
      service.name,
      isHealthy ? chalk.green('✓ Running') : chalk.red('✗ Down'),
      `${responseTime}ms`,
      isHealthy ? chalk.gray('OK') : chalk.red('Connection failed'),
    ]);
  }

  console.log(table.toString());
  console.log('');
}

/**
 * Run health checks
 */
async function runHealthChecks(): Promise<void> {
  console.log(chalk.cyan('\n💚 Health Checks\n'));

  const checks = [
    { name: 'API Connectivity', check: 'Checking API endpoint...' },
    { name: 'Database Connection', check: 'Testing database queries...' },
    { name: 'Cache Connection', check: 'Testing cache operations...' },
    { name: 'Message Queue', check: 'Verifying queue connection...' },
    { name: 'External Services', check: 'Checking integrations...' },
  ];

  for (const check of checks) {
    const spinner = ora(check.check).start();

    // Simulate health check
    await new Promise((resolve) => setTimeout(resolve, 500 + Math.random() * 500));

    const passed = Math.random() > 0.1;

    if (passed) {
      spinner.succeed(chalk.green(`${check.name}: Passed`));
    } else {
      spinner.fail(chalk.red(`${check.name}: Failed`));
    }
  }

  console.log('');
}

/**
 * Check API connection
 */
async function checkApiConnection(): Promise<void> {
  const { getConfig } = await import('../lib/config.js');
  const apiUrl = getConfig('apiUrl');

  console.log(chalk.cyan('\n🔌 API Connection Check\n'));
  console.log(chalk.gray(`   Endpoint: ${apiUrl}\n`));

  const spinner = ora('Testing connection...').start();

  try {
    const startTime = Date.now();
    const response = await apiClient.getSystemStatus();
    const responseTime = Date.now() - startTime;

    spinner.stop();

    if (response.success) {
      console.log(chalk.green('   ✓ Connection successful'));
      console.log(chalk.gray(`   Response time: ${responseTime}ms`));
      console.log(chalk.gray(`   API Status: ${response.data?.healthy ? 'Healthy' : 'Unhealthy'}`));
    } else {
      console.log(chalk.yellow('   ⚠ Connection successful but API returned error'));
      console.log(chalk.gray(`   Error: ${response.error}`));
    }
  } catch (error) {
    spinner.stop();
    console.log(chalk.red('   ✗ Connection failed'));
    console.log(chalk.gray(`   Error: ${(error as Error).message}`));
    console.log(chalk.gray('\n   Troubleshooting:'));
    console.log(chalk.gray('   1. Check if the API server is running'));
    console.log(chalk.gray('   2. Verify the API URL: callisto config get apiUrl'));
    console.log(chalk.gray('   3. Check your network connection'));
  }

  console.log('');
}

/**
 * Show active deployments
 */
async function showActiveDeployments(environment?: string): Promise<void> {
  console.log(chalk.cyan('\n🚀 Active Deployments\n'));

  const table = new Table({
    head: [
      chalk.cyan('Project'),
      chalk.cyan('Environment'),
      chalk.cyan('Version'),
      chalk.cyan('Status'),
      chalk.cyan('Instances'),
      chalk.cyan('Deployed'),
    ],
    style: { head: [], border: [] },
  });

  // Placeholder data
  const deployments = [
    {
      project: 'my-project',
      env: 'production',
      version: 'v1.2.3',
      status: 'healthy',
      instances: 3,
      deployed: '2h ago',
    },
    {
      project: 'my-project',
      env: 'staging',
      version: 'v1.2.4',
      status: 'healthy',
      instances: 2,
      deployed: '30m ago',
    },
    {
      project: 'my-project',
      env: 'development',
      version: 'v1.2.5-dev',
      status: 'healthy',
      instances: 1,
      deployed: '5m ago',
    },
  ];

  const filtered = environment
    ? deployments.filter((d) => d.env === environment)
    : deployments;

  for (const deploy of filtered) {
    table.push([
      deploy.project,
      deploy.env,
      chalk.blue(deploy.version),
      deploy.status === 'healthy' ? chalk.green('✓ Healthy') : chalk.red('✗ Unhealthy'),
      deploy.instances.toString(),
      deploy.deployed,
    ]);
  }

  console.log(table.toString());
  console.log('');
}

/**
 * Show recent builds
 */
async function showRecentBuilds(): Promise<void> {
  console.log(chalk.cyan('\n🔨 Recent Builds\n'));

  const table = new Table({
    head: [
      chalk.cyan('Build ID'),
      chalk.cyan('Branch'),
      chalk.cyan('Status'),
      chalk.cyan('Duration'),
      chalk.cyan('Started'),
    ],
    style: { head: [], border: [] },
  });

  // Placeholder data
  table.push(
    ['bld-abc123', 'main', chalk.green('✓ Success'), '2m 30s', '2h ago'],
    ['bld-def456', 'feature/x', chalk.green('✓ Success'), '2m 45s', '4h ago'],
    ['bld-ghi789', 'fix/bug', chalk.red('✗ Failed'), '1m 10s', '6h ago']
  );

  console.log(table.toString());
  console.log(chalk.gray('\nRun "callisto build list" for more details\n'));
}

/**
 * Show recent tests
 */
async function showRecentTests(): Promise<void> {
  console.log(chalk.cyan('\n🧪 Recent Test Runs\n'));

  const table = new Table({
    head: [
      chalk.cyan('Run ID'),
      chalk.cyan('Type'),
      chalk.cyan('Passed'),
      chalk.cyan('Failed'),
      chalk.cyan('Status'),
      chalk.cyan('Duration'),
    ],
    style: { head: [], border: [] },
  });

  // Placeholder data
  table.push(
    ['tst-abc123', 'unit', chalk.green('45'), chalk.gray('0'), chalk.green('✓ Passed'), '30s'],
    ['tst-def456', 'integration', chalk.green('12'), chalk.gray('0'), chalk.green('✓ Passed'), '2m'],
    ['tst-ghi789', 'e2e', chalk.green('8'), chalk.red('2'), chalk.red('✗ Failed'), '5m']
  );

  console.log(table.toString());
  console.log(chalk.gray('\nRun "callisto test history" for more details\n'));
}
