/**
 * Web Terminal Service
 * 
 * Manages CLI sessions for web-based terminal access.
 * Supports executing CLI commands through the API.
 */

import { spawn, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';

export interface TerminalSession {
  id: string;
  createdAt: Date;
  lastActivity: Date;
  workingDirectory: string;
  isActive: boolean;
  history: CommandHistoryEntry[];
  environment: Record<string, string>;
}

export interface CommandHistoryEntry {
  id: string;
  command: string;
  args: string[];
  output: string;
  exitCode: number | null;
  startTime: Date;
  endTime?: Date;
  duration?: number;
}

export interface CommandResult {
  sessionId: string;
  commandId: string;
  output: string;
  exitCode: number | null;
  duration: number;
  error?: string;
}

export class WebTerminalService extends EventEmitter {
  private sessions: Map<string, TerminalSession> = new Map();
  private processes: Map<string, ChildProcess> = new Map();
  private cliPath: string;
  private sessionTimeout: number = 30 * 60 * 1000; // 30 minutes

  constructor() {
    super();
    // Path to CLI executable
    this.cliPath = path.resolve(process.cwd(), '../cli/dist/index.js');
    
    // Start cleanup interval
    setInterval(() => this.cleanupInactiveSessions(), 5 * 60 * 1000);
  }

  /**
   * Create a new terminal session
   */
  async createSession(options: {
    workingDirectory?: string;
  } = {}): Promise<TerminalSession> {
    const session: TerminalSession = {
      id: uuidv4(),
      createdAt: new Date(),
      lastActivity: new Date(),
      workingDirectory: options.workingDirectory || process.cwd(),
      isActive: true,
      history: [],
      environment: {}
    };

    this.sessions.set(session.id, session);
    this.emit('session:created', session);

    return session;
  }

  /**
   * Get a terminal session
   */
  getSession(sessionId: string): TerminalSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * List all active sessions
   */
  listSessions(): TerminalSession[] {
    return Array.from(this.sessions.values()).filter(s => s.isActive);
  }

  /**
   * Execute a CLI command in a session
   */
  async executeCommand(
    sessionId: string,
    command: string,
    args: string[] = []
  ): Promise<CommandResult> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    if (!session.isActive) {
      throw new Error(`Session is inactive: ${sessionId}`);
    }

    const commandId = uuidv4();
    const startTime = new Date();
    let output = '';

    const historyEntry: CommandHistoryEntry = {
      id: commandId,
      command,
      args,
      output: '',
      exitCode: null,
      startTime
    };
    session.history.push(historyEntry);

    return new Promise((resolve, reject) => {
      try {
        // Determine if this is a callisto CLI command or a general command
        const isCallistoCommand = this.isCallistoCommand(command);
        
        let proc: ChildProcess;
        if (isCallistoCommand) {
          // Execute via callisto CLI
          proc = spawn('node', [this.cliPath, command, ...args], {
            cwd: session.workingDirectory,
            env: { ...process.env, ...session.environment, FORCE_COLOR: '0' }
          });
        } else {
          // Execute general shell command (with safety restrictions)
          if (!this.isAllowedCommand(command)) {
            reject(new Error(`Command not allowed: ${command}`));
            return;
          }
          
          proc = spawn(command, args, {
            cwd: session.workingDirectory,
            shell: true,
            env: { ...process.env, ...session.environment, FORCE_COLOR: '0' }
          });
        }

        this.processes.set(commandId, proc);

        proc.stdout?.on('data', (data) => {
          const chunk = data.toString();
          output += chunk;
          this.emit('command:output', { sessionId, commandId, chunk });
        });

        proc.stderr?.on('data', (data) => {
          const chunk = data.toString();
          output += chunk;
          this.emit('command:error', { sessionId, commandId, chunk });
        });

        proc.on('close', (code) => {
          const endTime = new Date();
          const duration = endTime.getTime() - startTime.getTime();

          historyEntry.output = output;
          historyEntry.exitCode = code;
          historyEntry.endTime = endTime;
          historyEntry.duration = duration;

          session.lastActivity = new Date();
          this.processes.delete(commandId);

          const result: CommandResult = {
            sessionId,
            commandId,
            output,
            exitCode: code,
            duration
          };

          this.emit('command:complete', result);
          resolve(result);
        });

        proc.on('error', (error) => {
          historyEntry.output = error.message;
          historyEntry.exitCode = -1;
          historyEntry.endTime = new Date();
          
          this.processes.delete(commandId);
          reject(error);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Execute a Callisto CLI command
   */
  async executeCallistoCommand(
    sessionId: string,
    subcommand: string,
    args: string[] = []
  ): Promise<CommandResult> {
    return this.executeCommand(sessionId, subcommand, args);
  }

  /**
   * Get command history for a session
   */
  getCommandHistory(sessionId: string): CommandHistoryEntry[] {
    const session = this.sessions.get(sessionId);
    return session?.history || [];
  }

  /**
   * Get output from a specific command
   */
  getCommandOutput(sessionId: string, commandId: string): string | undefined {
    const session = this.sessions.get(sessionId);
    const entry = session?.history.find(h => h.id === commandId);
    return entry?.output;
  }

  /**
   * Terminate a session
   */
  async terminateSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // Kill any running processes
    for (const [cmdId, proc] of this.processes.entries()) {
      const entry = session.history.find(h => h.id === cmdId);
      if (entry) {
        proc.kill('SIGTERM');
        this.processes.delete(cmdId);
      }
    }

    session.isActive = false;
    this.emit('session:terminated', session);
  }

  setSessionEnvironment(sessionId: string, environment: Record<string, string>): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    session.environment = {
      ...session.environment,
      ...environment,
    };
    session.lastActivity = new Date();
  }

  async connectProvider(
    sessionId: string,
    provider: 'gcp' | 'aws' | 'azure' | 'other',
    credentials: Record<string, string>
  ): Promise<{ output: string; success: boolean }> {
    const env: Record<string, string> = {};

    if (provider === 'aws') {
      if (credentials.accessKeyId) env.AWS_ACCESS_KEY_ID = credentials.accessKeyId;
      if (credentials.secretAccessKey) env.AWS_SECRET_ACCESS_KEY = credentials.secretAccessKey;
      if (credentials.sessionToken) env.AWS_SESSION_TOKEN = credentials.sessionToken;
      if (credentials.region) env.AWS_DEFAULT_REGION = credentials.region;
      this.setSessionEnvironment(sessionId, env);
      const result = await this.executeCommand(sessionId, 'aws', ['sts', 'get-caller-identity']);
      return { output: result.output, success: (result.exitCode ?? 1) === 0 };
    }

    if (provider === 'gcp') {
      if (credentials.projectId) env.GOOGLE_CLOUD_PROJECT = credentials.projectId;
      if (credentials.region) env.CLOUDSDK_COMPUTE_REGION = credentials.region;
      if (credentials.zone) env.CLOUDSDK_COMPUTE_ZONE = credentials.zone;
      this.setSessionEnvironment(sessionId, env);
      const command = credentials.projectId
        ? ['config', 'set', 'project', credentials.projectId]
        : ['config', 'list'];
      const result = await this.executeCommand(sessionId, 'gcloud', command);
      return { output: result.output, success: (result.exitCode ?? 1) === 0 };
    }

    if (provider === 'azure') {
      if (credentials.subscriptionId) env.AZURE_SUBSCRIPTION_ID = credentials.subscriptionId;
      if (credentials.tenantId) env.AZURE_TENANT_ID = credentials.tenantId;
      if (credentials.clientId) env.AZURE_CLIENT_ID = credentials.clientId;
      if (credentials.clientSecret) env.AZURE_CLIENT_SECRET = credentials.clientSecret;
      this.setSessionEnvironment(sessionId, env);
      if (credentials.clientId && credentials.clientSecret && credentials.tenantId) {
        const loginResult = await this.executeCommand(sessionId, 'az', [
          'login',
          '--service-principal',
          '--username',
          credentials.clientId,
          '--password',
          credentials.clientSecret,
          '--tenant',
          credentials.tenantId,
        ]);
        return { output: loginResult.output, success: (loginResult.exitCode ?? 1) === 0 };
      }
      const result = await this.executeCommand(sessionId, 'az', ['account', 'show']);
      return { output: result.output, success: (result.exitCode ?? 1) === 0 };
    }

    this.setSessionEnvironment(sessionId, credentials);
    const echoResult = await this.executeCommand(sessionId, 'echo', ['Connected runtime context loaded into terminal session']);
    return { output: echoResult.output, success: true };
  }

  /**
   * Get available CLI commands
   */
  getAvailableCommands(): Array<{
    command: string;
    description: string;
    subcommands?: string[];
  }> {
    return [
      {
        command: 'init',
        description: 'Initialize Callisto in a project'
      },
      {
        command: 'config',
        description: 'Manage configuration',
        subcommands: ['get', 'set', 'list', 'reset']
      },
      {
        command: 'chat',
        description: 'Start AI chat session'
      },
      {
        command: 'build',
        description: 'Trigger project build',
        subcommands: ['run', 'status', 'logs']
      },
      {
        command: 'test',
        description: 'Run tests',
        subcommands: ['run', 'coverage', 'watch']
      },
      {
        command: 'deploy',
        description: 'Deploy application',
        subcommands: ['run', 'status', 'rollback']
      },
      {
        command: 'pipeline',
        description: 'Manage pipelines',
        subcommands: ['list', 'show', 'create', 'delete']
      },
      {
        command: 'status',
        description: 'Show project status'
      },
      {
        command: 'workflow',
        description: 'Execute complete workflows',
        subcommands: ['run', 'status', 'list', 'errors', 'preflight']
      }
    ];
  }

  /**
   * Get help for a specific command
   */
  async getCommandHelp(command: string): Promise<string> {
    const result = await this.executeCommand(
      await this.getOrCreateDefaultSession(),
      command,
      ['--help']
    );
    return result.output;
  }

  /**
   * Check if command is a Callisto CLI command
   */
  private isCallistoCommand(command: string): boolean {
    const callistoCommands = [
      'init', 'config', 'chat', 'build', 'test', 
      'deploy', 'pipeline', 'status', 'workflow'
    ];
    return callistoCommands.includes(command.split(' ')[0]!);
  }

  /**
   * Check if a general command is allowed
   */
  private isAllowedCommand(command: string): boolean {
    const allowedCommands = [
      'ls', 'dir', 'cat', 'type', 'pwd', 'cd',
      'echo', 'git', 'npm', 'node', 'python', 'pip',
      'docker', 'kubectl', 'curl', 'wget'
    ];
    
    const cmdName = command.split(' ')[0]!.toLowerCase();
    return allowedCommands.includes(cmdName);
  }

  /**
   * Get or create a default session
   */
  private async getOrCreateDefaultSession(): Promise<string> {
    const activeSessions = this.listSessions();
    if (activeSessions.length > 0) {
      return activeSessions[0]!.id;
    }
    const session = await this.createSession();
    return session.id;
  }

  /**
   * Clean up inactive sessions
   */
  private cleanupInactiveSessions(): void {
    const now = Date.now();
    
    for (const [id, session] of this.sessions.entries()) {
      const lastActivity = session.lastActivity.getTime();
      if (now - lastActivity > this.sessionTimeout) {
        this.terminateSession(id).catch(console.error);
        this.sessions.delete(id);
      }
    }
  }
}

// Singleton instance
let webTerminalService: WebTerminalService | null = null;

export function getWebTerminalService(): WebTerminalService {
  if (!webTerminalService) {
    webTerminalService = new WebTerminalService();
  }
  return webTerminalService;
}
