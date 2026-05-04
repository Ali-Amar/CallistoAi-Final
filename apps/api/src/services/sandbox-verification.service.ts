import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { logger } from '../utils/logger.js';

const execAsync = promisify(exec);

const DEFAULT_TIMEOUT_MS = 90_000;
const MAX_TIMEOUT_MS = Number.parseInt(process.env.SANDBOX_MAX_TIMEOUT_MS || '120000', 10);
const DEFAULT_IMAGE = process.env.SANDBOX_DOCKER_IMAGE || 'node:20-alpine';
const DEFAULT_NETWORK_MODE = process.env.SANDBOX_CONTAINER_NETWORK_MODE || 'none';

const ALLOWED_COMMANDS = new Set([
  'node',
  'npm',
  'npx',
  'callisto',
  'curl',
  'wget',
  'ls',
  'pwd',
  'echo',
  'sh',
]);

export interface SandboxVerificationRequest {
  command: string;
  timeoutMs?: number;
  image?: string;
  networkMode?: 'none' | 'bridge';
  workspaceRoot?: string;
  readOnlyMount?: boolean;
  env?: Record<string, string>;
}

export interface SandboxVerificationResult {
  ok: boolean;
  command: string;
  dockerCommand: string;
  timeoutMs: number;
  durationMs: number;
  stdout: string;
  stderr: string;
}

export interface SandboxSafetySummary {
  dockerAvailable: boolean;
  isolationSmokeCheck: boolean;
  recommendedImage: string;
  networkMode: string;
  notes: string[];
}

class SandboxVerificationService {
  private trimOutput(value: string, maxLength = 8000): string {
    if (!value) {
      return '';
    }

    if (value.length <= maxLength) {
      return value;
    }

    return `${value.slice(0, maxLength)}... [truncated]`;
  }

  private quoteShell(value: string): string {
    return `"${value.replace(/"/g, '\\"')}"`;
  }

  private getWorkspaceRoot(inputRoot?: string): string {
    if (inputRoot && inputRoot.trim().length > 0) {
      return path.resolve(inputRoot);
    }

    if (process.env.CALLISTO_WORKSPACE_ROOT) {
      return path.resolve(process.env.CALLISTO_WORKSPACE_ROOT);
    }

    // Default for local apps/api runtime.
    return path.resolve(process.cwd(), '..', '..');
  }

  private normalizeTimeout(timeoutMs?: number): number {
    if (!Number.isFinite(timeoutMs)) {
      return DEFAULT_TIMEOUT_MS;
    }

    return Math.max(1_000, Math.min(timeoutMs as number, MAX_TIMEOUT_MS));
  }

  private normalizeCommand(command: string): string {
    const trimmed = command.trim();
    if (trimmed.startsWith('callisto ')) {
      const args = trimmed.slice('callisto '.length);
      return `node /workspace/apps/cli/dist/index.js ${args}`;
    }

    if (trimmed === 'callisto') {
      return 'node /workspace/apps/cli/dist/index.js --help';
    }

    return trimmed;
  }

  private validateCommand(command: string): void {
    const firstToken = command.trim().split(/\s+/)[0]?.toLowerCase();

    if (!firstToken || !ALLOWED_COMMANDS.has(firstToken)) {
      throw new Error(`Sandbox command is not allowed: ${firstToken || 'empty-command'}`);
    }
  }

  private buildDockerRunCommand(request: SandboxVerificationRequest): {
    command: string;
    dockerCommand: string;
    timeoutMs: number;
  } {
    const timeoutMs = this.normalizeTimeout(request.timeoutMs);
    const command = this.normalizeCommand(request.command);
    this.validateCommand(command);

    const image = request.image || DEFAULT_IMAGE;
    const networkMode = request.networkMode || (DEFAULT_NETWORK_MODE === 'bridge' ? 'bridge' : 'none');
    const workspaceRoot = this.getWorkspaceRoot(request.workspaceRoot);
    const readOnlyMount = request.readOnlyMount !== false;

    const mountMode = readOnlyMount ? 'ro' : 'rw';
    const mountArg = `-v ${this.quoteShell(`${workspaceRoot}:/workspace:${mountMode}`)}`;

    const envVars: Record<string, string> = {
      CALLISTO_API_URL: process.env.SANDBOX_CALLISTO_API_URL || 'http://host.docker.internal:3000',
      ...request.env,
    };

    const envArgs = Object.entries(envVars)
      .filter(([, value]) => typeof value === 'string' && value.length > 0)
      .map(([key, value]) => `-e ${this.quoteShell(`${key}=${value}`)}`)
      .join(' ');

    const dockerCommand = [
      'docker run --rm',
      `--network ${networkMode}`,
      '--cpus 1',
      '--memory 512m',
      '--pids-limit 256',
      '--read-only',
      '--tmpfs /tmp:rw,noexec,nosuid,size=64m',
      '--tmpfs /home:rw,nosuid,size=64m',
      mountArg,
      '-w /workspace',
      envArgs,
      image,
      `sh -lc ${this.quoteShell(command)}`,
    ]
      .filter(Boolean)
      .join(' ');

    return { command, dockerCommand, timeoutMs };
  }

  async verify(request: SandboxVerificationRequest): Promise<SandboxVerificationResult> {
    const start = Date.now();
    const build = this.buildDockerRunCommand(request);

    logger.info('Executing sandbox verification command', {
      command: build.command,
      timeoutMs: build.timeoutMs,
      image: request.image || DEFAULT_IMAGE,
    });

    const { stdout, stderr } = await execAsync(build.dockerCommand, {
      timeout: build.timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
      env: process.env,
    });

    return {
      ok: true,
      command: build.command,
      dockerCommand: build.dockerCommand,
      timeoutMs: build.timeoutMs,
      durationMs: Date.now() - start,
      stdout: this.trimOutput(stdout),
      stderr: this.trimOutput(stderr),
    };
  }

  async runSafetyCheck(): Promise<SandboxSafetySummary> {
    const notes: string[] = [];

    let dockerAvailable = false;
    try {
      await execAsync('docker --version', { timeout: 15_000, maxBuffer: 1024 * 1024 });
      dockerAvailable = true;
      notes.push('Docker CLI detected');
    } catch (error) {
      notes.push('Docker CLI is not available in current runtime');
      logger.warn('Docker CLI not available for sandbox safety check', { error });
    }

    let isolationSmokeCheck = false;
    if (dockerAvailable) {
      try {
        const smokeCommand = [
          'docker run --rm',
          '--network none',
          '--cpus 0.25',
          '--memory 128m',
          '--pids-limit 64',
          '--read-only',
          '--tmpfs /tmp:rw,noexec,nosuid,size=16m',
          `${DEFAULT_IMAGE}`,
          `sh -lc ${this.quoteShell('echo sandbox-ok')}`,
        ].join(' ');

        await execAsync(smokeCommand, { timeout: 20_000, maxBuffer: 1024 * 1024, env: process.env });
        isolationSmokeCheck = true;
        notes.push('Isolated no-network container smoke check passed');
      } catch (error) {
        notes.push('Isolated container smoke check failed');
        logger.warn('Sandbox isolation smoke check failed', { error });
      }
    }

    return {
      dockerAvailable,
      isolationSmokeCheck,
      recommendedImage: DEFAULT_IMAGE,
      networkMode: DEFAULT_NETWORK_MODE,
      notes,
    };
  }
}

export const sandboxVerificationService = new SandboxVerificationService();
