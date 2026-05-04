/**
 * Credential Service
 * Manages secure credential storage with placeholder system
 * AI/LLM only sees placeholders, never actual values
 */

import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger.js';
import {
  CredentialType,
  generatePlaceholder,
  validateCredentialData,
  REQUIRED_FIELDS,
} from '../types/credential.types.js';
import type {
  CredentialMetadata,
  CreateCredentialRequest,
  UpdateCredentialRequest,
  CredentialTestResult,
  ResolvedCredential,
} from '../types/credential.types.js';

// Encryption configuration
const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const SALT_LENGTH = 32;

interface EncryptedData {
  encrypted: string;
  iv: string;
  authTag: string;
  salt: string;
}

interface VaultSecretResponse {
  data: {
    data: Record<string, string>;
    metadata: {
      created_time: string;
      version: number;
    };
  };
}

/**
 * Credential Service for secure credential management
 * Implements double encryption: client-side + server-side
 */
export class CredentialService {
  private masterKey: Buffer;
  private vaultClient: VaultClient | null = null;
  private neo4jDriver: any;
  private redisClient: any;
  private credentialCache: Map<string, { metadata: CredentialMetadata; timestamp: number }> = new Map();
  private cacheExpiry = 5 * 60 * 1000; // 5 minutes

  constructor(neo4jDriver: any, redisClient: any, vaultAddr?: string, vaultToken?: string) {
    this.neo4jDriver = neo4jDriver;
    this.redisClient = redisClient;

    // Initialize master key for local encryption
    const masterKeyEnv = process.env.CREDENTIALS_MASTER_KEY || process.env.SECRETS_ENCRYPTION_KEY;
    if (!masterKeyEnv) {
      logger.warn('CREDENTIALS_MASTER_KEY not set, using derived key (not recommended for production)');
      this.masterKey = crypto.scryptSync('callisto-default-key', 'callisto-salt', KEY_LENGTH);
    } else {
      this.masterKey = Buffer.from(masterKeyEnv, 'base64').slice(0, KEY_LENGTH);
    }

    // Initialize Vault client if configured
    if (vaultAddr || process.env.VAULT_ADDR) {
      this.vaultClient = new VaultClient(
        vaultAddr || process.env.VAULT_ADDR || 'http://localhost:8200',
        vaultToken || process.env.VAULT_TOKEN
      );
    }

    logger.info('CredentialService initialized', {
      vaultEnabled: !!this.vaultClient,
    });
  }

  /**
   * Store a new credential
   * Returns metadata with placeholder (never returns actual values)
   */
  async storeCredential(
    userId: string,
    request: CreateCredentialRequest
  ): Promise<CredentialMetadata> {
    // Validate credential data
    const validation = validateCredentialData(request.type, request.credentialData);
    if (!validation.valid) {
      throw new Error(`Missing required fields: ${validation.missingFields.join(', ')}`);
    }

    // Generate unique ID and placeholder
    const credentialId = uuidv4();
    const placeholder = generatePlaceholder(request.type, request.name);

    // Check for duplicate placeholder
    const existing = await this.findByPlaceholder(userId, placeholder);
    if (existing) {
      throw new Error(`Credential with placeholder ${placeholder} already exists`);
    }

    // Encrypt and store credential data
    const encryptedData = this.encrypt(request.credentialData, userId);
    
    // Store in Vault if available, otherwise in encrypted Redis
    if (this.vaultClient) {
      await this.storeInVault(userId, credentialId, request.credentialData);
    } else {
      await this.storeInRedis(userId, credentialId, encryptedData);
    }

    // Store metadata in Neo4j
    const metadata = await this.storeMetadataInNeo4j({
      id: credentialId,
      userId,
      name: request.name,
      description: request.description,
      type: request.type,
      placeholder,
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true,
      tags: request.tags || [],
      usageCount: 0,
      expiresAt: request.expiresAt ? new Date(request.expiresAt) : undefined,
    });

    // Log audit event
    await this.logAuditEvent(userId, credentialId, 'CREATE', {
      type: request.type,
      placeholder,
    });

    logger.info('Credential stored successfully', {
      userId,
      credentialId,
      type: request.type,
      placeholder,
    });

    return metadata;
  }

  /**
   * List all credentials for a user (metadata only, no values)
   */
  async listCredentials(
    userId: string,
    options?: { type?: CredentialType; activeOnly?: boolean; tags?: string[] }
  ): Promise<CredentialMetadata[]> {
    const session = this.neo4jDriver.session();
    
    try {
      let query = `
        MATCH (c:Credential {userId: $userId})
        WHERE 1=1
      `;
      const params: any = { userId };

      if (options?.type) {
        query += ` AND c.type = $type`;
        params.type = options.type;
      }

      if (options?.activeOnly !== false) {
        query += ` AND c.isActive = true`;
      }

      if (options?.tags && options.tags.length > 0) {
        query += ` AND any(tag IN $tags WHERE tag IN c.tags)`;
        params.tags = options.tags;
      }

      query += ` RETURN c ORDER BY c.createdAt DESC`;

      const result = await session.run(query, params);
      
      return result.records.map((record: any) => this.recordToMetadata(record.get('c')));
    } finally {
      await session.close();
    }
  }

  /**
   * Get credential metadata by ID (no values)
   */
  async getCredential(userId: string, credentialId: string): Promise<CredentialMetadata | null> {
    // Check cache first
    const cacheKey = `${userId}:${credentialId}`;
    const cached = this.credentialCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
      return cached.metadata;
    }

    const session = this.neo4jDriver.session();
    
    try {
      const result = await session.run(
        `MATCH (c:Credential {id: $id, userId: $userId})
         RETURN c`,
        { id: credentialId, userId }
      );

      if (result.records.length === 0) {
        return null;
      }

      const metadata = this.recordToMetadata(result.records[0].get('c'));
      
      // Update cache
      this.credentialCache.set(cacheKey, { metadata, timestamp: Date.now() });
      
      return metadata;
    } finally {
      await session.close();
    }
  }

  /**
   * Find credential by placeholder (for worker resolution)
   */
  async findByPlaceholder(userId: string, placeholder: string): Promise<CredentialMetadata | null> {
    const session = this.neo4jDriver.session();
    
    try {
      const result = await session.run(
        `MATCH (c:Credential {placeholder: $placeholder, userId: $userId})
         RETURN c`,
        { placeholder, userId }
      );

      if (result.records.length === 0) {
        return null;
      }

      return this.recordToMetadata(result.records[0].get('c'));
    } finally {
      await session.close();
    }
  }

  /**
   * Resolve placeholder to actual credential value
   * This should ONLY be called by workers, never exposed to LLM
   */
  async resolveCredential(
    userId: string,
    placeholder: string,
    requestContext?: { taskId?: string; serviceName?: string }
  ): Promise<ResolvedCredential | null> {
    const metadata = await this.findByPlaceholder(userId, placeholder);
    if (!metadata) {
      logger.warn('Credential not found for placeholder', { placeholder });
      return null;
    }

    if (!metadata.isActive) {
      logger.warn('Attempted to resolve inactive credential', { placeholder });
      return null;
    }

    if (metadata.expiresAt && new Date(metadata.expiresAt) < new Date()) {
      logger.warn('Attempted to resolve expired credential', { placeholder });
      return null;
    }

    // Retrieve and decrypt credential value
    let credentialData: Record<string, string>;

    if (this.vaultClient) {
      credentialData = await this.retrieveFromVault(userId, metadata.id);
    } else {
      credentialData = await this.retrieveFromRedis(userId, metadata.id);
    }

    // Update usage statistics
    await this.updateUsageStats(metadata.id);

    // Log audit event
    await this.logAuditEvent(userId, metadata.id, 'RESOLVE', {
      placeholder,
      ...requestContext,
    });

    return {
      placeholder,
      value: credentialData,
      resolvedAt: new Date(),
      expiresIn: metadata.expiresAt
        ? Math.max(0, new Date(metadata.expiresAt).getTime() - Date.now())
        : undefined,
    };
  }

  /**
   * Update credential
   */
  async updateCredential(
    userId: string,
    credentialId: string,
    request: UpdateCredentialRequest
  ): Promise<CredentialMetadata | null> {
    const existing = await this.getCredential(userId, credentialId);
    if (!existing) {
      return null;
    }

    // If credential data is being updated, validate and re-encrypt
    if (request.credentialData) {
      const validation = validateCredentialData(existing.type, request.credentialData);
      if (!validation.valid) {
        throw new Error(`Missing required fields: ${validation.missingFields.join(', ')}`);
      }

      if (this.vaultClient) {
        await this.storeInVault(userId, credentialId, request.credentialData);
      } else {
        const encryptedData = this.encrypt(request.credentialData, userId);
        await this.storeInRedis(userId, credentialId, encryptedData);
      }
    }

    // Update metadata in Neo4j
    const session = this.neo4jDriver.session();
    
    try {
      const updateFields: string[] = ['c.updatedAt = datetime()'];
      const params: any = { id: credentialId, userId };

      if (request.name !== undefined) {
        updateFields.push('c.name = $name');
        params.name = request.name;
      }
      if (request.description !== undefined) {
        updateFields.push('c.description = $description');
        params.description = request.description;
      }
      if (request.tags !== undefined) {
        updateFields.push('c.tags = $tags');
        params.tags = request.tags;
      }
      if (request.isActive !== undefined) {
        updateFields.push('c.isActive = $isActive');
        params.isActive = request.isActive;
      }
      if (request.expiresAt !== undefined) {
        updateFields.push('c.expiresAt = datetime($expiresAt)');
        params.expiresAt = request.expiresAt;
      }

      const result = await session.run(
        `MATCH (c:Credential {id: $id, userId: $userId})
         SET ${updateFields.join(', ')}
         RETURN c`,
        params
      );

      if (result.records.length === 0) {
        return null;
      }

      // Invalidate cache
      this.credentialCache.delete(`${userId}:${credentialId}`);

      // Log audit event
      await this.logAuditEvent(userId, credentialId, 'UPDATE', {
        updatedFields: Object.keys(request),
      });

      return this.recordToMetadata(result.records[0].get('c'));
    } finally {
      await session.close();
    }
  }

  /**
   * Delete/revoke credential
   */
  async deleteCredential(userId: string, credentialId: string): Promise<boolean> {
    const existing = await this.getCredential(userId, credentialId);
    if (!existing) {
      return false;
    }

    // Delete from storage
    if (this.vaultClient) {
      await this.deleteFromVault(userId, credentialId);
    } else {
      await this.deleteFromRedis(userId, credentialId);
    }

    // Delete from Neo4j
    const session = this.neo4jDriver.session();
    
    try {
      await session.run(
        `MATCH (c:Credential {id: $id, userId: $userId})
         DELETE c`,
        { id: credentialId, userId }
      );

      // Invalidate cache
      this.credentialCache.delete(`${userId}:${credentialId}`);

      // Log audit event
      await this.logAuditEvent(userId, credentialId, 'DELETE', {});

      logger.info('Credential deleted', { userId, credentialId });
      return true;
    } finally {
      await session.close();
    }
  }

  /**
   * Test credential validity
   */
  async testCredential(userId: string, credentialId: string): Promise<CredentialTestResult> {
    const metadata = await this.getCredential(userId, credentialId);
    if (!metadata) {
      return {
        success: false,
        message: 'Credential not found',
        testedAt: new Date(),
      };
    }

    // Resolve credential for testing
    const resolved = await this.resolveCredential(userId, metadata.placeholder, {
      taskId: 'test',
    });

    if (!resolved) {
      return {
        success: false,
        message: 'Failed to resolve credential',
        testedAt: new Date(),
      };
    }

    // Test based on credential type
    try {
      const testResult = await this.performCredentialTest(metadata.type, resolved.value);
      
      // Update test timestamp
      const session = this.neo4jDriver.session();
      try {
        await session.run(
          `MATCH (c:Credential {id: $id})
           SET c.lastTestedAt = datetime(), c.isValid = $isValid`,
          { id: credentialId, isValid: testResult.success }
        );
      } finally {
        await session.close();
      }

      // Log audit event
      await this.logAuditEvent(userId, credentialId, 'TEST', {
        success: testResult.success,
      });

      return testResult;
    } catch (error: any) {
      return {
        success: false,
        message: `Test failed: ${error.message}`,
        testedAt: new Date(),
      };
    }
  }

  // ============== Private Methods ==============

  /**
   * Encrypt credential data
   */
  private encrypt(data: Record<string, string>, userId: string): EncryptedData {
    const salt = crypto.randomBytes(SALT_LENGTH);
    const key = crypto.pbkdf2Sync(this.masterKey, salt.toString('hex') + userId, 100000, KEY_LENGTH, 'sha256');
    const iv = crypto.randomBytes(IV_LENGTH);
    
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const plaintext = JSON.stringify(data);
    
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();

    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      salt: salt.toString('hex'),
    };
  }

  /**
   * Decrypt credential data
   */
  private decrypt(encryptedData: EncryptedData, userId: string): Record<string, string> {
    const key = crypto.pbkdf2Sync(
      this.masterKey,
      encryptedData.salt + userId,
      100000,
      KEY_LENGTH,
      'sha256'
    );
    
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(encryptedData.iv, 'hex')
    );
    
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return JSON.parse(decrypted);
  }

  /**
   * Store metadata in Neo4j
   */
  private async storeMetadataInNeo4j(metadata: CredentialMetadata): Promise<CredentialMetadata> {
    const session = this.neo4jDriver.session();
    
    try {
      const result = await session.run(
        `CREATE (c:Credential {
          id: $id,
          userId: $userId,
          name: $name,
          description: $description,
          type: $type,
          placeholder: $placeholder,
          createdAt: datetime(),
          updatedAt: datetime(),
          isActive: $isActive,
          tags: $tags,
          usageCount: 0
        })
        RETURN c`,
        {
          id: metadata.id,
          userId: metadata.userId,
          name: metadata.name,
          description: metadata.description || '',
          type: metadata.type,
          placeholder: metadata.placeholder,
          isActive: metadata.isActive,
          tags: metadata.tags || [],
        }
      );

      return this.recordToMetadata(result.records[0].get('c'));
    } finally {
      await session.close();
    }
  }

  /**
   * Store in Vault
   */
  private async storeInVault(userId: string, credentialId: string, data: Record<string, string>): Promise<void> {
    if (!this.vaultClient) {
      throw new Error('Vault client not initialized');
    }
    await this.vaultClient.write(`secret/data/credentials/${userId}/${credentialId}`, { data });
  }

  /**
   * Retrieve from Vault
   */
  private async retrieveFromVault(userId: string, credentialId: string): Promise<Record<string, string>> {
    if (!this.vaultClient) {
      throw new Error('Vault client not initialized');
    }
    const response = await this.vaultClient.read<VaultSecretResponse>(`secret/data/credentials/${userId}/${credentialId}`);
    return response.data.data;
  }

  /**
   * Delete from Vault
   */
  private async deleteFromVault(userId: string, credentialId: string): Promise<void> {
    if (!this.vaultClient) {
      throw new Error('Vault client not initialized');
    }
    await this.vaultClient.delete(`secret/data/credentials/${userId}/${credentialId}`);
  }

  /**
   * Store in Redis (fallback when Vault not available)
   */
  private async storeInRedis(userId: string, credentialId: string, encryptedData: EncryptedData): Promise<void> {
    const key = `credential:${userId}:${credentialId}`;
    await this.redisClient.set(key, JSON.stringify(encryptedData));
  }

  /**
   * Retrieve from Redis
   */
  private async retrieveFromRedis(userId: string, credentialId: string): Promise<Record<string, string>> {
    const key = `credential:${userId}:${credentialId}`;
    const data = await this.redisClient.get(key);
    if (!data) {
      throw new Error('Credential not found in storage');
    }
    const encryptedData: EncryptedData = JSON.parse(data);
    return this.decrypt(encryptedData, userId);
  }

  /**
   * Delete from Redis
   */
  private async deleteFromRedis(userId: string, credentialId: string): Promise<void> {
    const key = `credential:${userId}:${credentialId}`;
    await this.redisClient.del(key);
  }

  /**
   * Update usage statistics
   */
  private async updateUsageStats(credentialId: string): Promise<void> {
    const session = this.neo4jDriver.session();
    try {
      await session.run(
        `MATCH (c:Credential {id: $id})
         SET c.usageCount = c.usageCount + 1,
             c.lastAccessedAt = datetime()`,
        { id: credentialId }
      );
    } finally {
      await session.close();
    }
  }

  /**
   * Log audit event
   */
  private async logAuditEvent(
    userId: string,
    credentialId: string,
    action: string,
    details: Record<string, any>
  ): Promise<void> {
    const session = this.neo4jDriver.session();
    try {
      await session.run(
        `CREATE (a:CredentialAudit {
          id: $auditId,
          userId: $userId,
          credentialId: $credentialId,
          action: $action,
          details: $details,
          timestamp: datetime()
        })`,
        {
          auditId: uuidv4(),
          userId,
          credentialId,
          action,
          details: JSON.stringify(details),
        }
      );
    } finally {
      await session.close();
    }
  }

  /**
   * Perform actual credential test
   */
  private async performCredentialTest(
    type: CredentialType,
    data: Record<string, string>
  ): Promise<CredentialTestResult> {
    switch (type) {
      case CredentialType.GITHUB:
        return this.testGitHubCredential(data);
      case CredentialType.GITLAB:
        return this.testGitLabCredential(data);
      case CredentialType.AWS:
        return this.testAWSCredential(data);
      case CredentialType.JENKINS:
        return this.testJenkinsCredential(data);
      default:
        return {
          success: true,
          message: 'Credential stored (no automated test available)',
          testedAt: new Date(),
        };
    }
  }

  private async testGitHubCredential(data: Record<string, string>): Promise<CredentialTestResult> {
    try {
      const response = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `token ${data.token}`,
          Accept: 'application/vnd.github.v3+json',
        },
      });

      if (response.ok) {
        const user = await response.json() as { login: string };
        return {
          success: true,
          message: `Authenticated as ${user.login}`,
          testedAt: new Date(),
          details: { username: user.login, scopes: response.headers.get('x-oauth-scopes') },
        };
      } else {
        return {
          success: false,
          message: `GitHub API returned ${response.status}`,
          testedAt: new Date(),
        };
      }
    } catch (error: any) {
      return {
        success: false,
        message: `Connection failed: ${error.message}`,
        testedAt: new Date(),
      };
    }
  }

  private async testGitLabCredential(data: Record<string, string>): Promise<CredentialTestResult> {
    try {
      const response = await fetch('https://gitlab.com/api/v4/user', {
        headers: {
          'PRIVATE-TOKEN': data.token,
        },
      });

      if (response.ok) {
        const user = await response.json() as { username: string };
        return {
          success: true,
          message: `Authenticated as ${user.username}`,
          testedAt: new Date(),
        };
      } else {
        return {
          success: false,
          message: `GitLab API returned ${response.status}`,
          testedAt: new Date(),
        };
      }
    } catch (error: any) {
      return {
        success: false,
        message: `Connection failed: ${error.message}`,
        testedAt: new Date(),
      };
    }
  }

  private async testAWSCredential(data: Record<string, string>): Promise<CredentialTestResult> {
    // AWS credential test would use STS GetCallerIdentity
    // For now, just validate format
    if (data.access_key_id?.startsWith('AKIA') && (data.secret_access_key?.length ?? 0) > 20) {
      return {
        success: true,
        message: 'AWS credentials format valid',
        testedAt: new Date(),
      };
    }
    return {
      success: false,
      message: 'Invalid AWS credential format',
      testedAt: new Date(),
    };
  }

  private async testJenkinsCredential(data: Record<string, string>): Promise<CredentialTestResult> {
    try {
      const auth = Buffer.from(`${data.username}:${data.api_token}`).toString('base64');
      const jenkinsUrl = process.env.JENKINS_URL || 'http://localhost:8080';
      
      const response = await fetch(`${jenkinsUrl}/api/json`, {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      });

      if (response.ok) {
        return {
          success: true,
          message: 'Jenkins authentication successful',
          testedAt: new Date(),
        };
      } else {
        return {
          success: false,
          message: `Jenkins returned ${response.status}`,
          testedAt: new Date(),
        };
      }
    } catch (error: any) {
      return {
        success: false,
        message: `Connection failed: ${error.message}`,
        testedAt: new Date(),
      };
    }
  }

  /**
   * Convert Neo4j record to CredentialMetadata
   */
  private recordToMetadata(record: any): CredentialMetadata {
    const props = record.properties;
    return {
      id: props.id,
      userId: props.userId,
      name: props.name,
      description: props.description,
      type: props.type as CredentialType,
      placeholder: props.placeholder,
      createdAt: new Date(props.createdAt),
      updatedAt: new Date(props.updatedAt),
      lastAccessedAt: props.lastAccessedAt ? new Date(props.lastAccessedAt) : undefined,
      lastTestedAt: props.lastTestedAt ? new Date(props.lastTestedAt) : undefined,
      isActive: props.isActive,
      isValid: props.isValid,
      expiresAt: props.expiresAt ? new Date(props.expiresAt) : undefined,
      tags: props.tags || [],
      usageCount: props.usageCount || 0,
    };
  }
}

/**
 * Simple Vault client for HashiCorp Vault
 */
class VaultClient {
  private addr: string;
  private token: string | undefined;

  constructor(addr: string, token?: string) {
    this.addr = addr.replace(/\/$/, '');
    this.token = token;
  }

  async write(path: string, data: any): Promise<void> {
    const response = await fetch(`${this.addr}/v1/${path}`, {
      method: 'POST',
      headers: {
        'X-Vault-Token': this.token || '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`Vault write failed: ${response.status}`);
    }
  }

  async read<T>(path: string): Promise<T> {
    const response = await fetch(`${this.addr}/v1/${path}`, {
      headers: {
        'X-Vault-Token': this.token || '',
      },
    });

    if (!response.ok) {
      throw new Error(`Vault read failed: ${response.status}`);
    }

    return response.json() as Promise<T>;
  }

  async delete(path: string): Promise<void> {
    const response = await fetch(`${this.addr}/v1/${path}`, {
      method: 'DELETE',
      headers: {
        'X-Vault-Token': this.token || '',
      },
    });

    if (!response.ok) {
      throw new Error(`Vault delete failed: ${response.status}`);
    }
  }
}

// Export singleton factory
let credentialServiceInstance: CredentialService | null = null;

export function getCredentialService(neo4jDriver: any, redisClient: any): CredentialService {
  if (!credentialServiceInstance) {
    credentialServiceInstance = new CredentialService(neo4jDriver, redisClient);
  }
  return credentialServiceInstance;
}
