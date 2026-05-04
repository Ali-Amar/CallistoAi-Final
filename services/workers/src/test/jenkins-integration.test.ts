#!/usr/bin/env node

/**
 * Jenkins Integration Test
 * Tests Jenkins API connectivity, job creation, and build triggering
 * Uses the sample-service project located at E:\CallistoAI-projects\Callisto-MVP\sample-service
 */

import axios, { AxiosInstance } from 'axios';
import { Kafka, Producer, Consumer } from 'kafkajs';
import { logger } from '../utils/logger.js';

interface JenkinsTestConfig {
  jenkinsUrl: string;
  username: string;
  apiToken: string;
  jobName: string;
  sampleServicePath: string;
}

interface TestResult {
  name: string;
  success: boolean;
  message: string;
  duration: number;
  error?: any;
}

class JenkinsIntegrationTest {
  private config: JenkinsTestConfig;
  private axiosInstance: AxiosInstance;
  private kafka: Kafka;
  private producer?: Producer;
  private consumer?: Consumer;
  private results: TestResult[] = [];

  constructor() {
    // Load configuration from environment or use defaults
    this.config = {
      jenkinsUrl: process.env.JENKINS_URL || 'http://localhost:8080',
      username: process.env.JENKINS_USERNAME || 'admin',
      apiToken: process.env.JENKINS_API_TOKEN || '',
      jobName: 'callisto-sample-service-pipeline',
      sampleServicePath: 'E:\\CallistoAI-projects\\Callisto-MVP\\sample-service'
    };

    // Setup axios instance with auth
    this.axiosInstance = axios.create({
      baseURL: this.config.jenkinsUrl,
      timeout: 30000,
      auth: {
        username: this.config.username,
        password: this.config.apiToken
      },
      headers: {
        'User-Agent': 'CallistoAI-Test/1.0'
      }
    });

    // Setup Kafka
    this.kafka = new Kafka({
      clientId: 'jenkins-integration-test',
      brokers: ['localhost:9092']
    });
  }

  /**
   * Run all tests
   */
  async runAllTests(): Promise<void> {
    console.log('🧪 CallistoAI Jenkins Integration Tests');
    console.log('═'.repeat(80));
    console.log(`📍 Jenkins URL: ${this.config.jenkinsUrl}`);
    console.log(`👤 Username: ${this.config.username}`);
    console.log(`📁 Sample Service: ${this.config.sampleServicePath}`);
    console.log('═'.repeat(80));
    console.log('');

    try {
      // Test 1: Jenkins connectivity
      await this.testJenkinsConnectivity();
      
      // Test 2: CSRF crumb retrieval
      await this.testCrumbRetrieval();
      
      // Test 3: Check if job exists
      await this.testJobExists();
      
      // Test 4: Create job if it doesn't exist
      await this.testJobCreation();
      
      // Test 5: Trigger build with parameters
      await this.testBuildTrigger();
      
      // Test 6: Get build status
      await this.testBuildStatus();
      
      // Test 7: Kafka connectivity
      await this.testKafkaConnectivity();
      
      // Test 8: Send build task via Kafka
      await this.testKafkaBuildTask();

      // Print summary
      this.printSummary();
      
    } catch (error) {
      console.error('❌ Test suite failed:', error);
      process.exit(1);
    } finally {
      await this.cleanup();
    }
  }

  /**
   * Test 1: Jenkins Connectivity
   */
  private async testJenkinsConnectivity(): Promise<void> {
    const testName = 'Jenkins Connectivity';
    const startTime = Date.now();
    
    console.log(`\n🔍 Test 1: ${testName}`);
    console.log('-'.repeat(80));

    try {
      const response = await this.axiosInstance.get('/api/json');
      const duration = Date.now() - startTime;
      
      if (response.status === 200 && response.data) {
        console.log(`✅ Jenkins is accessible`);
        console.log(`   Version: ${response.data.version || 'Unknown'}`);
        console.log(`   Mode: ${response.data.mode || 'Unknown'}`);
        console.log(`   Jobs: ${response.data.jobs?.length || 0}`);
        
        this.results.push({
          name: testName,
          success: true,
          message: 'Jenkins is accessible and responding',
          duration
        });
      } else {
        throw new Error('Unexpected response from Jenkins');
      }
    } catch (error: any) {
      const duration = Date.now() - startTime;
      console.error(`❌ Failed to connect to Jenkins`);
      console.error(`   Error: ${error.message}`);
      
      this.results.push({
        name: testName,
        success: false,
        message: `Failed: ${error.message}`,
        duration,
        error
      });
    }
  }

  /**
   * Test 2: CSRF Crumb Retrieval
   */
  private async testCrumbRetrieval(): Promise<void> {
    const testName = 'CSRF Crumb Retrieval';
    const startTime = Date.now();
    
    console.log(`\n🔍 Test 2: ${testName}`);
    console.log('-'.repeat(80));

    try {
      const response = await this.axiosInstance.get('/crumbIssuer/api/json');
      const duration = Date.now() - startTime;
      
      if (response.status === 200 && response.data.crumb) {
        console.log(`✅ CSRF crumb retrieved successfully`);
        console.log(`   Field: ${response.data.crumbRequestField}`);
        console.log(`   Crumb: ${response.data.crumb.substring(0, 20)}...`);
        
        this.results.push({
          name: testName,
          success: true,
          message: 'CSRF crumb retrieved successfully',
          duration
        });
      } else {
        throw new Error('Invalid crumb response');
      }
    } catch (error: any) {
      const duration = Date.now() - startTime;
      
      if (error.response?.status === 404) {
        console.log(`⚠️ CSRF protection is disabled`);
        console.log(`   This is acceptable for testing but not recommended for production`);
        
        this.results.push({
          name: testName,
          success: true,
          message: 'CSRF protection disabled (acceptable for testing)',
          duration
        });
      } else {
        console.error(`❌ Failed to retrieve CSRF crumb`);
        console.error(`   Error: ${error.message}`);
        
        this.results.push({
          name: testName,
          success: false,
          message: `Failed: ${error.message}`,
          duration,
          error
        });
      }
    }
  }

  /**
   * Test 3: Check if Job Exists
   */
  private async testJobExists(): Promise<void> {
    const testName = 'Check Job Exists';
    const startTime = Date.now();
    
    console.log(`\n🔍 Test 3: ${testName}`);
    console.log('-'.repeat(80));

    try {
      const response = await this.axiosInstance.get(`/job/${this.config.jobName}/api/json`);
      const duration = Date.now() - startTime;
      
      if (response.status === 200) {
        console.log(`✅ Job '${this.config.jobName}' exists`);
        console.log(`   Description: ${response.data.description || 'N/A'}`);
        console.log(`   Last Build: #${response.data.lastBuild?.number || 'N/A'}`);
        console.log(`   Health Score: ${response.data.healthReport?.[0]?.score || 'N/A'}%`);
        
        this.results.push({
          name: testName,
          success: true,
          message: `Job exists and is accessible`,
          duration
        });
      }
    } catch (error: any) {
      const duration = Date.now() - startTime;
      
      if (error.response?.status === 404) {
        console.log(`⚠️ Job '${this.config.jobName}' does not exist`);
        console.log(`   Will attempt to create it in the next test`);
        
        this.results.push({
          name: testName,
          success: true,
          message: 'Job does not exist (will be created)',
          duration
        });
      } else {
        console.error(`❌ Failed to check job existence`);
        console.error(`   Error: ${error.message}`);
        
        this.results.push({
          name: testName,
          success: false,
          message: `Failed: ${error.message}`,
          duration,
          error
        });
      }
    }
  }

  /**
   * Test 4: Job Creation
   */
  private async testJobCreation(): Promise<void> {
    const testName = 'Job Creation';
    const startTime = Date.now();
    
    console.log(`\n🔍 Test 4: ${testName}`);
    console.log('-'.repeat(80));

    try {
      // First check if job already exists
      try {
        await this.axiosInstance.get(`/job/${this.config.jobName}/api/json`);
        const duration = Date.now() - startTime;
        
        console.log(`ℹ️ Job already exists, skipping creation`);
        
        this.results.push({
          name: testName,
          success: true,
          message: 'Job already exists',
          duration
        });
        return;
      } catch (error: any) {
        if (error.response?.status !== 404) {
          throw error;
        }
      }

      // Get CSRF crumb
      let crumbHeader: Record<string, string> = {};
      try {
        const crumbResponse = await this.axiosInstance.get('/crumbIssuer/api/json');
        crumbHeader[crumbResponse.data.crumbRequestField] = crumbResponse.data.crumb;
      } catch {
        // CSRF might be disabled
      }

      // Create job XML configuration
      const jobXml = this.generateJobConfig();
      
      console.log(`📝 Creating job '${this.config.jobName}'...`);

      const response = await this.axiosInstance.post(
        `/createItem?name=${encodeURIComponent(this.config.jobName)}`,
        jobXml,
        {
          headers: {
            'Content-Type': 'application/xml',
            ...crumbHeader
          }
        }
      );

      const duration = Date.now() - startTime;

      if (response.status === 200 || response.status === 201) {
        console.log(`✅ Job created successfully`);
        
        this.results.push({
          name: testName,
          success: true,
          message: 'Job created successfully',
          duration
        });
      } else {
        throw new Error(`Unexpected status code: ${response.status}`);
      }
    } catch (error: any) {
      const duration = Date.now() - startTime;
      console.error(`❌ Failed to create job`);
      console.error(`   Error: ${error.message}`);
      console.error(`   Status: ${error.response?.status}`);
      
      this.results.push({
        name: testName,
        success: false,
        message: `Failed: ${error.message}`,
        duration,
        error
      });
    }
  }

  /**
   * Test 5: Build Trigger
   */
  private async testBuildTrigger(): Promise<void> {
    const testName = 'Build Trigger';
    const startTime = Date.now();
    
    console.log(`\n🔍 Test 5: ${testName}`);
    console.log('-'.repeat(80));

    try {
      // Get CSRF crumb
      let crumbHeader: Record<string, string> = {};
      try {
        const crumbResponse = await this.axiosInstance.get('/crumbIssuer/api/json');
        crumbHeader[crumbResponse.data.crumbRequestField] = crumbResponse.data.crumb;
      } catch {
        // CSRF might be disabled
      }

      // Build parameters
      const params = new URLSearchParams({
        SERVICE: 'sample-service',
        COMMIT_HASH: 'main',
        ENVIRONMENT: 'development',
        DOCKER_TAG: `test-${Date.now()}`,
        SKIP_TESTS: 'false',
        BUILD_AGENT: 'callisto-test'
      });

      console.log(`🚀 Triggering build with parameters...`);
      console.log(`   SERVICE: sample-service`);
      console.log(`   COMMIT_HASH: main`);
      console.log(`   ENVIRONMENT: development`);

      const response = await this.axiosInstance.post(
        `/job/${this.config.jobName}/buildWithParameters`,
        params.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            ...crumbHeader
          },
          maxRedirects: 0,
          validateStatus: (status) => status === 201 || status === 302
        }
      );

      const duration = Date.now() - startTime;

      if (response.status === 201 || response.status === 302) {
        const queueLocation = response.headers.location;
        console.log(`✅ Build triggered successfully`);
        console.log(`   Queue Location: ${queueLocation}`);
        
        this.results.push({
          name: testName,
          success: true,
          message: 'Build triggered successfully',
          duration
        });
      } else {
        throw new Error(`Unexpected status code: ${response.status}`);
      }
    } catch (error: any) {
      const duration = Date.now() - startTime;
      console.error(`❌ Failed to trigger build`);
      console.error(`   Error: ${error.message}`);
      console.error(`   Status: ${error.response?.status}`);
      
      this.results.push({
        name: testName,
        success: false,
        message: `Failed: ${error.message}`,
        duration,
        error
      });
    }
  }

  /**
   * Test 6: Build Status
   */
  private async testBuildStatus(): Promise<void> {
    const testName = 'Build Status';
    const startTime = Date.now();
    
    console.log(`\n🔍 Test 6: ${testName}`);
    console.log('-'.repeat(80));

    try {
      // Wait longer for first build to initialize (Jenkins needs time to dequeue and start)
      console.log(`⏳ Waiting 8 seconds for build to start...`);
      await new Promise(resolve => setTimeout(resolve, 8000));

      const response = await this.axiosInstance.get(`/job/${this.config.jobName}/lastBuild/api/json`);
      const duration = Date.now() - startTime;

      if (response.status === 200 && response.data) {
        const build = response.data;
        console.log(`✅ Build status retrieved`);
        console.log(`   Build Number: #${build.number}`);
        console.log(`   Building: ${build.building}`);
        console.log(`   Result: ${build.result || 'In Progress'}`);
        console.log(`   Duration: ${build.duration}ms`);
        console.log(`   URL: ${build.url}`);
        
        this.results.push({
          name: testName,
          success: true,
          message: 'Build status retrieved successfully',
          duration
        });
      } else {
        throw new Error('Invalid build status response');
      }
    } catch (error: any) {
      const duration = Date.now() - startTime;
      console.error(`❌ Failed to get build status`);
      console.error(`   Error: ${error.message}`);
      
      this.results.push({
        name: testName,
        success: false,
        message: `Failed: ${error.message}`,
        duration,
        error
      });
    }
  }

  /**
   * Test 7: Kafka Connectivity
   */
  private async testKafkaConnectivity(): Promise<void> {
    const testName = 'Kafka Connectivity';
    const startTime = Date.now();
    
    console.log(`\n🔍 Test 7: ${testName}`);
    console.log('-'.repeat(80));

    try {
      this.producer = this.kafka.producer();
      await this.producer.connect();
      
      const duration = Date.now() - startTime;
      
      console.log(`✅ Connected to Kafka successfully`);
      
      this.results.push({
        name: testName,
        success: true,
        message: 'Kafka connection established',
        duration
      });
    } catch (error: any) {
      const duration = Date.now() - startTime;
      console.error(`❌ Failed to connect to Kafka`);
      console.error(`   Error: ${error.message}`);
      
      this.results.push({
        name: testName,
        success: false,
        message: `Failed: ${error.message}`,
        duration,
        error
      });
    }
  }

  /**
   * Test 8: Send Build Task via Kafka
   */
  private async testKafkaBuildTask(): Promise<void> {
    const testName = 'Send Build Task via Kafka';
    const startTime = Date.now();
    
    console.log(`\n🔍 Test 8: ${testName}`);
    console.log('-'.repeat(80));

    try {
      if (!this.producer) {
        throw new Error('Kafka producer not initialized');
      }

      const buildTask = {
        id: `test-${Date.now()}`,
        timestamp: new Date().toISOString(),
        service: 'sample-service',
        commitHash: 'main',
        environment: 'development',
        dockerTag: `kafka-test-${Date.now()}`,
        skipTests: false,
        buildAgent: 'callisto-test'
      };

      console.log(`📤 Sending build task to Kafka...`);
      console.log(`   Task ID: ${buildTask.id}`);
      console.log(`   Service: ${buildTask.service}`);

      await this.producer.send({
        topic: 'build_task',
        messages: [
          {
            key: buildTask.id,
            value: JSON.stringify(buildTask)
          }
        ]
      });

      const duration = Date.now() - startTime;

      console.log(`✅ Build task sent to Kafka successfully`);
      
      this.results.push({
        name: testName,
        success: true,
        message: 'Build task sent via Kafka',
        duration
      });
    } catch (error: any) {
      const duration = Date.now() - startTime;
      console.error(`❌ Failed to send build task`);
      console.error(`   Error: ${error.message}`);
      
      this.results.push({
        name: testName,
        success: false,
        message: `Failed: ${error.message}`,
        duration,
        error
      });
    }
  }

  /**
   * Generate Jenkins job configuration XML
   */
  private generateJobConfig(): string {
    return `<?xml version='1.1' encoding='UTF-8'?>
<flow-definition plugin="workflow-job@2.40">
  <description>CallistoAI Sample Service Pipeline - Automated Test Job</description>
  <keepDependencies>false</keepDependencies>
  <properties>
    <hudson.model.ParametersDefinitionProperty>
      <parameterDefinitions>
        <hudson.model.StringParameterDefinition>
          <name>SERVICE</name>
          <description>Service name to build</description>
          <defaultValue>sample-service</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>COMMIT_HASH</name>
          <description>Git commit hash or branch</description>
          <defaultValue>main</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
        <hudson.model.ChoiceParameterDefinition>
          <name>ENVIRONMENT</name>
          <description>Target environment</description>
          <choices>
            <string>development</string>
            <string>staging</string>
            <string>production</string>
          </choices>
        </hudson.model.ChoiceParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>DOCKER_TAG</name>
          <description>Docker image tag</description>
          <defaultValue>latest</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
        <hudson.model.BooleanParameterDefinition>
          <name>SKIP_TESTS</name>
          <description>Skip running tests</description>
          <defaultValue>false</defaultValue>
        </hudson.model.BooleanParameterDefinition>
        <hudson.model.StringParameterDefinition>
          <name>BUILD_AGENT</name>
          <description>CallistoAI build agent identifier</description>
          <defaultValue>callisto-worker</defaultValue>
          <trim>true</trim>
        </hudson.model.StringParameterDefinition>
      </parameterDefinitions>
    </hudson.model.ParametersDefinitionProperty>
  </properties>
  <definition class="org.jenkinsci.plugins.workflow.cps.CpsFlowDefinition" plugin="workflow-cps@2.90">
    <script>pipeline {
    agent any
    
    parameters {
        string(name: 'SERVICE', defaultValue: 'sample-service', description: 'Service name')
        string(name: 'COMMIT_HASH', defaultValue: 'main', description: 'Git commit hash')
        choice(name: 'ENVIRONMENT', choices: ['development', 'staging', 'production'], description: 'Environment')
        string(name: 'DOCKER_TAG', defaultValue: 'latest', description: 'Docker tag')
        booleanParam(name: 'SKIP_TESTS', defaultValue: false, description: 'Skip tests')
        string(name: 'BUILD_AGENT', defaultValue: 'callisto-worker', description: 'Build agent')
    }
    
    environment {
        SERVICE_NAME = "\${params.SERVICE}"
        BUILD_NUMBER = "\${BUILD_NUMBER}"
        BUILD_AGENT = "\${params.BUILD_AGENT}"
    }
    
    stages {
        stage('🚀 CallistoAI Build Start') {
            steps {
                echo "🎯 CallistoAI Pipeline Triggered"
                echo "Service: \${params.SERVICE}"
                echo "Commit: \${params.COMMIT_HASH}"
                echo "Environment: \${params.ENVIRONMENT}"
                echo "Docker Tag: \${params.DOCKER_TAG}"
                echo "Build Agent: \${params.BUILD_AGENT}"
                sleep 2
            }
        }
        
        stage('📦 Setup &amp; Dependencies') {
            steps {
                echo "📁 Sample Service Path: E:\\CallistoAI-projects\\Callisto-MVP\\sample-service"
                echo "📦 Installing dependencies..."
                sleep 3
                echo "✅ Dependencies installed"
            }
        }
        
        stage('🔨 Build') {
            steps {
                echo "🔨 Building application..."
                sleep 5
                echo "✅ Build completed successfully"
            }
        }
        
        stage('🧪 Test') {
            when {
                expression { !params.SKIP_TESTS }
            }
            steps {
                echo "🧪 Running test suite..."
                sleep 4
                echo "✅ All tests passed"
            }
        }
        
        stage('🐳 Docker Build') {
            steps {
                echo "🐳 Building Docker image..."
                echo "Tag: \${params.DOCKER_TAG}"
                sleep 6
                echo "✅ Docker image built"
            }
        }
        
        stage('📤 Deploy') {
            steps {
                echo "📤 Deploying to \${params.ENVIRONMENT}..."
                sleep 3
                echo "✅ Deployment completed"
            }
        }
        
        stage('✅ Complete') {
            steps {
                echo "🎉 CallistoAI Build Pipeline Complete!"
                echo "Build Agent: \${params.BUILD_AGENT}"
                echo "Total Duration: \${currentBuild.durationString}"
            }
        }
    }
    
    post {
        success {
            echo "✅ Build succeeded"
        }
        failure {
            echo "❌ Build failed"
        }
    }
}</script>
    <sandbox>true</sandbox>
  </definition>
  <triggers/>
  <disabled>false</disabled>
</flow-definition>`;
  }

  /**
   * Print test summary
   */
  private printSummary(): void {
    console.log('\n' + '═'.repeat(80));
    console.log('📊 TEST SUMMARY');
    console.log('═'.repeat(80));
    
    const passed = this.results.filter(r => r.success).length;
    const failed = this.results.filter(r => !r.success).length;
    const total = this.results.length;
    
    console.log(`\nTotal Tests: ${total}`);
    console.log(`✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
    
    console.log('\nDetailed Results:');
    console.log('-'.repeat(80));
    
    this.results.forEach((result, index) => {
      const icon = result.success ? '✅' : '❌';
      console.log(`${icon} ${index + 1}. ${result.name}`);
      console.log(`   Message: ${result.message}`);
      console.log(`   Duration: ${result.duration}ms`);
      if (result.error) {
        console.log(`   Error: ${result.error.message}`);
      }
    });
    
    console.log('\n' + '═'.repeat(80));
    
    if (failed === 0) {
      console.log('🎉 All tests passed! Jenkins APIs are working correctly.');
      console.log('\n💡 Next Steps:');
      console.log('   1. Check Jenkins UI: http://localhost:8080');
      console.log('   2. View the created job and build history');
      console.log('   3. Start the worker: npm run dev');
      console.log('   4. Send more build tasks via Kafka');
    } else {
      console.log('⚠️ Some tests failed. Please review the errors above.');
      console.log('\n💡 Troubleshooting:');
      console.log('   1. Ensure Jenkins is running: docker-compose up -d jenkins');
      console.log('   2. Check Jenkins credentials in .env file');
      console.log('   3. Verify Kafka is running: docker-compose up -d kafka');
      console.log('   4. Check logs for more details');
    }
    
    console.log('═'.repeat(80));
  }

  /**
   * Cleanup resources
   */
  private async cleanup(): Promise<void> {
    console.log('\n🧹 Cleaning up...');
    
    try {
      if (this.producer) {
        await this.producer.disconnect();
        console.log('✅ Kafka producer disconnected');
      }
      
      if (this.consumer) {
        await this.consumer.disconnect();
        console.log('✅ Kafka consumer disconnected');
      }
    } catch (error) {
      console.error('⚠️ Error during cleanup:', error);
    }
  }
}

// Run tests if this file is executed directly
// Auto-run tests
const test = new JenkinsIntegrationTest();
test.runAllTests().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

export { JenkinsIntegrationTest, JenkinsTestConfig, TestResult };
