import axios, { AxiosInstance } from 'axios';
import { logger } from '../utils/logger.js';

/**
 * Jenkins Client Wrapper for MCP Server
 * Wraps the existing JenkinsClient from workers with MCP-specific enhancements
 */

export interface JenkinsConfig {
  url: string;
  username: string;
  apiToken: string;
  timeout?: number;
}

export interface BuildTriggerResponse {
  buildUrl: string;
  buildNumber?: number;
  queueId: number;
}

export interface BuildStatus {
  id: number;
  result: 'SUCCESS' | 'FAILURE' | 'ABORTED' | 'UNSTABLE' | null;
  building: boolean;
  duration: number;
  timestamp: number;
  url: string;
  displayName: string;
  estimatedDuration: number;
}

export interface BuildLog {
  consoleOutput: string;
  hasMore: boolean;
  totalSize: number;
}

export interface JobInfo {
  name: string;
  url: string;
  buildable: boolean;
  lastBuildNumber?: number;
  lastBuildStatus?: string;
  healthReport?: Array<{ score: number; description: string }>;
}

export class JenkinsClient {
  private axiosInstance: AxiosInstance;
  private config: JenkinsConfig;

  constructor(config: JenkinsConfig) {
    this.config = {
      timeout: 30000,
      ...config
    };

    const authString = `${this.config.username}:${this.config.apiToken}`;
    const authHeader = `Basic ${Buffer.from(authString).toString('base64')}`;

    this.axiosInstance = axios.create({
      baseURL: this.config.url,
      timeout: this.config.timeout || 30000,
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
  }

  async triggerBuild(
    jobName: string,
    parameters?: Record<string, string>
  ): Promise<BuildTriggerResponse> {
    try {
      const endpoint = parameters 
        ? `/job/${jobName}/buildWithParameters`
        : `/job/${jobName}/build`;

      const response = await this.axiosInstance.post(endpoint, 
        parameters ? new URLSearchParams(parameters).toString() : undefined,
        {
          headers: {
            'Jenkins-Crumb': await this.getCrumb()
          }
        }
      );

      const queueId = this.extractQueueId(response.headers.location);
      
      logger.info(`Build triggered for job ${jobName}, queue ID: ${queueId}`);
      
      return {
        buildUrl: `${this.config.url}/job/${jobName}`,
        queueId: queueId
      };
    } catch (error: any) {
      logger.error(`Failed to trigger build for ${jobName}:`, error.message);
      throw new Error(`Jenkins build trigger failed: ${error.message}`);
    }
  }

  async getBuildStatus(jobName: string, buildNumber?: number): Promise<BuildStatus> {
    try {
      const endpoint = buildNumber
        ? `/job/${jobName}/${buildNumber}/api/json`
        : `/job/${jobName}/lastBuild/api/json`;

      const response = await this.axiosInstance.get(endpoint);
      
      return {
        id: response.data.number,
        result: response.data.result,
        building: response.data.building,
        duration: response.data.duration,
        timestamp: response.data.timestamp,
        url: response.data.url,
        displayName: response.data.displayName,
        estimatedDuration: response.data.estimatedDuration
      };
    } catch (error: any) {
      logger.error(`Failed to get build status for ${jobName}:`, error.message);
      throw new Error(`Failed to get build status: ${error.message}`);
    }
  }

  async getBuildLogs(
    jobName: string,
    buildNumber: number,
    startLine: number = 0
  ): Promise<BuildLog> {
    try {
      const response = await this.axiosInstance.get(
        `/job/${jobName}/${buildNumber}/logText/progressiveText?start=${startLine}`
      );

      return {
        consoleOutput: response.data,
        hasMore: response.headers['x-more-data'] === 'true',
        totalSize: parseInt(response.headers['x-text-size'] || '0', 10)
      };
    } catch (error: any) {
      logger.error(`Failed to get build logs for ${jobName}/${buildNumber}:`, error.message);
      throw new Error(`Failed to get build logs: ${error.message}`);
    }
  }

  async cancelBuild(jobName: string, buildNumber: number): Promise<void> {
    try {
      await this.axiosInstance.post(`/job/${jobName}/${buildNumber}/stop`, null, {
        headers: {
          'Jenkins-Crumb': await this.getCrumb()
        }
      });
      
      logger.info(`Build ${jobName}/${buildNumber} cancelled`);
    } catch (error: any) {
      logger.error(`Failed to cancel build ${jobName}/${buildNumber}:`, error.message);
      throw new Error(`Failed to cancel build: ${error.message}`);
    }
  }

  async listJobs(filter?: string): Promise<JobInfo[]> {
    try {
      const response = await this.axiosInstance.get('/api/json?tree=jobs[name,url,buildable,lastBuild[number,result],healthReport[score,description]]');
      
      let jobs = response.data.jobs;
      
      if (filter) {
        jobs = jobs.filter((job: any) => job.name.toLowerCase().includes(filter.toLowerCase()));
      }
      
      return jobs.map((job: any) => ({
        name: job.name,
        url: job.url,
        buildable: job.buildable,
        lastBuildNumber: job.lastBuild?.number,
        lastBuildStatus: job.lastBuild?.result,
        healthReport: job.healthReport
      }));
    } catch (error: any) {
      logger.error('Failed to list jobs:', error.message);
      throw new Error(`Failed to list jobs: ${error.message}`);
    }
  }

  async getJobConfig(jobName: string): Promise<string> {
    try {
      const response = await this.axiosInstance.get(`/job/${jobName}/config.xml`);
      return response.data;
    } catch (error: any) {
      logger.error(`Failed to get config for ${jobName}:`, error.message);
      throw new Error(`Failed to get job config: ${error.message}`);
    }
  }

  async getBuildHistory(jobName: string, limit: number = 10): Promise<BuildStatus[]> {
    try {
      const response = await this.axiosInstance.get(
        `/job/${jobName}/api/json?tree=builds[number,result,building,duration,timestamp,url,displayName,estimatedDuration]{0,${limit}}`
      );
      
      return response.data.builds.map((build: any) => ({
        id: build.number,
        result: build.result,
        building: build.building,
        duration: build.duration,
        timestamp: build.timestamp,
        url: build.url,
        displayName: build.displayName,
        estimatedDuration: build.estimatedDuration
      }));
    } catch (error: any) {
      logger.error(`Failed to get build history for ${jobName}:`, error.message);
      throw new Error(`Failed to get build history: ${error.message}`);
    }
  }

  private async getCrumb(): Promise<string> {
    try {
      const response = await this.axiosInstance.get('/crumbIssuer/api/json');
      return response.data.crumb;
    } catch (error) {
      return '';
    }
  }

  private extractQueueId(location: string): number {
    const match = location.match(/\/queue\/item\/(\d+)\//);
    return match && match[1] ? parseInt(match[1], 10) : 0;
  }

  async close(): Promise<void> {
    logger.info('Jenkins client closed');
  }
}

export function createJenkinsClient(config: JenkinsConfig): JenkinsClient {
  return new JenkinsClient(config);
}
