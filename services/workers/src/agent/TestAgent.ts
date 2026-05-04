/**
 * Test Agent for CallistoAI
 * 
 * This agent orchestrates the complete test lifecycle:
 * 1. Fetches GitHub repositories dynamically
 * 2. Downloads/clones the project locally
 * 3. Detects project type and test frameworks
 * 4. Creates Docker build images
 * 5. Runs tests within containers
 * 6. Analyzes failures and provides resolutions
 * 7. Reports results to the knowledge graph
 */

import { logger } from '../utils/logger.js';
import { JenkinsClient } from '../jenkins/JenkinsClient.js';
import { KafkaPublisher } from '../kafka/KafkaPublisher.js';
import { CacheClient } from '../cache/CacheClient.js';
import { AuditLogger, AuditEvent } from '../audit/AuditLogger.js';
import {
  callMCPTool,
  storeTestResult,
  analyzeTestFailure,
  getTestInstructions
} from './test-mcp-integration.js';

export interface TestAgentConfig {
  workDir: string;
  maxConcurrentTests: number;
  defaultTimeout: number;
  retryAttempts: number;
  coverageThreshold: number;
}

export interface TestPlan {
  projectId: string;
  repositoryUrl: string;
  branch: string;
  commitHash: string;
  projectType: string;
  testFramework: string;
  stages: TestStage[];
  dockerImage?: string;
  credentials: CredentialPlaceholder[];
  timeout: number;
}

export interface TestStage {
  name: string;
  command: string;
  order: number;
  timeout: number;
  optional: boolean;
  collectCoverage: boolean;
  artifacts?: string[];
}

export interface CredentialPlaceholder {
  type: string;
  placeholder: string;
  required: boolean;
}

export interface TestExecutionResult {
  projectId: string;
  testRunId: string;
  status: 'success' | 'failure' | 'partial' | 'error';
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    passRate: number;
  };
  coverage?: {
    lines: number;
    statements: number;
    branches: number;
    functions: number;
  } | undefined;
  failures: TestFailure[];
  analysis?: FailureAnalysis;
  artifacts: string[];
  logs: string;
  startedAt: Date;
  completedAt: Date;
}

export interface TestFailure {
  testName: string;
  testFile: string;
  errorType: string;
  errorMessage: string;
  stackTrace?: string | undefined;
  duration: number;
}

export interface FailureAnalysis {
  patterns: string[];
  possibleCauses: string[];
  suggestedFixes: Resolution[];
  similarFailures: string[];
}

export interface Resolution {
  name: string;
  description: string;
  steps: string[];
  automated: boolean;
  successRate: number;
}

export class TestAgent {
  private config: TestAgentConfig;
  private jenkinsClient: JenkinsClient;
  private kafkaPublisher: KafkaPublisher;
  private cacheClient: CacheClient;
  private auditLogger: AuditLogger;
  private activeTests: Map<string, TestPlan>;
  private apiBaseUrl: string;

  constructor(
    config: TestAgentConfig,
    jenkinsClient: JenkinsClient,
    kafkaPublisher: KafkaPublisher,
    cacheClient: CacheClient,
    auditLogger: AuditLogger
  ) {
    this.config = config;
    this.jenkinsClient = jenkinsClient;
    this.kafkaPublisher = kafkaPublisher;
    this.cacheClient = cacheClient;
    this.auditLogger = auditLogger;
    this.activeTests = new Map();
    this.apiBaseUrl = process.env.API_BASE_URL || 'http://localhost:3000';
  }

  /**
   * Execute complete test workflow for a GitHub repository
   */
  async executeTestWorkflow(
    owner: string,
    repo: string,
    branch: string = 'main',
    options: {
      testTypes?: string[];
      coverage?: boolean;
      parallel?: boolean;
      environment?: string;
    } = {}
  ): Promise<TestExecutionResult> {
    const testRunId = this.generateTestRunId();
    const startTime = new Date();

    logger.info('🧪 Starting test workflow', {
      testRunId,
      owner,
      repo,
      branch,
      options
    });

    try {
      // Step 1: Fetch repository information
      logger.info('📥 Step 1: Fetching repository info...');
      const repoInfo = await this.fetchRepositoryInfo(owner, repo);
      
      // Step 2: Clone/download the repository
      logger.info('📦 Step 2: Cloning repository...');
      const cloneResult = await this.cloneRepository(owner, repo, branch);
      
      // Step 3: Analyze repository to detect project type
      logger.info('🔍 Step 3: Analyzing repository...');
      const analysis = await this.analyzeRepository(owner, repo, branch);
      
      // Step 4: Create test plan based on project type
      logger.info('📋 Step 4: Creating test plan...');
      const testPlan = await this.createTestPlan({
        projectId: `${owner}/${repo}`,
        repositoryUrl: repoInfo.clone_url,
        branch,
        commitHash: cloneResult.commitHash,
        projectType: analysis.projectType,
        testFramework: analysis.testFramework,
        testTypes: options.testTypes || ['unit'],
        coverage: options.coverage ?? true
      });
      
      this.activeTests.set(testRunId, testPlan);

      // Step 5: Build Docker image if needed
      logger.info('🐳 Step 5: Building Docker image...');
      const dockerImage = await this.buildDockerImage(testPlan);
      testPlan.dockerImage = dockerImage;

      // Step 6: Execute tests
      logger.info('🚀 Step 6: Executing tests...');
      const testResult = await this.executeTests(testPlan, testRunId, options);

      // Step 7: Analyze failures if any
      if (testResult.failures.length > 0) {
        logger.info('🔎 Step 7: Analyzing failures...');
        testResult.analysis = await this.analyzeFailures(testResult.failures, analysis.projectType);
      }

      // Step 8: Store results in knowledge graph
      logger.info('💾 Step 8: Storing results...');
      await this.storeResults(testRunId, testPlan, testResult);

      // Clean up
      this.activeTests.delete(testRunId);

      const completedAt = new Date();
      testResult.completedAt = completedAt;

      logger.info('✅ Test workflow completed', {
        testRunId,
        status: testResult.status,
        duration: completedAt.getTime() - startTime.getTime(),
        passRate: testResult.summary.passRate
      });

      // Audit log
      await this.logTestEvent(testRunId, testPlan, testResult, 'completed');

      return testResult;

    } catch (error: any) {
      logger.error('❌ Test workflow failed', {
        testRunId,
        error: error.message
      });

      // Log failure audit event
      await this.logTestEvent(testRunId, undefined, undefined, 'failed', error.message);

      this.activeTests.delete(testRunId);

      throw error;
    }
  }

  /**
   * Fetch repository information from GitHub
   */
  private async fetchRepositoryInfo(owner: string, repo: string): Promise<any> {
    try {
      const result = await callMCPTool('get_repository_info', { owner, repo });
      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch repository info');
      }
      return result.repository;
    } catch (error: any) {
      // Fallback to direct API call
      const response = await fetch(`${this.apiBaseUrl}/api/github/repos/${owner}/${repo}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch repository: ${response.status}`);
      }
      return await response.json();
    }
  }

  /**
   * Clone repository locally
   */
  private async cloneRepository(owner: string, repo: string, branch: string): Promise<{ localPath: string; commitHash: string }> {
    try {
      const result = await callMCPTool('clone_repository', {
        owner,
        repo,
        branch,
        targetDir: `${this.config.workDir}/${owner}/${repo}`
      });

      if (!result.success) {
        throw new Error(result.error || 'Failed to clone repository');
      }

      return {
        localPath: result.localPath,
        commitHash: result.commitHash || 'HEAD'
      };
    } catch (error: any) {
      // Fallback to API call
      const response = await fetch(`${this.apiBaseUrl}/api/github/repos/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner,
          repo,
          branch,
          targetDir: `${this.config.workDir}/${owner}/${repo}`
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to clone repository: ${response.status}`);
      }

      const result = await response.json() as { localPath?: string; commitHash?: string };
      return {
        localPath: result.localPath || `${this.config.workDir}/${owner}/${repo}`,
        commitHash: result.commitHash || 'HEAD'
      };
    }
  }

  /**
   * Analyze repository to detect project type and test framework
   */
  private async analyzeRepository(owner: string, repo: string, branch: string): Promise<{
    projectType: string;
    testFramework: string;
    hasDocker: boolean;
    dependencies: string[];
  }> {
    try {
      const mcpResult = await callMCPTool('analyze_repository', { owner, repo, branch }) as {
        success: boolean;
        error?: string;
        projectType?: string;
        hasDocker?: boolean;
        dependencies?: string[];
      };
      
      if (!mcpResult.success) {
        throw new Error(mcpResult.error || 'Failed to analyze repository');
      }

      return {
        projectType: mcpResult.projectType || 'unknown',
        testFramework: this.detectTestFramework(mcpResult.projectType || 'nodejs', mcpResult.dependencies || []),
        hasDocker: mcpResult.hasDocker || false,
        dependencies: mcpResult.dependencies || []
      };
    } catch (error: any) {
      // Fallback to API call
      const response = await fetch(`${this.apiBaseUrl}/api/github/repos/${owner}/${repo}/analyze?branch=${branch}`);
      
      if (!response.ok) {
        // Default fallback
        return {
          projectType: 'nodejs',
          testFramework: 'jest',
          hasDocker: false,
          dependencies: []
        };
      }

      const result = await response.json() as { projectType?: string; hasDocker?: boolean; dependencies?: string[] };
      return {
        projectType: result.projectType || 'nodejs',
        testFramework: this.detectTestFramework(result.projectType || 'nodejs', result.dependencies || []),
        hasDocker: result.hasDocker || false,
        dependencies: result.dependencies || []
      };
    }
  }

  /**
   * Detect test framework based on project type and dependencies
   */
  private detectTestFramework(projectType: string, dependencies: string[]): string {
    const testFrameworks: Record<string, Record<string, string>> = {
      nodejs: { jest: 'jest', mocha: 'mocha', vitest: 'vitest', ava: 'ava' },
      typescript: { jest: 'jest', vitest: 'vitest', mocha: 'mocha' },
      python: { pytest: 'pytest', unittest: 'unittest', nose: 'nose' },
      java: { junit: 'junit', testng: 'testng' },
      go: { testing: 'go test', testify: 'testify' },
      react: { jest: 'jest', vitest: 'vitest' }
    };

    const frameworks = testFrameworks[projectType] || testFrameworks.nodejs;
    
    for (const [dep, framework] of Object.entries(frameworks || {})) {
      if (dependencies.some(d => d.toLowerCase().includes(dep))) {
        return framework;
      }
    }

    // Defaults
    const defaults: Record<string, string> = {
      nodejs: 'jest',
      typescript: 'jest',
      python: 'pytest',
      java: 'junit',
      go: 'go test',
      react: 'vitest'
    };

    return defaults[projectType] || 'jest';
  }

  /**
   * Create test plan based on project analysis
   */
  private async createTestPlan(params: {
    projectId: string;
    repositoryUrl: string;
    branch: string;
    commitHash: string;
    projectType: string;
    testFramework: string;
    testTypes: string[];
    coverage: boolean;
  }): Promise<TestPlan> {
    // Get instructions from knowledge graph
    try {
      const instructions = await getTestInstructions(params.projectType);
      
      const stages: TestStage[] = params.testTypes.map((testType, index) => {
        const stage: TestStage = {
          name: testType,
          command: this.getTestCommand(params.projectType, params.testFramework, testType, params.coverage),
          order: index + 1,
          timeout: this.config.defaultTimeout,
          optional: testType !== 'unit',
          collectCoverage: params.coverage && testType === 'unit'
        };
        if (testType === 'unit') {
          stage.artifacts = ['coverage/**/*', 'test-results/**/*'];
        }
        return stage;
      });

      const credentials = this.getRequiredCredentials(params.projectType);

      return {
        projectId: params.projectId,
        repositoryUrl: params.repositoryUrl,
        branch: params.branch,
        commitHash: params.commitHash,
        projectType: params.projectType,
        testFramework: params.testFramework,
        stages,
        credentials,
        timeout: this.config.defaultTimeout * stages.length
      };
    } catch (error: any) {
      logger.warn('Failed to get test instructions from graph, using defaults', { error: error.message });
      
      // Default test plan
      return {
        projectId: params.projectId,
        repositoryUrl: params.repositoryUrl,
        branch: params.branch,
        commitHash: params.commitHash,
        projectType: params.projectType,
        testFramework: params.testFramework,
        stages: [{
          name: 'unit',
          command: this.getTestCommand(params.projectType, params.testFramework, 'unit', params.coverage),
          order: 1,
          timeout: this.config.defaultTimeout,
          optional: false,
          collectCoverage: params.coverage
        }],
        credentials: this.getRequiredCredentials(params.projectType),
        timeout: this.config.defaultTimeout
      };
    }
  }

  /**
   * Get test command based on project type and framework
   */
  private getTestCommand(projectType: string, testFramework: string, testType: string, coverage: boolean): string {
    const commands: Record<string, Record<string, string>> = {
      nodejs: {
        jest: coverage ? 'npm run test -- --coverage' : 'npm test',
        mocha: coverage ? 'npm run test -- --reporter mocha-junit-reporter' : 'npm test',
        vitest: coverage ? 'npm run test -- --coverage' : 'npm test'
      },
      typescript: {
        jest: coverage ? 'npm run test:coverage' : 'npm test',
        vitest: coverage ? 'npm run test -- --coverage' : 'npm test'
      },
      python: {
        pytest: coverage ? 'pytest --cov=src --cov-report=xml' : 'pytest',
        unittest: 'python -m unittest discover'
      },
      java: {
        junit: 'mvn test',
        testng: 'mvn test'
      },
      go: {
        'go test': coverage ? 'go test -v -coverprofile=coverage.out ./...' : 'go test -v ./...'
      }
    };

    const projectCommands = commands[projectType] || commands.nodejs;
    return (projectCommands && projectCommands[testFramework]) || 'npm test';
  }

  /**
   * Get required credentials for project type
   */
  private getRequiredCredentials(projectType: string): CredentialPlaceholder[] {
    const credentialMap: Record<string, CredentialPlaceholder[]> = {
      nodejs: [{ type: 'npm', placeholder: '${NPM_TOKEN}', required: false }],
      typescript: [{ type: 'npm', placeholder: '${NPM_TOKEN}', required: false }],
      python: [{ type: 'pypi', placeholder: '${PYPI_TOKEN}', required: false }],
      java: [{ type: 'maven', placeholder: '${MAVEN_TOKEN}', required: false }],
      go: []
    };

    return credentialMap[projectType] || [];
  }

  /**
   * Build Docker image for running tests
   */
  private async buildDockerImage(testPlan: TestPlan): Promise<string> {
    const imageName = `callisto-test-${testPlan.projectId.replace('/', '-')}:${testPlan.commitHash.substring(0, 7)}`;

    try {
      // Trigger Docker build via Jenkins
      const jobName = `docker-build-${testPlan.projectId.replace('/', '-')}`;
      
      // Ensure job exists
      const exists = await this.jenkinsClient.jobExists(jobName);
      if (!exists) {
        const jenkinsfile = this.generateDockerBuildJenkinsfile(testPlan);
        await this.jenkinsClient.createPipelineJob(jobName, jenkinsfile);
      }

      // Trigger build
      const queueUrl = await this.jenkinsClient.triggerBuild({
        jobName,
        parameters: {
          IMAGE_NAME: imageName,
          PROJECT_TYPE: testPlan.projectType,
          COMMIT_HASH: testPlan.commitHash,
          BRANCH: testPlan.branch
        }
      });

      // Wait for build completion
      const buildNumber = await this.waitForBuildNumber(queueUrl);
      if (!buildNumber) {
        throw new Error('Failed to get build number for Docker build');
      }

      await this.waitForBuildCompletion(jobName, buildNumber);

      logger.info('✅ Docker image built', { imageName });
      return imageName;

    } catch (error: any) {
      logger.warn('Docker build failed, using base image', { error: error.message });
      // Return a base image as fallback
      return this.getBaseImage(testPlan.projectType);
    }
  }

  /**
   * Get base Docker image for project type
   */
  private getBaseImage(projectType: string): string {
    const images: Record<string, string> = {
      nodejs: 'node:20-alpine',
      typescript: 'node:20-alpine',
      python: 'python:3.11-slim',
      java: 'eclipse-temurin:17-jdk-alpine',
      go: 'golang:1.21-alpine',
      react: 'node:20-alpine'
    };

    return images[projectType] || 'node:20-alpine';
  }

  /**
   * Execute tests according to test plan
   */
  private async executeTests(
    testPlan: TestPlan,
    testRunId: string,
    options: { parallel?: boolean; environment?: string }
  ): Promise<TestExecutionResult> {
    const startTime = new Date();
    const allFailures: TestFailure[] = [];
    const allArtifacts: string[] = [];
    const logs: string[] = [];
    
    let totalPassed = 0;
    let totalFailed = 0;
    let totalSkipped = 0;
    let totalDuration = 0;
    let coverage: TestExecutionResult['coverage'];

    for (const stage of testPlan.stages) {
      logger.info(`🧪 Executing test stage: ${stage.name}`, {
        testRunId,
        command: stage.command
      });

      try {
        const stageResult = await this.executeTestStage(testPlan, stage, testRunId, options.environment);
        
        totalPassed += stageResult.passed;
        totalFailed += stageResult.failed;
        totalSkipped += stageResult.skipped;
        totalDuration += stageResult.duration;
        
        if (stageResult.failures) {
          allFailures.push(...stageResult.failures);
        }
        
        if (stageResult.artifacts) {
          allArtifacts.push(...stageResult.artifacts);
        }
        
        if (stageResult.coverage && stage.collectCoverage) {
          coverage = stageResult.coverage;
        }

        logs.push(`[${stage.name}] Completed: ${stageResult.passed} passed, ${stageResult.failed} failed`);

      } catch (error: any) {
        logger.error(`Stage ${stage.name} failed`, { error: error.message });
        
        if (!stage.optional) {
          throw error;
        }
        
        logs.push(`[${stage.name}] Skipped due to error: ${error.message}`);
        totalSkipped++;
      }
    }

    const total = totalPassed + totalFailed + totalSkipped;
    const passRate = total > 0 ? (totalPassed / total) * 100 : 0;

    let status: TestExecutionResult['status'] = 'success';
    if (totalFailed > 0 && totalPassed > 0) {
      status = 'partial';
    } else if (totalFailed > 0 && totalPassed === 0) {
      status = 'failure';
    }

    return {
      projectId: testPlan.projectId,
      testRunId,
      status,
      summary: {
        total,
        passed: totalPassed,
        failed: totalFailed,
        skipped: totalSkipped,
        duration: totalDuration,
        passRate
      },
      coverage,
      failures: allFailures,
      artifacts: allArtifacts,
      logs: logs.join('\n'),
      startedAt: startTime,
      completedAt: new Date()
    };
  }

  /**
   * Execute a single test stage via Jenkins
   */
  private async executeTestStage(
    testPlan: TestPlan,
    stage: TestStage,
    testRunId: string,
    environment?: string
  ): Promise<{
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    failures?: TestFailure[] | undefined;
    artifacts?: string[] | undefined;
    coverage?: TestExecutionResult['coverage'] | undefined;
  }> {
    const jobName = `${testPlan.projectId.replace('/', '-')}-test-${stage.name}`;

    // Ensure job exists
    const exists = await this.jenkinsClient.jobExists(jobName);
    if (!exists) {
      const jenkinsfile = this.generateTestStageJenkinsfile(testPlan, stage);
      await this.jenkinsClient.createPipelineJob(jobName, jenkinsfile);
    }

    // Trigger test
    const queueUrl = await this.jenkinsClient.triggerBuild({
      jobName,
      parameters: {
        PROJECT_ID: testPlan.projectId,
        TEST_RUN_ID: testRunId,
        TEST_TYPE: stage.name,
        TEST_COMMAND: stage.command,
        DOCKER_IMAGE: testPlan.dockerImage || this.getBaseImage(testPlan.projectType),
        COMMIT_HASH: testPlan.commitHash,
        BRANCH: testPlan.branch,
        ENVIRONMENT: environment || 'test',
        COLLECT_COVERAGE: String(stage.collectCoverage)
      }
    });

    // Get build number
    const buildNumber = await this.waitForBuildNumber(queueUrl);
    if (!buildNumber) {
      throw new Error(`Failed to get build number for test stage: ${stage.name}`);
    }

    // Publish test started event
    await this.kafkaPublisher.publishTestStarted(
      jobName,
      testPlan.projectId,
      stage.name,
      testPlan.commitHash,
      environment || 'test',
      buildNumber,
      testRunId
    );

    // Wait for completion
    const buildResult = await this.waitForBuildCompletion(jobName, buildNumber, stage.timeout);

    // Parse results
    return await this.parseTestStageResults(jobName, buildNumber, stage);
  }

  /**
   * Parse test results from Jenkins build
   */
  private async parseTestStageResults(
    jobName: string,
    buildNumber: number,
    stage: TestStage
  ): Promise<{
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    failures?: TestFailure[] | undefined;
    artifacts?: string[] | undefined;
    coverage?: TestExecutionResult['coverage'] | undefined;
  }> {
    const buildInfo = await this.jenkinsClient.getBuildStatus(jobName, buildNumber);
    const duration = buildInfo?.duration || 0;

    try {
      const testReport = await this.jenkinsClient.getTestReport(jobName, buildNumber);
      
      const passed = testReport?.passed || 0;
      const failed = testReport?.failed || 0;
      const skipped = testReport?.skipped || 0;

      const failures: TestFailure[] = [];
      if (testReport?.suites) {
        for (const suite of testReport.suites) {
          // Note: cases may not be in the base interface, use type assertion for Jenkins raw data
          const suiteWithCases = suite as typeof suite & { cases?: Array<{ name: string; status: string; errorDetails?: string; errorStackTrace?: string; duration?: number }> };
          if (suiteWithCases.cases) {
            for (const testCase of suiteWithCases.cases) {
              if (testCase.status === 'FAILED') {
                failures.push({
                  testName: testCase.name,
                  testFile: suite.name,
                  errorType: testCase.errorDetails?.split(':')[0] || 'AssertionError',
                  errorMessage: testCase.errorDetails || 'Unknown error',
                  stackTrace: testCase.errorStackTrace,
                  duration: testCase.duration || 0
                });
              }
            }
          }
        }
      }

      let coverage: TestExecutionResult['coverage'];
      if (stage.collectCoverage) {
        try {
          const coverageReport = await this.jenkinsClient.getCoverageReport(jobName, buildNumber);
          if (coverageReport) {
            coverage = {
              lines: coverageReport.line || 0,
              statements: coverageReport.line || 0,
              branches: coverageReport.branch || 0,
              functions: coverageReport.method || 0
            };
          }
        } catch {
          // Coverage not available
        }
      }

      // Get artifacts via Jenkins API (not yet implemented, return empty for now)
      const artifactPaths: string[] = [];

      return {
        passed,
        failed,
        skipped,
        duration,
        failures: failures.length > 0 ? failures : undefined,
        artifacts: artifactPaths.length > 0 ? artifactPaths : undefined,
        coverage
      };

    } catch (error: any) {
      logger.warn('Failed to parse test results', { error: error.message });
      
      // Fallback based on build result
      const isSuccess = buildInfo?.result === 'SUCCESS';
      return {
        passed: isSuccess ? 1 : 0,
        failed: isSuccess ? 0 : 1,
        skipped: 0,
        duration
      };
    }
  }

  /**
   * Analyze test failures using MCP and knowledge graph
   */
  private async analyzeFailures(failures: TestFailure[], projectType: string): Promise<FailureAnalysis> {
    const analysis: FailureAnalysis = {
      patterns: [],
      possibleCauses: [],
      suggestedFixes: [],
      similarFailures: []
    };

    try {
      // Group failures by error type
      const errorGroups = new Map<string, TestFailure[]>();
      for (const failure of failures) {
        const key = failure.errorType;
        if (!errorGroups.has(key)) {
          errorGroups.set(key, []);
        }
        errorGroups.get(key)!.push(failure);
      }

      // Analyze each error type
      for (const [errorType, typeFailures] of errorGroups) {
        const sampleError = typeFailures[0];
        if (!sampleError) continue;
        
        try {
          const failureAnalysis = await analyzeTestFailure({
            errorType,
            errorMessage: sampleError.errorMessage,
            projectType,
            testFile: sampleError.testFile
          });

          if (failureAnalysis) {
            if (failureAnalysis.pattern) {
              analysis.patterns.push(failureAnalysis.pattern);
            }
            if (failureAnalysis.causes) {
              analysis.possibleCauses.push(...failureAnalysis.causes);
            }
            if (failureAnalysis.resolutions) {
              analysis.suggestedFixes.push(...failureAnalysis.resolutions);
            }
            if (failureAnalysis.similarFailures) {
              analysis.similarFailures.push(...failureAnalysis.similarFailures);
            }
          }
        } catch (error: any) {
          logger.warn(`Failed to analyze error type ${errorType}`, { error: error.message });
        }
      }

      // Remove duplicates
      analysis.patterns = [...new Set(analysis.patterns)];
      analysis.possibleCauses = [...new Set(analysis.possibleCauses)];
      analysis.similarFailures = [...new Set(analysis.similarFailures)];

    } catch (error: any) {
      logger.error('Failed to analyze failures', { error: error.message });
    }

    return analysis;
  }

  /**
   * Store test results in knowledge graph
   */
  private async storeResults(testRunId: string, testPlan: TestPlan, result: TestExecutionResult): Promise<void> {
    try {
      await storeTestResult({
        testRunId,
        projectId: testPlan.projectId,
        projectType: testPlan.projectType,
        commitHash: testPlan.commitHash,
        branch: testPlan.branch,
        status: result.status,
        summary: result.summary,
        coverage: result.coverage,
        failureCount: result.failures.length,
        analysis: result.analysis,
        completedAt: result.completedAt
      });

      logger.info('Test results stored in knowledge graph', { testRunId });
    } catch (error: any) {
      logger.warn('Failed to store test results', { error: error.message });
    }
  }

  /**
   * Log test event for audit
   */
  private async logTestEvent(
    testRunId: string,
    testPlan?: TestPlan,
    result?: TestExecutionResult,
    eventType: 'started' | 'completed' | 'failed' = 'started',
    errorMessage?: string
  ): Promise<void> {
    const auditEvent: AuditEvent = {
      eventId: `test-${testRunId}-${eventType}`,
      timestamp: Date.now(),
      eventType: 'system_event',
      serviceName: testPlan?.projectId || 'unknown',
      environment: 'test',
      commitHash: testPlan?.commitHash || 'N/A',
      systemInfo: {
        operation: `test_${eventType}`,
        component: 'test-agent',
        status: eventType as 'completed' | 'failed' | 'started',
        metadata: {
          testRunId,
          projectType: testPlan?.projectType,
          status: result?.status,
          passed: result?.summary.passed,
          failed: result?.summary.failed,
          passRate: result?.summary.passRate,
          error: errorMessage
        }
      },
      metadata: { timestamp: new Date().toISOString() },
      source: 'test-agent',
      version: '1.0'
    };

    await this.auditLogger.logEvent(auditEvent);
  }

  /**
   * Wait for build number from queue
   */
  private async waitForBuildNumber(queueUrl: string, maxAttempts: number = 10): Promise<number | null> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const status = await this.jenkinsClient.getQueueItemStatus(queueUrl);
        if (status.buildNumber) {
          return status.buildNumber;
        }
        await this.delay(5000);
      } catch {
        await this.delay(5000);
      }
    }
    return null;
  }

  /**
   * Wait for build completion
   */
  private async waitForBuildCompletion(jobName: string, buildNumber: number, timeout?: number): Promise<any> {
    const maxTime = timeout || 30 * 60 * 1000; // 30 minutes default
    const startTime = Date.now();
    const pollInterval = 10000;

    while (Date.now() - startTime < maxTime) {
      const buildInfo = await this.jenkinsClient.getBuildStatus(jobName, buildNumber);
      if (buildInfo && !buildInfo.building) {
        return buildInfo;
      }
      await this.delay(pollInterval);
    }

    throw new Error(`Build timeout after ${maxTime}ms`);
  }

  /**
   * Generate Jenkinsfile for Docker build
   */
  private generateDockerBuildJenkinsfile(testPlan: TestPlan): string {
    return `
pipeline {
  agent any
  parameters {
    string(name: 'IMAGE_NAME', defaultValue: '')
    string(name: 'PROJECT_TYPE', defaultValue: '${testPlan.projectType}')
    string(name: 'COMMIT_HASH', defaultValue: 'HEAD')
    string(name: 'BRANCH', defaultValue: 'main')
  }
  stages {
    stage('Build Image') {
      steps {
        echo "Building Docker image: \${params.IMAGE_NAME}"
        sh """
          docker build -t \${params.IMAGE_NAME} \\
            --build-arg COMMIT_HASH=\${params.COMMIT_HASH} \\
            --build-arg BRANCH=\${params.BRANCH} \\
            .
        """
      }
    }
  }
  post {
    always {
      echo "Docker build completed"
    }
  }
}`;
  }

  /**
   * Generate Jenkinsfile for test stage
   */
  private generateTestStageJenkinsfile(testPlan: TestPlan, stage: TestStage): string {
    return `
pipeline {
  agent any
  parameters {
    string(name: 'PROJECT_ID', defaultValue: '${testPlan.projectId}')
    string(name: 'TEST_RUN_ID', defaultValue: '')
    string(name: 'TEST_TYPE', defaultValue: '${stage.name}')
    string(name: 'TEST_COMMAND', defaultValue: '${stage.command}')
    string(name: 'DOCKER_IMAGE', defaultValue: '${this.getBaseImage(testPlan.projectType)}')
    string(name: 'COMMIT_HASH', defaultValue: 'HEAD')
    string(name: 'BRANCH', defaultValue: 'main')
    string(name: 'ENVIRONMENT', defaultValue: 'test')
    string(name: 'COLLECT_COVERAGE', defaultValue: 'true')
  }
  stages {
    stage('Setup') {
      steps {
        echo "Setting up test environment for \${params.PROJECT_ID}"
        sh 'echo "Test run ID: \${params.TEST_RUN_ID}"'
      }
    }
    stage('Run Tests') {
      agent {
        docker {
          image "\${params.DOCKER_IMAGE}"
          args '-v $PWD:/app -w /app'
        }
      }
      steps {
        echo "Running \${params.TEST_TYPE} tests..."
        sh "\${params.TEST_COMMAND}"
      }
      post {
        always {
          junit allowEmptyResults: true, testResults: '**/test-results/*.xml'
          publishHTML(target: [
            allowMissing: true,
            alwaysLinkToLastBuild: true,
            keepAll: true,
            reportDir: 'coverage',
            reportFiles: 'index.html',
            reportName: 'Coverage Report'
          ])
        }
      }
    }
  }
  post {
    always {
      echo "Test stage \${params.TEST_TYPE} completed"
    }
  }
}`;
  }

  /**
   * Generate unique test run ID
   */
  private generateTestRunId(): string {
    return `test-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get active tests
   */
  getActiveTests(): Map<string, TestPlan> {
    return this.activeTests;
  }

  /**
   * Get test status
   */
  async getTestStatus(testRunId: string): Promise<{
    status: string;
    progress: number;
  } | null> {
    const testPlan = this.activeTests.get(testRunId);
    if (!testPlan) {
      return null;
    }

    // Calculate progress based on completed stages
    // This is a simplified version
    return {
      status: 'running',
      progress: 50
    };
  }
}
