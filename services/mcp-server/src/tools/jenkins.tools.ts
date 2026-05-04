import { z } from 'zod';

/**
 * Jenkins Tools - 12 tools for CI/CD operations
 * These tools expose Jenkins capabilities to LLMs via MCP
 */

export const jenkinsTool = {
  // 1. Trigger a Jenkins build
  trigger_build: {
    name: 'trigger_build',
    description: 'Trigger a Jenkins build job for a specific service and environment',
    inputSchema: z.object({
      service: z.string().describe('Service name (e.g., "api", "worker", "ui")'),
      branch: z.string().describe('Git branch to build (e.g., "main", "develop")'),
      environment: z.enum(['development', 'staging', 'production']).describe('Target environment'),
      parameters: z.record(z.string()).optional().describe('Optional build parameters')
    })
  },

  // 2. Get build status
  get_build_status: {
    name: 'get_build_status',
    description: 'Get the current status of a running or completed build',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name'),
      buildNumber: z.number().optional().describe('Specific build number (omit for latest)')
    })
  },

  // 3. Get build logs
  get_build_logs: {
    name: 'get_build_logs',
    description: 'Retrieve console output logs from a Jenkins build',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name'),
      buildNumber: z.number().describe('Build number'),
      startLine: z.number().optional().describe('Start line for log pagination (default: 0)'),
      maxLines: z.number().optional().describe('Max lines to retrieve (default: 1000)')
    })
  },

  // 4. Cancel a running build
  cancel_build: {
    name: 'cancel_build',
    description: 'Cancel a currently running Jenkins build',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name'),
      buildNumber: z.number().describe('Build number to cancel')
    })
  },

  // 5. List all Jenkins jobs
  list_jobs: {
    name: 'list_jobs',
    description: 'List all available Jenkins jobs with their status',
    inputSchema: z.object({
      filter: z.string().optional().describe('Filter jobs by name pattern')
    })
  },

  // 6. Get job configuration
  get_job_config: {
    name: 'get_job_config',
    description: 'Retrieve the XML configuration of a Jenkins job',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name')
    })
  },

  // 7. Get build artifacts
  get_build_artifacts: {
    name: 'get_build_artifacts',
    description: 'List artifacts produced by a build',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name'),
      buildNumber: z.number().describe('Build number')
    })
  },

  // 8. Get build parameters
  get_build_parameters: {
    name: 'get_build_parameters',
    description: 'Get the parameters used for a specific build',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name'),
      buildNumber: z.number().describe('Build number')
    })
  },

  // 9. Get queue information
  get_queue_info: {
    name: 'get_queue_info',
    description: 'Get information about jobs waiting in the Jenkins queue',
    inputSchema: z.object({})
  },

  // 10. Replay a build
  replay_build: {
    name: 'replay_build',
    description: 'Re-run a previous build with the same parameters',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name'),
      buildNumber: z.number().describe('Build number to replay')
    })
  },

  // 11. Get build test results
  get_build_test_results: {
    name: 'get_build_test_results',
    description: 'Retrieve test results from a build',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name'),
      buildNumber: z.number().describe('Build number')
    })
  },

  // 12. Get build history
  get_build_history: {
    name: 'get_build_history',
    description: 'Get the build history for a specific job',
    inputSchema: z.object({
      jobName: z.string().describe('Jenkins job name'),
      limit: z.number().optional().default(10).describe('Number of recent builds to retrieve')
    })
  }
};

export type JenkinsToolName = keyof typeof jenkinsTool;
