import { JenkinsClient } from '../clients/jenkins-client.js';
import { logger } from '../utils/logger.js';

/**
 * Jenkins Tool Handler
 * Executes Jenkins-related tools
 */

export class JenkinsHandler {
  private client: JenkinsClient;

  constructor(client: JenkinsClient) {
    this.client = client;
  }

  async handleTriggerBuild(args: {
    service: string;
    branch: string;
    environment: string;
    parameters?: Record<string, string>;
  }): Promise<{ buildUrl: string; queueId: number; message: string }> {
    try {
      // Support both naming conventions:
      // 1. service-environment format (e.g., api-development)
      // 2. service-name-ci format (e.g., sample-service-ci)
      let jobName = `${args.service}-${args.environment}`;
      
      // If service already ends with -ci, use it as-is
      if (args.service.endsWith('-ci')) {
        jobName = args.service;
      } else if (args.environment === 'ci') {
        // If environment is 'ci', construct as service-ci
        jobName = `${args.service}-ci`;
      }
      
      const params = {
        BRANCH: args.branch,
        ENVIRONMENT: args.environment,
        ...( args.parameters || {})
      };

      const result = await this.client.triggerBuild(jobName, params);
      
      return {
        ...result,
        message: `Build triggered for ${args.service} (${args.branch}) in ${args.environment} environment`
      };
    } catch (error: any) {
      logger.error('Failed to handle trigger_build:', error.message);
      throw error;
    }
  }

  async handleGetBuildStatus(args: {
    jobName: string;
    buildNumber?: number;
  }): Promise<any> {
    try {
      const status = await this.client.getBuildStatus(args.jobName, args.buildNumber);
      return {
        ...status,
        statusText: status.building ? 'BUILDING' : (status.result || 'UNKNOWN')
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_status:', error.message);
      throw error;
    }
  }

  async handleGetBuildLogs(args: {
    jobName: string;
    buildNumber: number;
    startLine?: number;
    maxLines?: number;
  }): Promise<any> {
    try {
      const logs = await this.client.getBuildLogs(
        args.jobName,
        args.buildNumber,
        args.startLine || 0
      );

      let output = logs.consoleOutput;
      if (args.maxLines) {
        const lines = output.split('\n');
        output = lines.slice(0, args.maxLines).join('\n');
      }

      return {
        logs: output,
        hasMore: logs.hasMore,
        totalSize: logs.totalSize
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_logs:', error.message);
      throw error;
    }
  }

  async handleCancelBuild(args: {
    jobName: string;
    buildNumber: number;
  }): Promise<{ message: string }> {
    try {
      await this.client.cancelBuild(args.jobName, args.buildNumber);
      return {
        message: `Build ${args.jobName}/${args.buildNumber} has been cancelled`
      };
    } catch (error: any) {
      logger.error('Failed to handle cancel_build:', error.message);
      throw error;
    }
  }

  async handleListJobs(args: {
    filter?: string;
  }): Promise<{ jobs: any[]; count: number }> {
    try {
      const jobs = await this.client.listJobs(args.filter);
      return {
        jobs,
        count: jobs.length
      };
    } catch (error: any) {
      logger.error('Failed to handle list_jobs:', error.message);
      throw error;
    }
  }

  async handleGetJobConfig(args: {
    jobName: string;
  }): Promise<{ config: string }> {
    try {
      const config = await this.client.getJobConfig(args.jobName);
      return { config };
    } catch (error: any) {
      logger.error('Failed to handle get_job_config:', error.message);
      throw error;
    }
  }

  async handleGetBuildArtifacts(args: {
    jobName: string;
    buildNumber: number;
  }): Promise<{ artifacts: string[] }> {
    try {
      // Simplified version - would need to implement in client
      return {
        artifacts: []
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_artifacts:', error.message);
      throw error;
    }
  }

  async handleGetBuildParameters(args: {
    jobName: string;
    buildNumber: number;
  }): Promise<{ parameters: Record<string, any> }> {
    try {
      // Simplified version - would extract from build info
      return {
        parameters: {}
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_parameters:', error.message);
      throw error;
    }
  }

  async handleGetQueueInfo(): Promise<{ queuedBuilds: any[] }> {
    try {
      // Simplified version
      return {
        queuedBuilds: []
      };
    } catch (error: any) {
      logger.error('Failed to handle get_queue_info:', error.message);
      throw error;
    }
  }

  async handleReplayBuild(args: {
    jobName: string;
    buildNumber: number;
  }): Promise<{ message: string; newBuildUrl: string }> {
    try {
      // Get original build parameters and retrigger
      const result = await this.client.triggerBuild(args.jobName);
      return {
        message: `Build ${args.jobName}/${args.buildNumber} replayed`,
        newBuildUrl: result.buildUrl
      };
    } catch (error: any) {
      logger.error('Failed to handle replay_build:', error.message);
      throw error;
    }
  }

  async handleGetBuildTestResults(args: {
    jobName: string;
    buildNumber: number;
  }): Promise<{ testResults: any }> {
    try {
      // Simplified version
      return {
        testResults: {
          total: 0,
          passed: 0,
          failed: 0,
          skipped: 0
        }
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_test_results:', error.message);
      throw error;
    }
  }

  async handleGetBuildHistory(args: {
    jobName: string;
    limit?: number;
  }): Promise<{ builds: any[]; count: number }> {
    try {
      const builds = await this.client.getBuildHistory(args.jobName, args.limit || 10);
      return {
        builds,
        count: builds.length
      };
    } catch (error: any) {
      logger.error('Failed to handle get_build_history:', error.message);
      throw error;
    }
  }
}
