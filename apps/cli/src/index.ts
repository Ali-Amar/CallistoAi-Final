/**
 * CallistoAI CLI
 * Main entry point for the command-line interface
 */

import { Command } from 'commander';
import chalk from 'chalk';
import figlet from 'figlet';
import boxen from 'boxen';
import { chatCommand } from './commands/chat.js';
import { buildCommand } from './commands/build.js';
import { testCommand } from './commands/test.js';
import { deployCommand } from './commands/deploy.js';
import { initCommand } from './commands/init.js';
import { configCommand } from './commands/config.js';
import { pipelineCommand } from './commands/pipeline.js';
import { statusCommand } from './commands/status.js';
import { workflowCommand } from './commands/workflow.js';
import { sandboxCommand } from './commands/sandbox.js';
import { loadConfig } from './lib/config.js';

const VERSION = '1.0.0';

// Display banner
function showBanner(): void {
  console.log(
    chalk.cyan(
      figlet.textSync('CallistoAI', {
        font: 'Standard',
        horizontalLayout: 'default',
      })
    )
  );
  console.log(
    boxen(
      chalk.white('AI-Powered DevOps Platform') +
        '\n' +
        chalk.gray('Build • Test • Deploy with Intelligence'),
      {
        padding: 1,
        margin: 0,
        borderStyle: 'round',
        borderColor: 'cyan',
      }
    )
  );
  console.log();
}

// Create the main program
const program = new Command();

program
  .name('callisto')
  .version(VERSION)
  .description('CallistoAI CLI - AI-powered DevOps from your terminal')
  .hook('preAction', () => {
    // Load configuration before any command
    loadConfig();
  });

// Register commands
program.addCommand(initCommand);
program.addCommand(configCommand);
program.addCommand(chatCommand);
program.addCommand(buildCommand);
program.addCommand(testCommand);
program.addCommand(deployCommand);
program.addCommand(pipelineCommand);
program.addCommand(statusCommand);
program.addCommand(workflowCommand);
program.addCommand(sandboxCommand);

// Show banner for interactive commands
const args = process.argv.slice(2);
if (args.length === 0 || args[0] === 'chat' || args[0] === '--help' || args[0] === '-h') {
  showBanner();
}

// Parse and run
program.parse(process.argv);

// Show help if no command provided
if (args.length === 0) {
  program.outputHelp();
}

export { program };
