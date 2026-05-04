import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { logger } from '../utils/logger.js';

const PBKDF2_ITERATIONS = 210000;
const KEY_LENGTH = 32;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

const COMMON_FREE_EMAIL_PROVIDERS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'proton.me',
  'protonmail.com',
  'icloud.com',
]);

interface EncryptedPayload {
  cipherText: string;
  iv: string;
  authTag: string;
}

interface SessionInfo {
  key: Buffer;
  expiresAt: number;
}

interface AppConfigRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  key_salt: string;
  profile_cipher: string;
  profile_iv: string;
  profile_tag: string;
  created_at: string;
  updated_at: string;
}

interface SecretRow {
  id: string;
  name: string;
  type: string;
  description: string | null;
  metadata_json: string;
  cipher_text: string;
  iv: string;
  auth_tag: string;
  created_at: string;
  updated_at: string;
}

export interface LocalProfile {
  id: 'local-user';
  name: string;
  email: string;
  role: 'admin';
  createdAt: string;
  updatedAt: string;
}

export interface LocalSecretInput {
  name: string;
  type: string;
  description?: string;
  credentialData: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export interface LocalSecretMetadata {
  id: string;
  name: string;
  type: string;
  description?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

function toBase64(value: Buffer): string {
  return value.toString('base64');
}

function fromBase64(value: string): Buffer {
  return Buffer.from(value, 'base64');
}

export class LocalStoreService {
  private readonly db: Database.Database;
  private readonly dbPath: string;
  private readonly sessions = new Map<string, SessionInfo>();

  constructor() {
    const configuredPath = process.env.CALLISTO_SQLITE_PATH;
    this.dbPath = configuredPath
      ? path.resolve(configuredPath)
      : path.join(process.cwd(), 'storage', 'callisto-local.db');

    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });

    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.initializeSchema();

    logger.info('Local SQLite store initialized', { dbPath: this.dbPath });
  }

  getDatabasePath(): string {
    return this.dbPath;
  }

  isConfigured(): boolean {
    const row = this.db
      .prepare('SELECT COUNT(*) as count FROM app_config WHERE id = 1')
      .get() as { count?: number };
    return Boolean(row.count && row.count > 0);
  }

  setupConfiguration(name: string, email: string, password: string): { profile: LocalProfile; unlockToken: string } {
    if (this.isConfigured()) {
      throw new Error('Configuration already exists. Use load configuration instead.');
    }

    this.validateName(name);
    this.validateOfficialEmail(email);
    this.validatePassword(password);

    const now = new Date().toISOString();
    const passwordSalt = crypto.randomBytes(16);
    const keySalt = crypto.randomBytes(16);
    const passwordHash = this.hashPassword(password, passwordSalt);
    const key = this.deriveEncryptionKey(password, keySalt);

    const encryptedProfile = this.encryptJson(
      { name: name.trim(), email: email.trim().toLowerCase() },
      key
    );

    this.db
      .prepare(
        `INSERT INTO app_config (
          id, name, email, password_hash, password_salt, key_salt,
          profile_cipher, profile_iv, profile_tag, created_at, updated_at
        ) VALUES (
          1, @name, @email, @password_hash, @password_salt, @key_salt,
          @profile_cipher, @profile_iv, @profile_tag, @created_at, @updated_at
        )`
      )
      .run({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password_hash: toBase64(passwordHash),
        password_salt: toBase64(passwordSalt),
        key_salt: toBase64(keySalt),
        profile_cipher: encryptedProfile.cipherText,
        profile_iv: encryptedProfile.iv,
        profile_tag: encryptedProfile.authTag,
        created_at: now,
        updated_at: now,
      });

    const profile = this.buildProfile(name.trim(), email.trim().toLowerCase(), now, now);
    const unlockToken = this.createSession(key);

    return { profile, unlockToken };
  }

  loadConfiguration(password: string): { profile: LocalProfile; unlockToken: string } {
    const row = this.getConfigRow();
    if (!row) {
      throw new Error('No local configuration found. Please set up configuration first.');
    }

    const passwordSalt = fromBase64(row.password_salt);
    const expectedHash = fromBase64(row.password_hash);
    const providedHash = this.hashPassword(password, passwordSalt);

    if (!crypto.timingSafeEqual(expectedHash, providedHash)) {
      throw new Error('Invalid password. Unable to load local configuration.');
    }

    const key = this.deriveEncryptionKey(password, fromBase64(row.key_salt));
    const decrypted = this.decryptJson(
      {
        cipherText: row.profile_cipher,
        iv: row.profile_iv,
        authTag: row.profile_tag,
      },
      key
    ) as { name: string; email: string };

    const unlockToken = this.createSession(key);

    return {
      profile: this.buildProfile(decrypted.name, decrypted.email, row.created_at, row.updated_at),
      unlockToken,
    };
  }

  unloadConfiguration(unlockToken: string): void {
    this.sessions.delete(unlockToken);
  }

  getProfile(unlockToken: string): LocalProfile {
    const session = this.requireSession(unlockToken);
    const row = this.getConfigRow();

    if (!row) {
      throw new Error('No local configuration found.');
    }

    const profile = this.decryptJson(
      {
        cipherText: row.profile_cipher,
        iv: row.profile_iv,
        authTag: row.profile_tag,
      },
      session.key
    ) as { name: string; email: string };

    return this.buildProfile(profile.name, profile.email, row.created_at, row.updated_at);
  }

  updateProfile(
    unlockToken: string,
    updates: { name?: string; email?: string }
  ): LocalProfile {
    const session = this.requireSession(unlockToken);
    const row = this.getConfigRow();

    if (!row) {
      throw new Error('No local configuration found.');
    }

    const existing = this.decryptJson(
      {
        cipherText: row.profile_cipher,
        iv: row.profile_iv,
        authTag: row.profile_tag,
      },
      session.key
    ) as { name: string; email: string };

    const nextName = updates.name?.trim() || existing.name;
    const nextEmail = updates.email?.trim().toLowerCase() || existing.email;

    this.validateName(nextName);
    this.validateOfficialEmail(nextEmail);

    const encrypted = this.encryptJson({ name: nextName, email: nextEmail }, session.key);
    const now = new Date().toISOString();

    this.db
      .prepare(
        `UPDATE app_config
         SET name = @name,
             email = @email,
             profile_cipher = @profile_cipher,
             profile_iv = @profile_iv,
             profile_tag = @profile_tag,
             updated_at = @updated_at
         WHERE id = 1`
      )
      .run({
        name: nextName,
        email: nextEmail,
        profile_cipher: encrypted.cipherText,
        profile_iv: encrypted.iv,
        profile_tag: encrypted.authTag,
        updated_at: now,
      });

    return this.buildProfile(nextName, nextEmail, row.created_at, now);
  }

  changePassword(unlockToken: string, currentPassword: string, newPassword: string): void {
    this.requireSession(unlockToken);
    this.validatePassword(newPassword);

    const row = this.getConfigRow();
    if (!row) {
      throw new Error('No local configuration found.');
    }

    const currentPasswordSalt = fromBase64(row.password_salt);
    const expectedHash = fromBase64(row.password_hash);
    const providedHash = this.hashPassword(currentPassword, currentPasswordSalt);

    if (!crypto.timingSafeEqual(expectedHash, providedHash)) {
      throw new Error('Current password does not match.');
    }

    const oldKey = this.deriveEncryptionKey(currentPassword, fromBase64(row.key_salt));
    const newPasswordSalt = crypto.randomBytes(16);
    const newKeySalt = crypto.randomBytes(16);
    const newPasswordHash = this.hashPassword(newPassword, newPasswordSalt);
    const newKey = this.deriveEncryptionKey(newPassword, newKeySalt);

    const tx = this.db.transaction(() => {
      const currentProfile = this.decryptJson(
        {
          cipherText: row.profile_cipher,
          iv: row.profile_iv,
          authTag: row.profile_tag,
        },
        oldKey
      );

      const nextEncryptedProfile = this.encryptJson(currentProfile, newKey);
      const now = new Date().toISOString();

      this.db
        .prepare(
          `UPDATE app_config
           SET password_hash = @password_hash,
               password_salt = @password_salt,
               key_salt = @key_salt,
               profile_cipher = @profile_cipher,
               profile_iv = @profile_iv,
               profile_tag = @profile_tag,
               updated_at = @updated_at
           WHERE id = 1`
        )
        .run({
          password_hash: toBase64(newPasswordHash),
          password_salt: toBase64(newPasswordSalt),
          key_salt: toBase64(newKeySalt),
          profile_cipher: nextEncryptedProfile.cipherText,
          profile_iv: nextEncryptedProfile.iv,
          profile_tag: nextEncryptedProfile.authTag,
          updated_at: now,
        });

      const secretRows = this.db.prepare('SELECT * FROM secrets').all() as SecretRow[];
      const updateSecretStmt = this.db.prepare(
        `UPDATE secrets
         SET cipher_text = @cipher_text,
             iv = @iv,
             auth_tag = @auth_tag,
             updated_at = @updated_at
         WHERE id = @id`
      );

      for (const secret of secretRows) {
        const plainSecret = this.decryptJson(
          {
            cipherText: secret.cipher_text,
            iv: secret.iv,
            authTag: secret.auth_tag,
          },
          oldKey
        );

        const nextEncryptedSecret = this.encryptJson(plainSecret, newKey);
        updateSecretStmt.run({
          id: secret.id,
          cipher_text: nextEncryptedSecret.cipherText,
          iv: nextEncryptedSecret.iv,
          auth_tag: nextEncryptedSecret.authTag,
          updated_at: now,
        });
      }
    });

    tx();
    this.sessions.set(unlockToken, { key: newKey, expiresAt: Date.now() + SESSION_TTL_MS });
  }

  listSecrets(unlockToken: string): LocalSecretMetadata[] {
    this.requireSession(unlockToken);

    const rows = this.db
      .prepare('SELECT id, name, type, description, metadata_json, created_at, updated_at FROM secrets ORDER BY updated_at DESC')
      .all() as Array<Pick<SecretRow, 'id' | 'name' | 'type' | 'description' | 'metadata_json' | 'created_at' | 'updated_at'>>;

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      type: row.type,
      description: row.description || undefined,
      metadata: this.safeParseJson<Record<string, unknown>>(row.metadata_json, {}),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  createSecret(unlockToken: string, input: LocalSecretInput): LocalSecretMetadata {
    const session = this.requireSession(unlockToken);
    this.validateSecretInput(input);

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const encrypted = this.encryptJson(input.credentialData, session.key);

    this.db
      .prepare(
        `INSERT INTO secrets (
          id, name, type, description, metadata_json,
          cipher_text, iv, auth_tag, created_at, updated_at
        ) VALUES (
          @id, @name, @type, @description, @metadata_json,
          @cipher_text, @iv, @auth_tag, @created_at, @updated_at
        )`
      )
      .run({
        id,
        name: input.name.trim(),
        type: input.type,
        description: input.description || null,
        metadata_json: JSON.stringify(input.metadata || {}),
        cipher_text: encrypted.cipherText,
        iv: encrypted.iv,
        auth_tag: encrypted.authTag,
        created_at: now,
        updated_at: now,
      });

    return {
      id,
      name: input.name.trim(),
      type: input.type,
      description: input.description,
      metadata: input.metadata || {},
      createdAt: now,
      updatedAt: now,
    };
  }

  getSecret(
    unlockToken: string,
    secretId: string
  ): { metadata: LocalSecretMetadata; credentialData: Record<string, unknown> } | null {
    const session = this.requireSession(unlockToken);
    const row = this.db.prepare('SELECT * FROM secrets WHERE id = ?').get(secretId) as SecretRow | undefined;

    if (!row) {
      return null;
    }

    const credentialData = this.decryptJson(
      {
        cipherText: row.cipher_text,
        iv: row.iv,
        authTag: row.auth_tag,
      },
      session.key
    ) as Record<string, unknown>;

    return {
      metadata: {
        id: row.id,
        name: row.name,
        type: row.type,
        description: row.description || undefined,
        metadata: this.safeParseJson<Record<string, unknown>>(row.metadata_json, {}),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
      credentialData,
    };
  }

  updateSecret(
    unlockToken: string,
    secretId: string,
    input: { credentialData?: Record<string, unknown>; metadata?: Record<string, unknown>; name?: string; description?: string }
  ): LocalSecretMetadata | null {
    const session = this.requireSession(unlockToken);
    const row = this.db.prepare('SELECT * FROM secrets WHERE id = ?').get(secretId) as SecretRow | undefined;

    if (!row) {
      return null;
    }

    const now = new Date().toISOString();
    const nextName = input.name?.trim() || row.name;
    const nextDescription = input.description ?? row.description ?? undefined;
    const nextMetadata = input.metadata ?? this.safeParseJson<Record<string, unknown>>(row.metadata_json, {});

    if (nextName.length < 2) {
      throw new Error('Secret name must be at least 2 characters');
    }

    let cipherText = row.cipher_text;
    let iv = row.iv;
    let authTag = row.auth_tag;

    if (input.credentialData) {
      const encrypted = this.encryptJson(input.credentialData, session.key);
      cipherText = encrypted.cipherText;
      iv = encrypted.iv;
      authTag = encrypted.authTag;
    }

    this.db
      .prepare(
        `UPDATE secrets
         SET name = @name,
             description = @description,
             metadata_json = @metadata_json,
             cipher_text = @cipher_text,
             iv = @iv,
             auth_tag = @auth_tag,
             updated_at = @updated_at
         WHERE id = @id`
      )
      .run({
        id: secretId,
        name: nextName,
        description: nextDescription || null,
        metadata_json: JSON.stringify(nextMetadata || {}),
        cipher_text: cipherText,
        iv,
        auth_tag: authTag,
        updated_at: now,
      });

    return {
      id: secretId,
      name: nextName,
      type: row.type,
      description: nextDescription,
      metadata: nextMetadata,
      createdAt: row.created_at,
      updatedAt: now,
    };
  }

  deleteSecret(unlockToken: string, secretId: string): boolean {
    this.requireSession(unlockToken);
    const result = this.db.prepare('DELETE FROM secrets WHERE id = ?').run(secretId);
    return result.changes > 0;
  }

  testSecret(unlockToken: string, secretId: string): { isValid: boolean; message: string } {
    const secret = this.getSecret(unlockToken, secretId);
    if (!secret) {
      return { isValid: false, message: 'Secret not found' };
    }

    const values = Object.values(secret.credentialData || {});
    const hasValue = values.some((value) => typeof value === 'string' ? value.trim().length > 0 : value !== null && value !== undefined);

    if (!hasValue) {
      return { isValid: false, message: 'Credential fields are empty' };
    }

    return { isValid: true, message: 'Credential structure appears valid' };
  }

  private initializeSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS app_config (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        key_salt TEXT NOT NULL,
        profile_cipher TEXT NOT NULL,
        profile_iv TEXT NOT NULL,
        profile_tag TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS secrets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        description TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        cipher_text TEXT NOT NULL,
        iv TEXT NOT NULL,
        auth_tag TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_secrets_updated_at ON secrets(updated_at);
      CREATE INDEX IF NOT EXISTS idx_secrets_type ON secrets(type);
    `);
  }

  private getConfigRow(): AppConfigRow | null {
    const row = this.db.prepare('SELECT * FROM app_config WHERE id = 1').get() as AppConfigRow | undefined;
    return row || null;
  }

  private validateOfficialEmail(email: string): void {
    const normalized = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalized)) {
      throw new Error('Please provide a valid email address.');
    }
  }

  private validateName(name: string): void {
    if (name.trim().length < 2) {
      throw new Error('Name must be at least 2 characters long.');
    }
  }

  private validatePassword(password: string): void {
    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
  }

  private validateSecretInput(input: LocalSecretInput): void {
    if (input.name.trim().length < 2) {
      throw new Error('Secret name must be at least 2 characters long.');
    }

    if (!input.type || input.type.trim().length === 0) {
      throw new Error('Secret type is required.');
    }
  }

  private hashPassword(password: string, salt: Buffer): Buffer {
    return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha256');
  }

  private deriveEncryptionKey(password: string, salt: Buffer): Buffer {
    return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha256');
  }

  private encryptJson(payload: unknown, key: Buffer): EncryptedPayload {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

    const plainText = JSON.stringify(payload);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
      cipherText: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
    };
  }

  private decryptJson(payload: EncryptedPayload, key: Buffer): unknown {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, fromBase64(payload.iv));
    decipher.setAuthTag(fromBase64(payload.authTag));

    const decrypted = Buffer.concat([
      decipher.update(fromBase64(payload.cipherText)),
      decipher.final(),
    ]).toString('utf8');

    return JSON.parse(decrypted);
  }

  private createSession(key: Buffer): string {
    const token = crypto.randomUUID();
    this.sessions.set(token, {
      key,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    return token;
  }

  private requireSession(unlockToken: string): SessionInfo {
    const session = this.sessions.get(unlockToken);
    if (!session) {
      throw new Error('Configuration is locked. Use Load Configuration first.');
    }

    if (Date.now() > session.expiresAt) {
      this.sessions.delete(unlockToken);
      throw new Error('Configuration session expired. Please load configuration again.');
    }

    return session;
  }

  private safeParseJson<T>(value: string, fallback: T): T {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  private buildProfile(name: string, email: string, createdAt: string, updatedAt: string): LocalProfile {
    return {
      id: 'local-user',
      name,
      email,
      role: 'admin',
      createdAt,
      updatedAt,
    };
  }
}

export const localStoreService = new LocalStoreService();
