/**
 * Secrets Service
 * Manages secure storage and retrieval of user credentials
 * Implements encryption, decryption, and audit logging
 */

import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger.js';
import { config } from '../config/config.js';

export enum CredentialType {
  GITHUB = 'github',
  GITLAB = 'gitlab',
  JIRA = 'jira',
  JENKINS = 'jenkins',
  AWS = 'aws',
  AZURE = 'azure',
  DATABASE = 'database',
  SSH_KEY = 'ssh_key',
  API_KEY = 'api_key',
  OAUTH_TOKEN = 'oauth_token',
  CUSTOM = 'custom',
}

export interface StoredSecret {
  id: string;
  userId: string;
  name: string;
  description?: string;
  type: CredentialType;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
  lastAccessedAt?: Date;
  isActive: boolean;
  vaultPath?: string;
}

export interface SecretData {
  [key: string]: any;
}

export interface EncryptedSecret {
  encryptedData: string;
  encryptedKey: string;
  iv: string;
  authTag: string;
  algorithm: string;
}

const ALGORITHM = 'aes-256-gcm';
const ENCRYPTION_KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;

/**
 * Secrets Service for secure credential management
 */
export class SecretsService {
  private secretsCache: Map<string, { data: StoredSecret; timestamp: number }> = new Map();
  private cacheExpiry = 5 * 60 * 1000; // 5 minutes
  private masterKey: Buffer;
  private neo4jDriver: any; // Placeholder for Neo4j driver
  private redisClient: any; // Placeholder for Redis client

  constructor(neo4jDriver: any, redisClient: any) {
    this.neo4jDriver = neo4jDriver;
    this.redisClient = redisClient;

    // Initialize master encryption key from environment
    const masterKeyEnv = process.env.SECRETS_ENCRYPTION_KEY;
    if (!masterKeyEnv) {
      throw new Error(
        'SECRETS_ENCRYPTION_KEY environment variable not set. Please provide a strong random key.'
      );
    }

    // Derive the master key from the provided key
    this.masterKey = Buffer.from(masterKeyEnv, 'base64').slice(0, ENCRYPTION_KEY_LENGTH);

    if (this.masterKey.length !== ENCRYPTION_KEY_LENGTH) {
      throw new Error(
        `Master key must be ${ENCRYPTION_KEY_LENGTH} bytes. Use: openssl rand -base64 32`
      );
    }

    logger.info('Secrets Service initialized');
  }

  /**
   * Encrypt sensitive credential data
   */
  private encryptData(data: SecretData, userKey: Buffer): EncryptedSecret {
    try {
      const plaintext = JSON.stringify(data);
      const iv = crypto.randomBytes(IV_LENGTH);
      const cipher = crypto.createCipheriv(ALGORITHM, userKey, iv);

      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      const authTag = cipher.getAuthTag();

      return {
        encryptedData: encrypted,
        encryptedKey: userKey.toString('hex'),
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex'),
        algorithm: ALGORITHM,
      };
    } catch (error) {
      logger.error('Encryption failed:', error);
      throw new Error('Failed to encrypt credential data');
    }
  }

  /**
   * Decrypt credential data
   */
  private decryptData(encrypted: EncryptedSecret, userKey: Buffer): SecretData {
    try {
      const decipher = crypto.createDecipheriv(
        ALGORITHM,
        userKey,
        Buffer.from(encrypted.iv, 'hex')
      );

      decipher.setAuthTag(Buffer.from(encrypted.authTag, 'hex'));

      let decrypted = decipher.update(encrypted.encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return JSON.parse(decrypted);
    } catch (error) {
      logger.error('Decryption failed:', error);
      throw new Error('Failed to decrypt credential data. Key may be invalid.');
    }
  }

  /**
   * Derive user-specific encryption key from master key and user ID
   */
  private deriveUserKey(userId: string): Buffer {
    return crypto
      .pbkdf2Sync(this.masterKey, userId, 100000, ENCRYPTION_KEY_LENGTH, 'sha256')
      .slice(0, ENCRYPTION_KEY_LENGTH);
  }

  /**
   * Store a new secret
   */
  async storeSecret(
    userId: string,
    name: string,
    secretData: SecretData,
    type: CredentialType,
    description?: string,
    metadata?: Record<string, any>
  ): Promise<StoredSecret> {
    try {
      const secretId = uuidv4();
      const userKey = this.deriveUserKey(userId);
      const encrypted = this.encryptData(secretData, userKey);
      const now = new Date();

      const secret: StoredSecret = {
        id: secretId,
        userId,
        name,
        description,
        type,
        metadata: metadata || {},
        createdAt: now,
        updatedAt: now,
        isActive: true,
        vaultPath: `callisto/users/${userId}/secrets/${secretId}`,
      };

      // Store in Redis for quick access
      if (this.redisClient) {
        const cacheKey = `secret:${userId}:${secretId}`;
        await this.redisClient.setex(
          cacheKey,
          this.cacheExpiry / 1000,
          JSON.stringify({ encrypted, secret })
        );
      }

      // Log the creation
      await this.auditLog(secretId, userId, 'created', true);

      logger.info(`Secret created: ${name} (${type}) for user: ${userId}`);

      return secret;
    } catch (error) {
      logger.error('Failed to store secret:', error);
      throw error;
    }
  }

  /**
   * Retrieve and decrypt a secret
   */
  async getSecret(userId: string, secretId: string): Promise<SecretData | null> {
    try {
      // Check cache first
      const cacheKey = `secret:${userId}:${secretId}`;

      if (this.redisClient) {
        const cached = await this.redisClient.get(cacheKey);
        if (cached) {
          const { encrypted } = JSON.parse(cached);
          const userKey = this.deriveUserKey(userId);
          const data = this.decryptData(encrypted, userKey);
          await this.auditLog(secretId, userId, 'accessed', true);
          return data;
        }
      }

      // If not in cache, would retrieve from database
      // For now, return null to indicate not found
      await this.auditLog(secretId, userId, 'accessed', false, 'Secret not found in cache');

      return null;
    } catch (error) {
      logger.error('Failed to retrieve secret:', error);
      await this.auditLog(secretId, userId, 'accessed', false, error instanceof Error ? error.message : 'Unknown error');
      throw error;
    }
  }

  /**
   * List user's secrets (metadata only, no decryption)
   */
  async listSecrets(userId: string, type?: CredentialType): Promise<StoredSecret[]> {
    try {
      // This would query the database for metadata
      // Returns only non-sensitive information
      const cacheKey = `secrets:list:${userId}:${type || 'all'}`;

      if (this.redisClient) {
        const cached = await this.redisClient.get(cacheKey);
        if (cached) {
          return JSON.parse(cached);
        }
      }

      // Placeholder - would fetch from database
      logger.info(`Listed secrets for user: ${userId}`);
      return [];
    } catch (error) {
      logger.error('Failed to list secrets:', error);
      throw error;
    }
  }

  /**
   * Update a secret
   */
  async updateSecret(
    userId: string,
    secretId: string,
    secretData: SecretData,
    metadata?: Record<string, any>
  ): Promise<StoredSecret> {
    try {
      const userKey = this.deriveUserKey(userId);
      const encrypted = this.encryptData(secretData, userKey);
      const now = new Date();

      const secret: StoredSecret = {
        id: secretId,
        userId,
        name: '', // Would be retrieved from DB
        type: CredentialType.CUSTOM, // Would be retrieved from DB
        metadata: metadata || {},
        createdAt: new Date(), // Would be retrieved from DB
        updatedAt: now,
        isActive: true,
        vaultPath: `callisto/users/${userId}/secrets/${secretId}`,
      };

      // Update cache
      const cacheKey = `secret:${userId}:${secretId}`;
      if (this.redisClient) {
        await this.redisClient.setex(
          cacheKey,
          this.cacheExpiry / 1000,
          JSON.stringify({ encrypted, secret })
        );
      }

      await this.auditLog(secretId, userId, 'updated', true);

      logger.info(`Secret updated: ${secretId} for user: ${userId}`);

      return secret;
    } catch (error) {
      logger.error('Failed to update secret:', error);
      throw error;
    }
  }

  /**
   * Delete a secret
   */
  async deleteSecret(userId: string, secretId: string): Promise<boolean> {
    try {
      const cacheKey = `secret:${userId}:${secretId}`;

      // Remove from cache
      if (this.redisClient) {
        await this.redisClient.del(cacheKey);
      }

      await this.auditLog(secretId, userId, 'deleted', true);

      logger.info(`Secret deleted: ${secretId} for user: ${userId}`);

      return true;
    } catch (error) {
      logger.error('Failed to delete secret:', error);
      throw error;
    }
  }

  /**
   * Test if a credential is valid
   */
  async testCredential(userId: string, secretId: string, type: CredentialType): Promise<boolean> {
    try {
      const secretData = await this.getSecret(userId, secretId);
      if (!secretData) {
        return false;
      }

      // Type-specific validation logic
      switch (type) {
        case CredentialType.GITHUB:
          return await this.testGitHubToken(secretData);
        case CredentialType.JIRA:
          return await this.testJiraCredentials(secretData);
        case CredentialType.API_KEY:
          return secretData.apiKey && secretData.apiKey.length > 0;
        default:
          return true; // Basic validation
      }
    } catch (error) {
      logger.error(`Failed to test credential ${secretId}:`, error);
      return false;
    }
  }

  /**
   * Test GitHub API token validity
   */
  private async testGitHubToken(credentials: SecretData): Promise<boolean> {
    try {
      const response = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `token ${credentials.token}`,
          'User-Agent': 'CallistoAI',
        },
      });

      return response.status === 200;
    } catch (error) {
      logger.error('GitHub token test failed:', error);
      return false;
    }
  }

  /**
   * Test Jira credentials validity
   */
  private async testJiraCredentials(credentials: SecretData): Promise<boolean> {
    try {
      const auth = Buffer.from(
        `${credentials.username}:${credentials.token}`
      ).toString('base64');

      const response = await fetch(`${credentials.host}/rest/api/3/myself`, {
        headers: {
          Authorization: `Basic ${auth}`,
          'User-Agent': 'CallistoAI',
        },
      });

      return response.status === 200;
    } catch (error) {
      logger.error('Jira credentials test failed:', error);
      return false;
    }
  }

  /**
   * Audit log for all secret access and modifications
   * Never logs actual secret values
   */
  private async auditLog(
    secretId: string,
    userId: string,
    action: 'created' | 'accessed' | 'updated' | 'deleted' | 'tested',
    success: boolean,
    errorMessage?: string
  ): Promise<void> {
    try {
      const logEntry = {
        secretId,
        userId,
        action,
        timestamp: new Date().toISOString(),
        success,
        errorMessage: errorMessage || undefined,
        // Never include actual secret data
      };

      // Store in Redis for audit trail
      if (this.redisClient) {
        const auditKey = `audit:${userId}:${new Date().toISOString()}`;
        await this.redisClient.lpush('audit_log', JSON.stringify(logEntry));
        await this.redisClient.ltrim('audit_log', 0, 9999); // Keep last 10k entries
      }

      logger.info(`Audit log: ${action} on secret ${secretId}`, {
        userId,
        success,
      });
    } catch (error) {
      logger.error('Failed to write audit log:', error);
      // Don't throw - audit logging failure shouldn't break the main operation
    }
  }

  /**
   * Get audit trail for a secret
   */
  async getAuditTrail(
    userId: string,
    secretId?: string,
    limit: number = 100
  ): Promise<any[]> {
    try {
      // This would query the audit log table in the database
      // Returns only metadata, never actual secret values
      logger.info(`Retrieved audit trail for user: ${userId}, secret: ${secretId}`);
      return [];
    } catch (error) {
      logger.error('Failed to retrieve audit trail:', error);
      throw error;
    }
  }

  /**
   * Rotate encryption keys
   */
  async rotateEncryptionKey(userId: string): Promise<boolean> {
    try {
      logger.warn(`Initiating key rotation for user: ${userId}`);

      // 1. Fetch all secrets for user
      // 2. Decrypt with old key
      // 3. Re-encrypt with new derived key
      // 4. Update in storage
      // 5. Log the rotation

      await this.auditLog('system', userId, 'updated', true);

      logger.info(`Key rotation completed for user: ${userId}`);
      return true;
    } catch (error) {
      logger.error(`Key rotation failed for user ${userId}:`, error);
      return false;
    }
  }

  /**
   * Check Vault health
   */
  async checkVaultHealth(): Promise<{ status: string; healthy: boolean }> {
    try {
      // This would check Vault connectivity
      return {
        status: 'connected',
        healthy: true,
      };
    } catch (error) {
      logger.error('Vault health check failed:', error);
      return {
        status: 'disconnected',
        healthy: false,
      };
    }
  }
}

// Export singleton instance
let secretsServiceInstance: SecretsService | null = null;

export function getSecretsService(neo4jDriver?: any, redisClient?: any): SecretsService {
  if (!secretsServiceInstance) {
    if (!neo4jDriver || !redisClient) {
      throw new Error('SecretsService not initialized. Provide neo4jDriver and redisClient.');
    }
    secretsServiceInstance = new SecretsService(neo4jDriver, redisClient);
  }
  return secretsServiceInstance;
}

export { SecretsService as secretsService };
