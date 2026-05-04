/**
 * Chat Command
 * Interactive chat with CallistoAI
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import WebSocket from 'ws';
import { getConfig } from '../lib/config.js';
import { apiClient } from '../lib/api-client.js';

interface ChatSession {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  context?: string;
}

export const chatCommand = new Command('chat')
  .description('Start an interactive chat session with CallistoAI')
  .option('-m, --message <message>', 'Send a single message (non-interactive)')
  .option('-c, --context <context>', 'Provide context for the conversation')
  .option('-s, --stream', 'Enable streaming responses', true)
  .option('--no-stream', 'Disable streaming responses')
  .option('-w, --websocket', 'Use WebSocket for real-time chat')
  .action(async (options) => {
    if (options.message) {
      // Single message mode
      await sendSingleMessage(options.message, options.context, options.stream);
    } else if (options.websocket) {
      // WebSocket mode
      await startWebSocketChat(options.context);
    } else {
      // Interactive mode
      await startInteractiveChat(options.context, options.stream);
    }
  });

/**
 * Send a single message and exit
 */
async function sendSingleMessage(
  message: string,
  context?: string,
  stream?: boolean
): Promise<void> {
  const spinner = ora('Thinking...').start();

  try {
    if (stream) {
      spinner.stop();
      process.stdout.write(chalk.cyan('🤖 Callisto: '));

      const streamResponse = await apiClient.streamChat(
        message,
        (chunk) => {
          process.stdout.write(chunk);
        },
        context
      );
      
      if (!streamResponse.success) {
        console.error(chalk.red(`\n❌ ${streamResponse.error || 'Unknown error'}`));
        console.error(chalk.gray(`Tip: Make sure the API is running at ${getConfig('apiUrl')}`));
        process.exit(1);
      }
      console.log('\n');
    } else {
      const response = await apiClient.sendChatMessage(message, context);

      spinner.stop();

      if (response.success && response.data) {
        console.log(chalk.cyan('🤖 Callisto: ') + response.data.content);
      } else {
        console.error(chalk.red(`❌ ${response.error || 'Unknown error'}`));
        console.error(chalk.gray(`Tip: Make sure the API is running at ${getConfig('apiUrl')}`));
        process.exit(1);
      }
    }
  } catch (error) {
    spinner.stop();
    const errorMsg = (error as Error).message;
    console.error(chalk.red(`❌ ${errorMsg}`));
    console.error(chalk.gray(`Tip: Make sure the API is running at ${getConfig('apiUrl')}`));
    process.exit(1);
  }
}

/**
 * Start interactive chat session
 */
async function startInteractiveChat(context?: string, stream?: boolean): Promise<void> {
  const session: ChatSession = {
    messages: [],
    context,
  };

  console.log(chalk.cyan('\n🤖 Welcome to CallistoAI Chat!'));
  console.log(chalk.gray('   Type your message and press Enter to chat.'));
  console.log(chalk.gray('   Commands: /help, /clear, /context, /history, /exit\n'));

  let running = true;

  while (running) {
    const { input } = await inquirer.prompt<{ input: string }>([
      {
        type: 'input',
        name: 'input',
        message: chalk.green('You:'),
        prefix: '',
      },
    ]);

    const trimmedInput = input.trim();

    if (!trimmedInput) {
      continue;
    }

    // Handle commands
    if (trimmedInput.startsWith('/')) {
      running = await handleCommand(trimmedInput, session);
      continue;
    }

    // Send message
    const spinner = ora('Thinking...').start();

    try {
      session.messages.push({ role: 'user', content: trimmedInput });

      if (stream) {
        spinner.stop();
        process.stdout.write(chalk.cyan('🤖 Callisto: '));

        let assistantMessage = '';
        await apiClient.streamChat(
          trimmedInput,
          (chunk) => {
            process.stdout.write(chunk);
            assistantMessage += chunk;
          },
          session.context
        );
        console.log('\n');

        session.messages.push({ role: 'assistant', content: assistantMessage });
      } else {
        const response = await apiClient.sendChatMessage(trimmedInput, session.context);

        spinner.stop();

        if (response.success && response.data) {
          console.log(chalk.cyan('🤖 Callisto: ') + response.data.content + '\n');
          session.messages.push({ role: 'assistant', content: response.data.content });
        } else {
          const errorMsg = response.error || 'Unknown error';
          console.error(chalk.red(`❌ ${errorMsg}\n`));
          console.error(chalk.gray(`Tip: Make sure the API is running at ${getConfig('apiUrl')}\n`));
        }
      }
    } catch (error) {
      spinner.stop();
      const errorMsg = (error as Error).message;
      console.error(chalk.red(`❌ ${errorMsg}\n`));
      console.error(chalk.gray(`Tip: Make sure the API is running at ${getConfig('apiUrl')}\n`));
    }
  }

  console.log(chalk.cyan('\n👋 Goodbye!\n'));
}

/**
 * Handle chat commands
 */
async function handleCommand(command: string, session: ChatSession): Promise<boolean> {
  const [cmd, ...args] = command.slice(1).split(' ');

  switch (cmd.toLowerCase()) {
    case 'help':
      console.log(chalk.cyan('\n📖 Available Commands:'));
      console.log('   /help     - Show this help message');
      console.log('   /clear    - Clear chat history');
      console.log('   /context  - Set/view conversation context');
      console.log('   /history  - Show chat history');
      console.log('   /save     - Save conversation to file');
      console.log('   /build    - Quick: trigger a build');
      console.log('   /test     - Quick: run tests');
      console.log('   /deploy   - Quick: trigger deployment');
      console.log('   /status   - Quick: check system status');
      console.log('   /exit     - Exit chat\n');
      break;

    case 'clear':
      session.messages = [];
      console.log(chalk.green('\n✓ Chat history cleared\n'));
      break;

    case 'context':
      if (args.length > 0) {
        session.context = args.join(' ');
        console.log(chalk.green(`\n✓ Context set: ${session.context}\n`));
      } else {
        console.log(
          chalk.cyan('\nCurrent context: ') + (session.context || chalk.gray('(none)')) + '\n'
        );
      }
      break;

    case 'history':
      if (session.messages.length === 0) {
        console.log(chalk.gray('\nNo chat history\n'));
      } else {
        console.log(chalk.cyan('\n📜 Chat History:\n'));
        for (const msg of session.messages) {
          const prefix = msg.role === 'user' ? chalk.green('You: ') : chalk.cyan('Callisto: ');
          console.log(prefix + msg.content.substring(0, 100) + (msg.content.length > 100 ? '...' : ''));
        }
        console.log('');
      }
      break;

    case 'save':
      const filename = args[0] || `callisto-chat-${Date.now()}.json`;
      try {
        const fs = await import('fs');
        fs.writeFileSync(filename, JSON.stringify(session.messages, null, 2));
        console.log(chalk.green(`\n✓ Conversation saved to ${filename}\n`));
      } catch (error) {
        console.error(chalk.red(`\nError saving: ${(error as Error).message}\n`));
      }
      break;

    case 'build':
      console.log(chalk.yellow('\n🔨 Triggering build...'));
      console.log(chalk.gray('   Use "callisto build" for more options\n'));
      break;

    case 'test':
      console.log(chalk.yellow('\n🧪 Running tests...'));
      console.log(chalk.gray('   Use "callisto test" for more options\n'));
      break;

    case 'deploy':
      console.log(chalk.yellow('\n🚀 Triggering deployment...'));
      console.log(chalk.gray('   Use "callisto deploy" for more options\n'));
      break;

    case 'status':
      const spinner = ora('Checking status...').start();
      try {
        const response = await apiClient.getSystemStatus();
        spinner.stop();
        if (response.success && response.data) {
          console.log(
            chalk.green('\n✓ System is ') +
              (response.data.healthy ? chalk.green('healthy') : chalk.red('unhealthy')) +
              '\n'
          );
        } else {
          console.log(chalk.red('\n✗ Could not get status\n'));
        }
      } catch {
        spinner.stop();
        console.log(chalk.red('\n✗ Could not connect to server\n'));
      }
      break;

    case 'exit':
    case 'quit':
    case 'q':
      return false;

    default:
      console.log(chalk.red(`\nUnknown command: ${cmd}`));
      console.log(chalk.gray('Type /help for available commands\n'));
  }

  return true;
}

/**
 * Start WebSocket chat session
 */
async function startWebSocketChat(context?: string): Promise<void> {
  const apiUrl = getConfig('apiUrl') as string;
  const wsUrl = apiUrl.replace(/^http/, 'ws') + '/ws/chat';

  console.log(chalk.cyan('\n🔌 Connecting to CallistoAI...'));

  return new Promise((resolve) => {
    const ws = new WebSocket(wsUrl);

    ws.on('open', () => {
      console.log(chalk.green('✓ Connected!\n'));
      console.log(chalk.gray('Type your message and press Enter. Use /exit to quit.\n'));

      // Start reading input
      readInput(ws, context);
    });

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        if (message.type === 'response') {
          process.stdout.write(message.content);
        } else if (message.type === 'end') {
          console.log('\n');
        } else if (message.type === 'error') {
          console.error(chalk.red('\nError: ') + message.content + '\n');
        }
      } catch {
        process.stdout.write(data.toString());
      }
    });

    ws.on('close', () => {
      console.log(chalk.gray('\nDisconnected from server\n'));
      resolve();
    });

    ws.on('error', (error) => {
      console.error(chalk.red('\nWebSocket error: ') + error.message + '\n');
      resolve();
    });
  });
}

/**
 * Read input for WebSocket chat
 */
async function readInput(ws: WebSocket, context?: string): Promise<void> {
  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const prompt = (): void => {
    rl.question(chalk.green('You: '), (input) => {
      const trimmedInput = input.trim();

      if (trimmedInput === '/exit' || trimmedInput === '/quit') {
        rl.close();
        ws.close();
        return;
      }

      if (trimmedInput) {
        ws.send(
          JSON.stringify({
            type: 'message',
            content: trimmedInput,
            context,
          })
        );
        process.stdout.write(chalk.cyan('🤖 Callisto: '));
      }

      prompt();
    });
  };

  prompt();
}
