/**
 * MCP Client Service
 * Provides programmatic access to MCP server tools for API and Workers services
 * Uses child process stdio communication with the MCP server
 */

import { spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { logger } from '../utils/logger.js';

export interface MCPToolResult {
  success: boolean;
  data?: any;
  error?: string;
}

export interface BuildCacheStatus {
  isCached: boolean;
  lastBuildTime?: number;
  status?: string;
}

export interface DependencyInfo {
  service: string;
  dependencies: string[];
  dependents: string[];
}

export class MCPClient {
  private serverProcess: ChildProcess | null = null;
  private serverPath: string;
  private initialized: boolean = false;
  private requestTimeoutMs: number;
  private pendingRequests: Map<string, { resolve: Function; reject: Function; timeout: NodeJS.Timeout }> = new Map();
  private requestId: number = 0;
  private stdoutBuffer: string = '';

  constructor(serverPath?: string) {
    const defaultServerPath = fileURLToPath(new URL('../../../../services/mcp-server/dist/index.js', import.meta.url));
    this.serverPath = serverPath || defaultServerPath;
    this.requestTimeoutMs = Number(process.env.MCP_TOOL_TIMEOUT_MS || 120000);
  }

  /**
   * Initialize the MCP server connection
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      const sourceServerPath = fileURLToPath(new URL('../../../../services/mcp-server/src/index.ts', import.meta.url));
      const hasBuiltServer = fs.existsSync(this.serverPath);
      const command = hasBuiltServer ? 'node' : 'tsx';
      const args = hasBuiltServer ? [this.serverPath] : [sourceServerPath];

      // Start the MCP server as a child process
      this.serverProcess = spawn(command, args, {
        env: {
          ...process.env,
          JENKINS_URL: 'http://localhost:8080',
          JENKINS_USERNAME: 'admin',
          JENKINS_API_TOKEN: '11ef7831fd5e56dd02f010ac23e5c3f608',
          NEO4J_URI: 'bolt://localhost:7687',
          NEO4J_USERNAME: 'neo4j',
          NEO4J_PASSWORD: 'callistoai123',
          KAFKA_BROKERS: 'localhost:9092',
          REDIS_HOST: 'localhost',
          REDIS_PORT: '6379'
        }
      });

      logger.info('Launching MCP server process', {
        command,
        args,
        serverPath: this.serverPath,
        sourceServerPath,
      });

      // Handle server output
      this.serverProcess.stdout?.on('data', (data) => {
        this.stdoutBuffer += data.toString();

        let newlineIndex = this.stdoutBuffer.indexOf('\n');
        while (newlineIndex >= 0) {
          const rawMessage = this.stdoutBuffer.slice(0, newlineIndex).trim();
          this.stdoutBuffer = this.stdoutBuffer.slice(newlineIndex + 1);

          if (rawMessage) {
            try {
              const message = JSON.parse(rawMessage);
              this.handleServerResponse(message);
            } catch (e) {
              logger.warn('Ignored non-JSON MCP stdout chunk', { rawMessage: rawMessage.slice(0, 120) });
            }
          }

          newlineIndex = this.stdoutBuffer.indexOf('\n');
        }
      });

      this.serverProcess.stderr?.on('data', (data) => {
        const message = data.toString();
        // Only log actual errors/warnings from MCP, not info/debug logs
        // MCP server logs info messages to stderr by design, but we don't want to treat them as warnings
        if (message.includes('[error]') || message.includes('[warn]')) {
          logger.warn(`MCP Server: ${message.trim()}`);
        }
        // Silently ignore info and debug logs from MCP server
      });

      this.serverProcess.on('error', (error) => {
        logger.error('MCP Server process error:', error);
        this.initialized = false;
      });

      this.serverProcess.on('exit', (code, signal) => {
        logger.warn('MCP Server process exited', { code, signal });
        this.initialized = false;
      });

      this.serverProcess.on('close', (code, signal) => {
        logger.warn('MCP Server process closed', { code, signal });
        this.initialized = false;
      });

      this.initialized = true;
      logger.info('MCP Client initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize MCP Client:', error);
      throw error;
    }
  }

  /**
   * Handle responses from MCP server
   */
  private handleServerResponse(message: any): void {
    const { id, result, error } = message;
    const pending = this.pendingRequests.get(id);
    
    if (pending) {
      clearTimeout(pending.timeout);
      this.pendingRequests.delete(id);
      
      if (error) {
        pending.reject(new Error(error));
      } else {
        pending.resolve(result);
      }
    }
  }

  /**
   * Call a tool on the MCP server
   */
  private async callTool(toolName: string, args: any): Promise<any> {
    if (!this.initialized) {
      await this.initialize();
    }

    const requestId = `req-${++this.requestId}`;
    
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(requestId);
        logger.warn('MCP tool request timed out', {
          toolName,
          requestId,
          timeoutMs: this.requestTimeoutMs,
        });
        reject(new Error(`MCP tool call timeout: ${toolName}`));
      }, this.requestTimeoutMs);

      this.pendingRequests.set(requestId, { resolve, reject, timeout });

      // Send request to MCP server
      const request = {
        jsonrpc: '2.0',
        id: requestId,
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args
        }
      };

      this.serverProcess?.stdin?.write(JSON.stringify(request) + '\n');
    });
  }

  /**
   * Check if a build is cached in Redis
   */
  async checkBuildCache(serviceName: string, commitHash: string): Promise<BuildCacheStatus> {
    try {
      const result = await this.callTool('check_build_cache', {
        serviceName,
        commitHash
      });

      return {
        isCached: result.cached || false,
        lastBuildTime: result.lastBuildTime,
        status: result.status
      };
    } catch (error) {
      logger.warn(`Failed to check build cache: ${error}`);
      return { isCached: false };
    }
  }

  /**
   * Query dependency graph for a service
   */
  async queryDependencies(serviceName: string): Promise<DependencyInfo> {
    try {
      const result = await this.callTool('query_dependency_graph', {
        service: serviceName
      });

      return {
        service: serviceName,
        dependencies: result.dependencies || [],
        dependents: result.dependents || []
      };
    } catch (error) {
      logger.warn(`Failed to query dependencies: ${error}`);
      return { service: serviceName, dependencies: [], dependents: [] };
    }
  }

  /**
   * Store build result in knowledge graph
   */
  async storeBuildResult(taskId: string, serviceName: string, result: any): Promise<void> {
    try {
      await this.callTool('store_build_result', {
        service: serviceName,
        buildNumber: result.buildNumber || 0,
        status: result.result === 'SUCCESS' ? 'success' : result.result === 'FAILURE' ? 'failure' : 'unstable',
        duration: result.duration || 0,
        branch: result.branch || 'main',
        commit: result.commitHash || 'HEAD',
        errorMessage: result.result === 'SUCCESS' ? undefined : result.errorMessage
      });
      logger.info(`Stored build result in knowledge graph: ${taskId}`);
    } catch (error) {
      logger.warn(`Failed to store build result: ${error}`);
    }
  }

  /**
   * Get build instructions from knowledge graph
   */
  async getBuildInstructions(serviceName: string, task: string = 'build'): Promise<string> {
    try {
      const result = await this.callTool('get_build_instructions', {
        service: serviceName,
        task: task || 'build'
      });
      return result.instructions || '';
    } catch (error) {
      logger.warn(`Failed to get build instructions: ${error}`);
      return '';
    }
  }

  /**
   * Publish build event to Kafka
   */
  async publishBuildEvent(event: any): Promise<void> {
    void this.callTool('publish_build_task', {
      taskId: event.taskId,
      service: event.serviceName,
      branch: event.branch || 'main',
      environment: event.environment || 'development',
      parameters: event.parameters || {}
    })
      .then(() => {
        logger.info(`Published build event: ${event.taskId}`);
      })
      .catch((error) => {
        logger.warn(`Failed to publish build event: ${error}`);
      });
  }

  /**
   * Get service metadata from knowledge graph
   */
  async getServiceMetadata(serviceName: string): Promise<Record<string, any>> {
    try {
      const result = await this.callTool('get_service_metadata', {
        service: serviceName
      });
      return result || {};
    } catch (error) {
      logger.warn(`Failed to get service metadata: ${error}`);
      return {};
    }
  }

  /**
   * Trigger Jenkins build
   */
  async triggerJenkinsBuild(service: string, branch: string, environment: string): Promise<any> {
    try {
      const result = await this.callTool('trigger_build', {
        service,
        branch,
        environment
      });
      return result;
    } catch (error) {
      logger.error(`Failed to trigger Jenkins build: ${error}`);
      throw error;
    }
  }

  /**
   * Get Jenkins job status
   */
  async getJobStatus(jobName: string): Promise<any> {
    try {
      const result = await this.callTool('get_build_status', {
        jobName
      });
      return result;
    } catch (error) {
      logger.warn(`Failed to get job status: ${error}`);
      return { status: 'unknown' };
    }
  }

  /**
   * Cleanup and close MCP server
   */
  async shutdown(): Promise<void> {
    if (this.serverProcess) {
      this.serverProcess.kill();
      this.initialized = false;
      logger.info('MCP Client shutdown complete');
    }
  }
}

// Singleton instance
let mcpClientInstance: MCPClient | null = null;

export function getMCPClient(): MCPClient {
  if (!mcpClientInstance) {
    mcpClientInstance = new MCPClient();
  }
  return mcpClientInstance;
}

export default MCPClient;
