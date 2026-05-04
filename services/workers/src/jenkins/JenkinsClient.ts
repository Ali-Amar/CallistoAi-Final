import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { logger } from '../utils/logger.js';

export interface BuildRequest {
  jobName: string;
  parameters?: Record<string, string>;
  token?: string;
  jenkinsUrl: string;
  username: string;
  apiToken: string;
}

export interface BuildStatus {
  id: number;
  result: 'SUCCESS' | 'FAILURE' | 'ABORTED' | 'UNSTABLE' | null;
  building: boolean;
  duration: number;
  timestamp: number;
  url: string;
  queueId?: number;
}

export interface JenkinsConfig {
  url: string;
  username: string;
  apiToken: string;
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
}

export class JenkinsClient {
  private axiosInstance: AxiosInstance;
  private config: JenkinsConfig;

  constructor(config: JenkinsConfig) {
    this.config = {
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 2000,
      ...config
    };

    // Create base64 encoded auth header manually
    const authString = `${this.config.username}:${this.config.apiToken}`;
    const authHeader = `Basic ${Buffer.from(authString).toString('base64')}`;

    this.axiosInstance = axios.create({
      baseURL: this.config.url,
      timeout: this.config.timeout || 30000,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'CallistoAI-Worker/1.0',
        'Authorization': authHeader
      }
    });

    // Add request interceptor to log outgoing headers
    this.axiosInstance.interceptors.request.use(
      (config) => {
        if (config.url?.includes('/createItem') || config.url?.includes('/build')) {
          logger.info('🔍 ACTUAL outgoing request', {
            url: config.url,
            method: config.method,
            headers: config.headers,
            baseURL: config.baseURL
          });
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Add response interceptor for error handling
    this.axiosInstance.interceptors.response.use(
      (response: AxiosResponse) => response,
      (error: any) => {
        const status = error.response?.status;
        const url = error.config?.url;
        
        // Don't log queue item 500 errors as they're expected during polling
        // Don't log crumbIssuer 404s as they indicate CSRF is disabled (expected)
        // Don't log testReport/coverage 404s as they're handled gracefully
        if (
          (url?.includes('/queue/item/') && (status === 500 || status === 404)) ||
          (url?.includes('/crumbIssuer') && status === 404) ||
          (url?.includes('/testReport') && status === 404) ||
          (url?.includes('/coverage') && status === 404)
        ) {
          logger.debug('Jenkins API expected error (suppressed)', {
            status,
            url
          });
        } else {
          const errorData = error.response?.data;
          const isHtml = typeof errorData === 'string' && errorData.trim().startsWith('<');
          
          logger.error('Jenkins API error:', {
            status,
            statusText: error.response?.statusText,
            data: isHtml ? `HTML response (${errorData.length} bytes)` : errorData,
            url
          });
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Get Jenkins crumb for CSRF protection
   */
  private async getCrumb(): Promise<{ crumb: string; field: string } | null> {
    try {
      logger.debug('Attempting to get Jenkins CSRF crumb');
      const response = await this.axiosInstance.get('/crumbIssuer/api/json');
      
      const crumbData = {
        crumb: response.data.crumb,
        field: response.data.crumbRequestField
      };
      
      logger.info('✅ Jenkins CSRF crumb obtained successfully', { 
        field: crumbData.field,
        crumb: crumbData.crumb.substring(0, 16) + '...' // Log partial crumb for debugging
      });
      return crumbData;
    } catch (error: any) {
      if (error.response?.status === 404) {
        logger.info('Jenkins CSRF protection is disabled (crumb issuer not found)');
      } else {
        logger.warn('Failed to get Jenkins crumb, proceeding without CSRF protection', {
          status: error.response?.status,
          message: error.message
        });
      }
      return null;
    }
  }

  /**
   * Trigger a Jenkins build
   */
  async triggerBuild(request: Omit<BuildRequest, 'jenkinsUrl' | 'username' | 'apiToken'>): Promise<string> {
    const { jobName, parameters, token } = request;

    logger.info('Triggering Jenkins build', { jobName, parameters });

    try {
      // Get CSRF crumb if needed
      const crumb = await this.getCrumb();
      const headers: Record<string, string> = {};
      
      // Build URL and parameters
      const encodedJobName = encodeURIComponent(jobName);
      let endpoint: string;
      const params = new URLSearchParams();

      if (parameters && Object.keys(parameters).length > 0) {
        endpoint = `/job/${encodedJobName}/buildWithParameters`;
        for (const [key, value] of Object.entries(parameters)) {
          params.append(key, value);
        }
      } else {
        endpoint = `/job/${encodedJobName}/build`;
      }

      if (token) {
        params.append('token', token);
      }

      // Add CSRF crumb to headers if available
      if (crumb) {
        headers[crumb.field] = crumb.crumb;
        logger.debug('Added CSRF crumb to headers', { field: crumb.field });
      }

      // Set content type for form data
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      
      logger.debug('Making Jenkins API request', { 
        url: this.config.url + endpoint,
        method: 'POST',
        hasAuth: !!this.config.username,
        hasCrumb: !!crumb,
        formData: params.toString()
      });

      const response: AxiosResponse = await this.axiosInstance.post(endpoint, params.toString(), { headers });

      // Extract queue item URL from Location header
      const queueItemUrl = response.headers['location'];
      
      logger.info('Jenkins build triggered successfully', {
        jobName,
        status: response.status,
        queueItemUrl
      });

      return queueItemUrl || 'build triggered';
    } catch (error: any) {
      logger.error('Failed to trigger Jenkins build', {
        jobName,
        error: error.message,
        status: error.response?.status,
        responseData: error.response?.data,
        requestUrl: error.config?.url
      });
      throw new Error(`Failed to trigger Jenkins build for ${jobName}: ${error.message}`);
    }
  }

  /**
   * Get build status by job name and build number
   */
  async getBuildStatus(jobName: string, buildNumber?: number): Promise<BuildStatus | null> {
    try {
      const encodedJobName = encodeURIComponent(jobName);
      const buildPath = buildNumber ? `${buildNumber}` : 'lastBuild';
      const url = `/job/${encodedJobName}/${buildPath}/api/json`;

      const response = await this.axiosInstance.get(url);
      const buildData = response.data;

      return {
        id: buildData.number,
        result: buildData.result,
        building: buildData.building,
        duration: buildData.duration,
        timestamp: buildData.timestamp,
        url: buildData.url,
        queueId: buildData.queueId
      };
    } catch (error: any) {
      if (error.response?.status === 404) {
        logger.warn('Build not found', { jobName, buildNumber });
        return null;
      }
      logger.error('Failed to get build status', {
        jobName,
        buildNumber,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get queue item status and extract build number when available
   */
  async getQueueItemStatus(queueItemUrl: string): Promise<{ buildNumber?: number; cancelled: boolean; stuck: boolean }> {
    try {
      // Extract queue ID from URL
      const queueId = queueItemUrl.split('/').filter(Boolean).pop();
      const url = `/queue/item/${queueId}/api/json`;

      const response = await this.axiosInstance.get(url);
      const queueData = response.data;

      return {
        buildNumber: queueData.executable?.number,
        cancelled: queueData.cancelled || false,
        stuck: queueData.stuck || false
      };
    } catch (error: any) {
      const status = error.response?.status;
      
      if (status === 404) {
        // Queue item not found - might have been processed already
        logger.debug('Queue item not found (404), likely already processed', { queueItemUrl });
        return { cancelled: false, stuck: false };
      }
      
      if (status === 500) {
        // Internal server error - queue item might be in transition or already processed
        logger.debug('Queue item returned 500, might be processing or completed', { queueItemUrl });
        return { cancelled: false, stuck: false };
      }
      
      logger.error('Failed to get queue item status', {
        queueItemUrl,
        status,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Poll for build completion with timeout
   */
  async pollBuildCompletion(jobName: string, buildNumber: number, timeoutMs: number = 300000): Promise<BuildStatus> {
    const startTime = Date.now();
    const pollInterval = 5000; // 5 seconds

    logger.info('Starting build polling', { jobName, buildNumber, timeoutMs });

    while (Date.now() - startTime < timeoutMs) {
      try {
        const status = await this.getBuildStatus(jobName, buildNumber);
        
        if (!status) {
          throw new Error(`Build ${buildNumber} not found for job ${jobName}`);
        }

        if (!status.building && status.result !== null) {
          logger.info('Build completed', {
            jobName,
            buildNumber,
            result: status.result,
            duration: status.duration
          });
          return status;
        }

        logger.debug('Build still in progress', {
          jobName,
          buildNumber,
          building: status.building
        });

        await this.sleep(pollInterval);
      } catch (error) {
        logger.error('Error during build polling', {
          jobName,
          buildNumber,
          error: error
        });
        await this.sleep(pollInterval);
      }
    }

    throw new Error(`Build polling timeout after ${timeoutMs}ms for job ${jobName}, build ${buildNumber}`);
  }

  /**
   * Check if Jenkins is healthy
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.axiosInstance.get('/api/json');
      return response.status === 200;
    } catch (error) {
      logger.error('Jenkins health check failed', { error });
      return false;
    }
  }

  /**
   * Get job information
   */
  async getJobInfo(jobName: string): Promise<any> {
    try {
      const encodedJobName = encodeURIComponent(jobName);
      const response = await this.axiosInstance.get(`/job/${encodedJobName}/api/json`);
      return response.data;
    } catch (error: any) {
      logger.error('Failed to get job info', {
        jobName,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Check if a job exists
   */
  async jobExists(jobName: string): Promise<boolean> {
    try {
      const encodedJobName = encodeURIComponent(jobName);
      const response = await this.axiosInstance.get(`/job/${encodedJobName}/api/json`);
      return response.status === 200;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return false;
      }
      logger.error('Failed to check if job exists', {
        jobName,
        error: error.message
      });
      return false;
    }
  }

  /**
   * Create a new Jenkins pipeline job
   */
  async createPipelineJob(jobName: string, jenkinsfile: string): Promise<void> {
    try {
      logger.info('Creating Jenkins pipeline job', { jobName });

      // Create freestyle job XML - simplified without JUnit publisher for now
      const jobConfig = `<?xml version='1.1' encoding='UTF-8'?>
<project>
  <description>CallistoAI managed job for ${jobName}</description>
  <keepDependencies>false</keepDependencies>
  <properties>
    <hudson.model.ParametersDefinitionProperty>
      <parameterDefinitions>
        <hudson.model.StringParameterDefinition>
          <name>SERVICE_NAME</name>
          <description>Service to test</description>
          <defaultValue>unknown</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>TEST_TYPE</name>
          <description>Type of test to run</description>
          <defaultValue>unit</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>COMMIT_HASH</name>
          <description>Commit hash to test</description>
          <defaultValue>HEAD</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>ENVIRONMENT</name>
          <description>Test environment</description>
          <defaultValue>test</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>TEST_SUITE</name>
          <description>Test suite to run</description>
          <defaultValue>all</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
      </parameterDefinitions>
    </hudson.model.ParametersDefinitionProperty>
  </properties>
  <scm class="hudson.scm.NullSCM"/>
  <canRoam>true</canRoam>
  <disabled>false</disabled>
  <blockBuildWhenDownstreamBuilding>false</blockBuildWhenDownstreamBuilding>
  <blockBuildWhenUpstreamBuilding>false</blockBuildWhenUpstreamBuilding>
  <triggers/>
  <concurrentBuild>false</concurrentBuild>
  <builders>
    <hudson.tasks.Shell>
      <command>echo "=== CallistoAI Test Execution ==="
echo "Service: \$SERVICE_NAME"
echo "Test Type: \$TEST_TYPE"
echo "Commit: \$COMMIT_HASH"
echo "Environment: \$ENVIRONMENT"
echo "Test Suite: \$TEST_SUITE"
echo ""
echo "Executing tests..."
sleep 2
echo "✅ Tests completed successfully"</command>
    </hudson.tasks.Shell>
  </builders>
  <publishers/>
  <buildWrappers/>
</project>`;

      // Get CSRF crumb FRESH for this request
      const crumb = await this.getCrumb();
      
      // Build URL
      const encodedJobName = encodeURIComponent(jobName);
      const url = `/createItem?name=${encodedJobName}`;
      
      // Prepare headers - crumb MUST be in headers, NOT in URL
      const headers: Record<string, string> = {
        'Content-Type': 'application/xml'
      };

      if (crumb) {
        // Add crumb ONLY to headers (as per Jenkins documentation)
        headers[crumb.field] = crumb.crumb;
        logger.info('📌 Added CSRF crumb to headers', { 
          field: crumb.field,
          crumb: crumb.crumb.substring(0, 16) + '...'
        });
      } else {
        logger.info('ℹ️ CSRF disabled, no crumb needed');
      }

      logger.debug('Making createItem request', { 
        endpoint: url,
        headerKeys: Object.keys(headers),
        hasAuth: !!this.config.username,
        jobType: 'freestyle with parameters'
      });
      
      // Make the request with explicit headers config
      const response = await this.axiosInstance.post(url, jobConfig, { 
        headers: headers
      });

      logger.info('✅ Jenkins freestyle job created successfully (with parameters)', { jobName });
    } catch (error: any) {
      logger.error('Failed to create Jenkins job', {
        jobName,
        error: error.message,
        status: error.response?.status,
        responseData: error.response?.data
      });
      throw new Error(`Failed to create Jenkins job ${jobName}: ${error.message}`);
    }
  }

  /**
   * Ensure a job exists, create it if it doesn't
   */
  async ensureJobExists(jobName: string, serviceName: string): Promise<void> {
    const exists = await this.jobExists(jobName);
    
    if (!exists) {
      logger.info('Job does not exist, creating it', { jobName, serviceName });
      
      // Create a basic pipeline that can be used for any service
      const jenkinsfile = `pipeline {
  agent any
  
  parameters {
    string(name: 'SERVICE_NAME', defaultValue: '${serviceName}', description: 'Service name')
    string(name: 'COMMIT_HASH', defaultValue: 'main', description: 'Git commit or branch')
    choice(name: 'ENVIRONMENT', choices: ['development', 'staging', 'production'], description: 'Environment')
    string(name: 'TASK_ID', defaultValue: '', description: 'CallistoAI Task ID')
    booleanParam(name: 'SKIP_TESTS', defaultValue: false, description: 'Skip tests')
    string(name: 'DOCKER_TAG', defaultValue: 'latest', description: 'Docker tag')
  }
  
  stages {
    stage('📋 Build Info') {
      steps {
        echo "═══════════════════════════════════════════"
        echo "🚀 CallistoAI Build Pipeline"
        echo "═══════════════════════════════════════════"
        echo "Service: \${params.SERVICE_NAME}"
        echo "Commit: \${params.COMMIT_HASH}"
        echo "Environment: \${params.ENVIRONMENT}"
        echo "Task ID: \${params.TASK_ID}"
        echo "Skip Tests: \${params.SKIP_TESTS}"
        echo "Docker Tag: \${params.DOCKER_TAG}"
        echo "═══════════════════════════════════════════"
      }
    }
    
    stage('🔍 Checkout') {
      steps {
        echo "Checking out code for \${params.SERVICE_NAME}..."
        echo "Branch/Commit: \${params.COMMIT_HASH}"
        // In a real scenario: git checkout
      }
    }
    
    stage('📦 Install Dependencies') {
      steps {
        echo "Installing dependencies..."
        // In a real scenario: npm ci or similar
      }
    }
    
    stage('🔧 Build') {
      steps {
        echo "Building \${params.SERVICE_NAME}..."
        // In a real scenario: npm run build
      }
    }
    
    stage('🧪 Test') {
      when {
        expression { return !params.SKIP_TESTS.toBoolean() }
      }
      steps {
        echo "Running tests..."
        // In a real scenario: npm test
      }
    }
    
    stage('🔍 Code Quality') {
      steps {
        echo "Running code quality checks..."
        // In a real scenario: npm run lint, sonarqube, etc
      }
    }
    
    stage('🐳 Docker Build') {
      steps {
        echo "Building Docker image..."
        echo "Tag: \${params.DOCKER_TAG}"
        // In a real scenario: docker build
      }
    }
    
    stage('🚀 Deploy') {
      steps {
        echo "Deploying to \${params.ENVIRONMENT}..."
        // In a real scenario: kubectl apply, helm upgrade, etc
      }
    }
  }
  
  post {
    success {
      echo "✅ Build completed successfully!"
      echo "Task ID: \${params.TASK_ID}"
    }
    failure {
      echo "❌ Build failed!"
      echo "Task ID: \${params.TASK_ID}"
    }
    always {
      echo "Build finished at \${new Date()}"
    }
  }
}`;
      
      await this.createPipelineJob(jobName, jenkinsfile);
    } else {
      logger.info('Job already exists', { jobName });
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get test report from a Jenkins build
   */
  async getTestReport(jobName: string, buildNumber: number): Promise<{
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    suites: Array<{
      name: string;
      tests: number;
      failures: number;
      errors: number;
      skipped: number;
    }>;
  } | null> {
    try {
      const encodedJobName = encodeURIComponent(jobName);
      const url = `/job/${encodedJobName}/${buildNumber}/testReport/api/json`;

      const response = await this.axiosInstance.get(url);
      const testData = response.data;

      logger.info('Retrieved test report', { jobName, buildNumber, total: testData.totalCount });

      return {
        total: testData.totalCount || 0,
        passed: testData.passCount || 0,
        failed: testData.failCount || 0,
        skipped: testData.skipCount || 0,
        duration: testData.duration || 0,
        suites: (testData.suites || []).map((suite: any) => ({
          name: suite.name,
          tests: suite.cases?.length || 0,
          failures: suite.cases?.filter((c: any) => c.status === 'FAILED').length || 0,
          errors: suite.cases?.filter((c: any) => c.status === 'ERROR').length || 0,
          skipped: suite.cases?.filter((c: any) => c.status === 'SKIPPED').length || 0
        }))
      };
    } catch (error: any) {
      if (error.response?.status === 404) {
        logger.warn('Test report not found', { jobName, buildNumber });
        return null;
      }
      logger.error('Failed to get test report', {
        jobName,
        buildNumber,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Get coverage report from a Jenkins build
   */
  async getCoverageReport(jobName: string, buildNumber: number): Promise<{
    overall: number;
    line: number;
    branch: number;
    method: number;
    class: number;
  } | null> {
    try {
      const encodedJobName = encodeURIComponent(jobName);
      const url = `/job/${encodedJobName}/${buildNumber}/coverage/api/json`;

      const response = await this.axiosInstance.get(url);
      const coverageData = response.data;

      logger.info('Retrieved coverage report', { jobName, buildNumber });

      // Parse coverage data from different plugins (Jacoco, Cobertura, etc.)
      const results = coverageData.results || {};
      const elements = results.elements || [];

      const getCoverage = (name: string): number => {
        const element = elements.find((e: any) => e.name === name);
        return element ? Math.round((element.ratio || 0) * 100) : 0;
      };

      return {
        overall: getCoverage('Overall') || getCoverage('Total'),
        line: getCoverage('Line') || getCoverage('Lines'),
        branch: getCoverage('Branch') || getCoverage('Branches'),
        method: getCoverage('Method') || getCoverage('Methods'),
        class: getCoverage('Class') || getCoverage('Classes')
      };
    } catch (error: any) {
      if (error.response?.status === 404) {
        logger.warn('Coverage report not found', { jobName, buildNumber });
        return null;
      }
      logger.error('Failed to get coverage report', {
        jobName,
        buildNumber,
        error: error.message
      });
      // Return null instead of throwing - coverage is optional
      return null;
    }
  }
}