/**
 * Jenkins Service
 * Handles Jenkins API interactions for build management and cleanup
 */

import axios, { AxiosError } from 'axios';
import { logger } from '../utils/logger.js';

interface JenkinsConfig {
  url: string;
  username?: string;
  apiToken?: string;
}

class JenkinsService {
  private config: JenkinsConfig;
  private axiosInstance = axios.create();

  constructor() {
    this.config = {
      url: process.env.JENKINS_URL || 'http://localhost:8080',
      username: process.env.JENKINS_USERNAME,
      apiToken: process.env.JENKINS_API_TOKEN,
    };

    if (this.config.username && this.config.apiToken) {
      const auth = Buffer.from(`${this.config.username}:${this.config.apiToken}`).toString('base64');
      this.axiosInstance.defaults.headers.common['Authorization'] = `Basic ${auth}`;
    }

    this.axiosInstance.defaults.baseURL = this.config.url;
    this.axiosInstance.defaults.timeout = 30000;
  }

  async deleteBuild(jobName: string): Promise<void> {
    try {
      if (!this.isConfigured()) {
        logger.warn('Jenkins not configured, skipping build deletion', { jobName });
        return;
      }

      const jobPath = this.escapeJobName(jobName);
      const url = `/job/${jobPath}/doDelete`;

      await this.axiosInstance.post(url);
      logger.info('Jenkins build deleted', { jobName });
    } catch (error) {
      if (error instanceof AxiosError) {
        if (error.response?.status === 404) {
          logger.info('Jenkins build not found (already deleted?)', { jobName });
          return;
        }
      }
      logger.error('Failed to delete Jenkins build', { jobName, error });
      throw error;
    }
  }

  async disableBuild(jobName: string): Promise<void> {
    try {
      if (!this.isConfigured()) {
        logger.warn('Jenkins not configured, skipping build disable', { jobName });
        return;
      }

      const jobPath = this.escapeJobName(jobName);
      const url = `/job/${jobPath}/disable`;

      await this.axiosInstance.post(url);
      logger.info('Jenkins build disabled', { jobName });
    } catch (error) {
      if (error instanceof AxiosError && error.response?.status === 404) {
        logger.info('Jenkins build not found', { jobName });
        return;
      }
      logger.error('Failed to disable Jenkins build', { jobName, error });
      throw error;
    }
  }

  async getBuildInfo(jobName: string): Promise<any> {
    try {
      if (!this.isConfigured()) {
        logger.warn('Jenkins not configured, cannot get build info', { jobName });
        return null;
      }

      const jobPath = this.escapeJobName(jobName);
      const url = `/job/${jobPath}/api/json`;

      const response = await this.axiosInstance.get(url);
      return response.data;
    } catch (error) {
      if (error instanceof AxiosError && error.response?.status === 404) {
        logger.debug('Jenkins build not found', { jobName });
        return null;
      }
      logger.warn('Failed to get Jenkins build info', { jobName, error });
      return null;
    }
  }

  async abortBuild(jobName: string, buildNumber: number): Promise<void> {
    try {
      if (!this.isConfigured()) {
        logger.warn('Jenkins not configured, skipping build abort', { jobName, buildNumber });
        return;
      }

      const jobPath = this.escapeJobName(jobName);
      const url = `/job/${jobPath}/${buildNumber}/stop`;

      await this.axiosInstance.post(url);
      logger.info('Jenkins build aborted', { jobName, buildNumber });
    } catch (error) {
      if (error instanceof AxiosError && error.response?.status === 404) {
        logger.debug('Jenkins build not found', { jobName, buildNumber });
        return;
      }
      logger.warn('Failed to abort Jenkins build', { jobName, buildNumber, error });
    }
  }

  private escapeJobName(jobName: string): string {
    return jobName.replace(/\//g, '/job/');
  }

  private isConfigured(): boolean {
    return Boolean(this.config.url && this.config.username && this.config.apiToken);
  }
}

export const jenkinsService = new JenkinsService();
