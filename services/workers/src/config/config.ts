import dotenv from 'dotenv';
import { getAdapterUrl } from './env-adapter.js';

// Load environment variables from .env file
dotenv.config();

export interface WorkerConfig {
  jenkins: {
    url: string;
    username: string;
    apiToken: string;
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
    defaultJobToken?: string;
    mockMode?: boolean; // Enable mock mode to skip actual Jenkins calls
  };
  kafka: {
    brokers: string[];
    clientId: string;
    consumerGroupId: string;
    buildTaskTopic: string;
    buildEventTopic: string;
    retryOptions: {
      retries: number;
      initialRetryTime: number;
      maxRetryTime: number;
    };
  };
  redis: {
    host: string;
    port: number;
    password?: string;
    database: number;
    keyPrefix: string;
    ttl: {
      buildCache: number;
      skipCache: number;
      statusCache: number;
    };
  };
  audit: {
    enabled: boolean;
    logToFile: boolean;
    logFilePath: string;
    logToDatabase: boolean;
    databaseConfig?: {
      connectionString: string;
      tableName: string;
    };
    retention: {
      days: number;
      maxEntries: number;
    };
  };
  worker: {
    pollInterval: number;
    buildTimeout: number;
    maxConcurrentBuilds: number;
    healthCheckInterval: number;
  };
  logging: {
    level: string;
    enableFileLogging: boolean;
    logDirectory: string;
    maxFileSize: string;
    maxFiles: number;
  };
}

/**
 * Validate required environment variables
 */
function validateEnvVars(): void {
  const required = [
    'JENKINS_URL',
    'JENKINS_USERNAME',
    'JENKINS_API_TOKEN',
    'KAFKA_BROKERS',
    'REDIS_HOST'
  ];

  const missing = required.filter(envVar => !process.env[envVar]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

/**
 * Parse comma-separated string to array
 */
function parseStringArray(value: string | undefined, defaultValue: string[]): string[] {
  if (!value) return defaultValue;
  return value.split(',').map(item => item.trim());
}

/**
 * Parse string to number with default
 */
function parseNumber(value: string | undefined, defaultValue: number): number {
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Parse string to boolean with default
 */
function parseBoolean(value: string | undefined, defaultValue: boolean): boolean {
  if (!value) return defaultValue;
  return value.toLowerCase() === 'true';
}

/**
 * Load and validate configuration from environment variables
 */
export function loadConfig(): WorkerConfig {
  // Validate required environment variables
  validateEnvVars();

  const config: WorkerConfig = {
    jenkins: {
      url: getAdapterUrl('JENKINS_URL', 'http://localhost:8080', 'https://remote-jenkins-url.com'),
      username: process.env.JENKINS_USERNAME!,
      apiToken: process.env.JENKINS_API_TOKEN!,
      timeout: parseNumber(process.env.JENKINS_TIMEOUT, 30000),
      retryAttempts: parseNumber(process.env.JENKINS_RETRY_ATTEMPTS, 3),
      retryDelay: parseNumber(process.env.JENKINS_RETRY_DELAY, 2000),
      mockMode: parseBoolean(process.env.JENKINS_MOCK_MODE, false),
      ...(process.env.JENKINS_DEFAULT_JOB_TOKEN && { defaultJobToken: process.env.JENKINS_DEFAULT_JOB_TOKEN })
    },

    kafka: {
      brokers: parseStringArray(getAdapterUrl('KAFKA_BROKERS', 'localhost:9092', 'remote-kafka-broker-url:9092'), ['localhost:9092']),
      clientId: process.env.KAFKA_CLIENT_ID || 'callisto-workers',
      consumerGroupId: process.env.KAFKA_CONSUMER_GROUP_ID || 'callisto-build-workers',
      buildTaskTopic: process.env.KAFKA_BUILD_TASK_TOPIC || 'build_task',
      buildEventTopic: process.env.KAFKA_BUILD_EVENT_TOPIC || 'build_events',
      retryOptions: {
        retries: parseNumber(process.env.KAFKA_RETRIES, 5),
        initialRetryTime: parseNumber(process.env.KAFKA_INITIAL_RETRY_TIME, 100),
        maxRetryTime: parseNumber(process.env.KAFKA_MAX_RETRY_TIME, 30000)
      }
    },

    redis: {
      host: getAdapterUrl('REDIS_HOST', 'localhost', 'remote-redis-host.gcp.com'),
      port: parseNumber(process.env.REDIS_PORT, 6379),
      ...(process.env.REDIS_PASSWORD && { password: process.env.REDIS_PASSWORD }),
      database: parseNumber(process.env.REDIS_DATABASE, 0),
      keyPrefix: process.env.REDIS_KEY_PREFIX || 'callisto:',
      ttl: {
        buildCache: parseNumber(process.env.REDIS_BUILD_CACHE_TTL, 7 * 24 * 60 * 60), // 7 days
        skipCache: parseNumber(process.env.REDIS_SKIP_CACHE_TTL, 24 * 60 * 60),       // 24 hours
        statusCache: parseNumber(process.env.REDIS_STATUS_CACHE_TTL, 60 * 60)         // 1 hour
      }
    },

    audit: {
      enabled: parseBoolean(process.env.AUDIT_ENABLED, true),
      logToFile: parseBoolean(process.env.AUDIT_LOG_TO_FILE, true),
      logFilePath: process.env.AUDIT_LOG_FILE_PATH || 'logs/audit.log',
      logToDatabase: parseBoolean(process.env.AUDIT_LOG_TO_DATABASE, false),
      ...(process.env.AUDIT_DATABASE_CONNECTION && {
        databaseConfig: {
          connectionString: process.env.AUDIT_DATABASE_CONNECTION,
          tableName: process.env.AUDIT_DATABASE_TABLE || 'audit_events'
        }
      }),
      retention: {
        days: parseNumber(process.env.AUDIT_RETENTION_DAYS, 90),
        maxEntries: parseNumber(process.env.AUDIT_MAX_ENTRIES, 100000)
      }
    },

    worker: {
      pollInterval: parseNumber(process.env.WORKER_POLL_INTERVAL, 5000),
      buildTimeout: parseNumber(process.env.WORKER_BUILD_TIMEOUT, 300000), // 5 minutes
      maxConcurrentBuilds: parseNumber(process.env.WORKER_MAX_CONCURRENT_BUILDS, 5),
      healthCheckInterval: parseNumber(process.env.WORKER_HEALTH_CHECK_INTERVAL, 30000)
    },

    logging: {
      level: process.env.LOG_LEVEL || 'info',
      enableFileLogging: parseBoolean(process.env.LOG_ENABLE_FILE, true),
      logDirectory: process.env.LOG_DIRECTORY || 'logs',
      maxFileSize: process.env.LOG_MAX_FILE_SIZE || '5MB',
      maxFiles: parseNumber(process.env.LOG_MAX_FILES, 10)
    }
  };

  return config;
}

/**
 * Get default environment file content for reference
 */
export function getDefaultEnvContent(): string {
  return `# CallistoAI Workers Configuration

# Jenkins Configuration
JENKINS_URL=http://localhost:8080
JENKINS_USERNAME=your-jenkins-username
JENKINS_API_TOKEN=your-jenkins-api-token
JENKINS_TIMEOUT=30000
JENKINS_RETRY_ATTEMPTS=3
JENKINS_RETRY_DELAY=2000
JENKINS_DEFAULT_JOB_TOKEN=optional-default-token

# Kafka Configuration
KAFKA_BROKERS=localhost:9092
KAFKA_CLIENT_ID=callisto-workers
KAFKA_CONSUMER_GROUP_ID=callisto-build-workers
KAFKA_BUILD_TASK_TOPIC=build_task
KAFKA_BUILD_EVENT_TOPIC=build_events
KAFKA_RETRIES=5
KAFKA_INITIAL_RETRY_TIME=100
KAFKA_MAX_RETRY_TIME=30000

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DATABASE=0
REDIS_KEY_PREFIX=callisto:
REDIS_BUILD_CACHE_TTL=604800
REDIS_SKIP_CACHE_TTL=86400
REDIS_STATUS_CACHE_TTL=3600

# Audit Configuration
AUDIT_ENABLED=true
AUDIT_LOG_TO_FILE=true
AUDIT_LOG_FILE_PATH=logs/audit.log
AUDIT_LOG_TO_DATABASE=false
AUDIT_DATABASE_CONNECTION=
AUDIT_DATABASE_TABLE=audit_events
AUDIT_RETENTION_DAYS=90
AUDIT_MAX_ENTRIES=100000

# Worker Configuration
WORKER_POLL_INTERVAL=5000
WORKER_BUILD_TIMEOUT=300000
WORKER_MAX_CONCURRENT_BUILDS=5
WORKER_HEALTH_CHECK_INTERVAL=30000

# Logging Configuration
LOG_LEVEL=info
LOG_ENABLE_FILE=true
LOG_DIRECTORY=logs
LOG_MAX_FILE_SIZE=5MB
LOG_MAX_FILES=10

# Environment
NODE_ENV=development
`;
}

export default loadConfig;