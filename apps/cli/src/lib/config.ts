/**
 * CLI Configuration Management
 * Handles loading and saving CLI configuration
 */

import Conf from 'conf';
import chalk from 'chalk';

export interface CallistoConfig {
  apiUrl: string;
  apiKey?: string;
  defaultEnvironment: string;
  defaultPlatform: string;
  autoUpdate: boolean;
  colorOutput: boolean;
  verbose: boolean;
  lastProject?: string;
}

export type ConfigKey = keyof CallistoConfig;

const DEFAULT_CONFIG: CallistoConfig = {
  apiUrl: 'http://localhost:3000',
  defaultEnvironment: 'development',
  defaultPlatform: 'cloudrun',
  autoUpdate: true,
  colorOutput: true,
  verbose: false,
};

let configStore: Conf<CallistoConfig>;

/**
 * Initialize and load configuration
 */
export function loadConfig(): CallistoConfig {
  if (!configStore) {
    configStore = new Conf<CallistoConfig>({
      projectName: 'callisto',
      defaults: DEFAULT_CONFIG,
    });
  }
  return configStore.store as CallistoConfig;
}

/**
 * Get a specific config value
 */
export function getConfig<K extends keyof CallistoConfig>(key: K): CallistoConfig[K] {
  if (!configStore) loadConfig();
  return configStore.get(key);
}

/**
 * Set a specific config value
 */
export function setConfig<K extends keyof CallistoConfig>(
  key: K,
  value: CallistoConfig[K]
): void {
  if (!configStore) loadConfig();
  configStore.set(key, value);
}

/**
 * Get all config values
 */
export function getAllConfig(): CallistoConfig {
  if (!configStore) loadConfig();
  return configStore.store as CallistoConfig;
}

/**
 * Reset configuration to defaults
 */
export function resetConfig(): void {
  if (!configStore) loadConfig();
  configStore.clear();
  Object.entries(DEFAULT_CONFIG).forEach(([key, value]) => {
    configStore.set(key as keyof CallistoConfig, value);
  });
}

/**
 * Get config file path
 */
export function getConfigPath(): string {
  if (!configStore) loadConfig();
  return configStore.path;
}

/**
 * Validate configuration has required values
 */
export function validateConfig(): { valid: boolean; errors: string[] } {
  const config = loadConfig();
  const errors: string[] = [];

  if (!config.apiUrl) {
    errors.push('API URL is not configured. Run: callisto config set api-url <url>');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Display current configuration
 */
export function displayConfig(): void {
  const config = getAllConfig();
  console.log(chalk.cyan('\n📋 Current Configuration:\n'));
  Object.entries(config).forEach(([key, value]) => {
    const displayValue = key === 'apiKey' && value ? '***hidden***' : String(value);
    console.log(`  ${chalk.gray(key)}: ${chalk.white(displayValue)}`);
  });
  console.log(chalk.gray(`\n  Config file: ${getConfigPath()}\n`));
}
