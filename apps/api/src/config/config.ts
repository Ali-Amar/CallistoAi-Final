import dotenv from 'dotenv';
import { z } from 'zod';
import { getAdapterUrl } from './env-adapter.js';

dotenv.config();

// Configuration schema validation
const ConfigSchema = z.object({
  server: z.object({
    port: z.number().default(3000),
    nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  }),
  openRouter: z.object({
    apiKey: z.string(),
    model: z.string().default('minimax/minimax-m2:free'),
    siteUrl: z.string().url().optional(),
    siteName: z.string().optional(),
  }),
  kafka: z.object({
    brokers: z.array(z.string()),
    clientId: z.string().default('callisto-api'),
    buildTaskTopic: z.string().default('build_task'),
    buildEventsTopic: z.string().default('build_events'),
  }),
  redis: z.object({
    host: z.string().default('localhost'),
    port: z.number().default(6379),
    password: z.string().optional(),
    db: z.number().default(0),
  }),
  jenkins: z.object({
    url: z.string().url(),
    username: z.string(),
    apiToken: z.string(),
  }),
  agent: z.object({
    maxIterations: z.number().default(10),
    timeout: z.number().default(60000),
    verbose: z.boolean().default(true),
  }),
  logging: z.object({
    level: z.string().default('info'),
    filePath: z.string().default('./logs/api.log'),
  }),
});

export type AppConfig = z.infer<typeof ConfigSchema>;

/**
 * Load and validate application configuration
 */
export function loadConfig(): AppConfig {
  const config = {
    server: {
      port: parseInt(process.env.PORT || '3000', 10),
      nodeEnv: (process.env.NODE_ENV || 'development') as 'development' | 'production' | 'test',
    },
    openRouter: {
      apiKey: process.env.OPENROUTER_API_KEY || '',
      model: process.env.OPENROUTER_MODEL || 'minimax/minimax-m2:free',
      siteUrl: process.env.SITE_URL,
      siteName: process.env.SITE_NAME,
    },
    kafka: {
      brokers: getAdapterUrl('KAFKA_BROKERS', 'localhost:9092', 'remote-kafka-broker-url:9092').split(','),
      clientId: process.env.KAFKA_CLIENT_ID || 'callisto-api',
      buildTaskTopic: process.env.KAFKA_BUILD_TASK_TOPIC || 'build_task',
      buildEventsTopic: process.env.KAFKA_BUILD_EVENTS_TOPIC || 'build_events',
    },
    redis: {
      host: getAdapterUrl('REDIS_HOST', 'localhost', 'remote-redis-host.gcp.com'),
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0', 10),
    },
    jenkins: {
      url: getAdapterUrl('JENKINS_URL', 'http://localhost:8080', 'https://remote-jenkins-url.com'),
      username: process.env.JENKINS_USERNAME || 'admin',
      apiToken: process.env.JENKINS_API_TOKEN || '',
    },
    agent: {
      maxIterations: parseInt(process.env.AGENT_MAX_ITERATIONS || '10', 10),
      timeout: parseInt(process.env.AGENT_TIMEOUT || '60000', 10),
      verbose: process.env.AGENT_VERBOSE === 'true',
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info',
      filePath: process.env.LOG_FILE_PATH || './logs/api.log',
    },
  };

  return ConfigSchema.parse(config);
}

export const config = loadConfig();
