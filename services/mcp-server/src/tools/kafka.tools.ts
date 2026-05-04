import { z } from 'zod';

/**
 * Kafka Tools - 6 tools for message queue operations
 * These tools expose Kafka capabilities for task orchestration and monitoring
 */

export const kafkaTools = {
  // 1. Publish build task
  publish_build_task: {
    name: 'publish_build_task',
    description: 'Publish a build task to the Kafka queue for worker consumption',
    inputSchema: z.object({
      taskId: z.string().describe('Unique task identifier'),
      service: z.string().describe('Service name to build'),
      branch: z.string().describe('Git branch'),
      environment: z.enum(['development', 'staging', 'production']).describe('Target environment'),
      parameters: z.record(z.string()).optional().describe('Additional build parameters')
    })
  },

  // 2. Publish test task
  publish_test_task: {
    name: 'publish_test_task',
    description: 'Publish a test task to the Kafka queue',
    inputSchema: z.object({
      taskId: z.string().describe('Unique task identifier'),
      service: z.string().describe('Service name to test'),
      testType: z.enum(['unit', 'integration', 'e2e']).describe('Type of test to run'),
      branch: z.string().describe('Git branch')
    })
  },

  // 3. Get worker status
  get_worker_status: {
    name: 'get_worker_status',
    description: 'Get the status of Kafka workers (build/test workers)',
    inputSchema: z.object({
      workerType: z.enum(['build', 'test', 'all']).default('all').describe('Type of worker')
    })
  },

  // 4. Get task queue depth
  get_task_queue_depth: {
    name: 'get_task_queue_depth',
    description: 'Get the number of pending tasks in Kafka queues',
    inputSchema: z.object({
      topic: z.enum(['build_task', 'test_task', 'build_events', 'all']).default('all').describe('Kafka topic to check')
    })
  },

  // 5. Get recent build events
  get_recent_build_events: {
    name: 'get_recent_build_events',
    description: 'Retrieve recent build events from the Kafka event stream',
    inputSchema: z.object({
      service: z.string().optional().describe('Filter by service name'),
      eventType: z.enum(['started', 'completed', 'failed', 'all']).default('all').describe('Event type filter'),
      limit: z.number().optional().default(20).describe('Number of events to retrieve')
    })
  },

  // 6. Get task status
  get_task_status: {
    name: 'get_task_status',
    description: 'Get the status of a specific task by task ID',
    inputSchema: z.object({
      taskId: z.string().describe('Task identifier')
    })
  }
};

export type KafkaToolName = keyof typeof kafkaTools;
