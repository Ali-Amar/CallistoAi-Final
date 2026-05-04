/**
 * Config Command
 * Manage CLI configuration
 */

import { Command } from 'commander';
import chalk from 'chalk';
import Table from 'cli-table3';
import {
  getConfig,
  setConfig,
  getAllConfig,
  resetConfig,
  displayConfig,
  ConfigKey,
} from '../lib/config.js';

export const configCommand = new Command('config')
  .description('Manage CLI configuration');

// Get a config value
configCommand
  .command('get [key]')
  .description('Get configuration value(s)')
  .action((key?: string) => {
    if (key) {
      const value = getConfig(key as ConfigKey);
      if (value !== undefined) {
        if (key === 'apiKey' && typeof value === 'string') {
          // Mask API key
          console.log(chalk.cyan(`${key}: `) + maskApiKey(value));
        } else {
          console.log(chalk.cyan(`${key}: `) + JSON.stringify(value));
        }
      } else {
        console.log(chalk.red(`Unknown config key: ${key}`));
      }
    } else {
      // Show all config
      displayConfig();
    }
  });

// Set a config value
configCommand
  .command('set <key> <value>')
  .description('Set a configuration value')
  .action((key: string, value: string) => {
    const validKeys: ConfigKey[] = [
      'apiUrl',
      'apiKey',
      'defaultEnvironment',
      'defaultPlatform',
      'autoUpdate',
      'colorOutput',
      'verbose',
    ];

    if (!validKeys.includes(key as ConfigKey)) {
      console.error(chalk.red(`Invalid config key: ${key}`));
      console.log(chalk.gray(`Valid keys: ${validKeys.join(', ')}`));
      return;
    }

    // Parse boolean values
    let parsedValue: string | boolean = value;
    if (value.toLowerCase() === 'true') {
      parsedValue = true;
    } else if (value.toLowerCase() === 'false') {
      parsedValue = false;
    }

    setConfig(key as ConfigKey, parsedValue);

    if (key === 'apiKey') {
      console.log(chalk.green(`✓ ${key} set to: ${maskApiKey(value)}`));
    } else {
      console.log(chalk.green(`✓ ${key} set to: ${value}`));
    }
  });

// List all config
configCommand
  .command('list')
  .description('List all configuration values')
  .action(() => {
    const allConfig = getAllConfig();

    console.log(chalk.cyan('\n⚙️  CLI Configuration\n'));

    const table = new Table({
      head: [chalk.cyan('Key'), chalk.cyan('Value')],
      style: { head: [], border: [] },
    });

    for (const [key, value] of Object.entries(allConfig)) {
      let displayValue: string;
      if (key === 'apiKey' && typeof value === 'string') {
        displayValue = maskApiKey(value);
      } else if (typeof value === 'boolean') {
        displayValue = value ? chalk.green('true') : chalk.gray('false');
      } else {
        displayValue = String(value);
      }
      table.push([key, displayValue]);
    }

    console.log(table.toString());
    console.log('');
  });

// Reset config
configCommand
  .command('reset')
  .description('Reset configuration to defaults')
  .option('-y, --yes', 'Skip confirmation')
  .action(async (options) => {
    if (!options.yes) {
      const inquirer = await import('inquirer');
      const { confirm } = await inquirer.default.prompt([
        {
          type: 'confirm',
          name: 'confirm',
          message: 'Reset all configuration to defaults?',
          default: false,
        },
      ]);

      if (!confirm) {
        console.log(chalk.gray('\nCancelled\n'));
        return;
      }
    }

    resetConfig();
    console.log(chalk.green('\n✓ Configuration reset to defaults\n'));
  });

// Show config path
configCommand
  .command('path')
  .description('Show configuration file path')
  .action(async () => {
    const Conf = (await import('conf')).default;
    const conf = new Conf({ projectName: 'callisto-cli' });
    console.log(chalk.cyan('\nConfig file path:'));
    console.log(`   ${conf.path}\n`);
  });

// Validate config
configCommand
  .command('validate')
  .description('Validate current configuration')
  .action(async () => {
    const { validateConfig } = await import('../lib/config.js');
    const result = validateConfig();

    console.log(chalk.cyan('\n🔍 Configuration Validation\n'));

    if (result.valid) {
      console.log(chalk.green('✓ Configuration is valid\n'));
    } else {
      console.log(chalk.yellow('⚠️  Configuration has issues:\n'));
      for (const error of result.errors) {
        console.log(chalk.yellow(`   - ${error}`));
      }
      console.log('');
    }
  });

/**
 * Mask API key for display
 */
function maskApiKey(apiKey: string): string {
  if (!apiKey) return chalk.gray('(not set)');
  if (apiKey.length <= 8) return '****';
  return apiKey.substring(0, 4) + '****' + apiKey.substring(apiKey.length - 4);
}
