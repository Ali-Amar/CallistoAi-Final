/**
 * useSecrets Hook
 * Custom hook for managing secrets in the frontend
 */

import { useState, useCallback } from 'react';
import crypto from 'crypto-js';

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

interface Credential {
  id: string;
  name: string;
  type: CredentialType;
  description?: string;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt?: string;
  isActive: boolean;
}

interface EncryptedCredential {
  encryptedData: string;
  iv: string;
  salt: string;
  algorithm: string;
}

const ALGORITHM = 'AES';
const API_BASE_URL = '/api/secrets';

function getConfigTokenHeaders(): Record<string, string> {
  const token = localStorage.getItem('callistoConfigToken') || '';
  return {
    'x-config-token': token,
    'Content-Type': 'application/json',
  };
}

/**
 * Encrypt credential data on the client side before sending to server
 */
function encryptCredentialData(
  data: Record<string, string>,
  encryptionKey: string
): EncryptedCredential {
  try {
    // Generate a random IV and salt
    const iv = crypto.lib.WordArray.random(16);
    const salt = crypto.lib.WordArray.random(32);

    // Serialize the data
    const plaintext = JSON.stringify(data);

    // Encrypt using AES-256
    const encrypted = crypto.AES.encrypt(plaintext, crypto.PBKDF2(encryptionKey, salt, { keySize: 256 / 32 }), {
      iv: iv,
      mode: crypto.mode.CBC,
      padding: crypto.pad.Pkcs7,
    });

    return {
      encryptedData: encrypted.toString(),
      iv: iv.toString(),
      salt: salt.toString(),
      algorithm: ALGORITHM,
    };
  } catch (error) {
    console.error('Encryption failed:', error);
    throw new Error('Failed to encrypt credential data');
  }
}

/**
 * Decrypt credential data received from server
 */
function decryptCredentialData(
  encrypted: EncryptedCredential,
  encryptionKey: string
): Record<string, string> {
  try {
    const decrypted = crypto.AES.decrypt(
      encrypted.encryptedData,
      crypto.PBKDF2(encryptionKey, encrypted.salt, { keySize: 256 / 32 }),
      {
        iv: crypto.enc.Hex.parse(encrypted.iv),
        mode: crypto.mode.CBC,
        padding: crypto.pad.Pkcs7,
      }
    );

    return JSON.parse(decrypted.toString(crypto.enc.Utf8));
  } catch (error) {
    console.error('Decryption failed:', error);
    throw new Error('Failed to decrypt credential data');
  }
}

/**
 * Custom hook for managing secrets
 */
export function useSecrets() {
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Load all credentials for the user
   */
  const loadCredentials = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(API_BASE_URL, {
        method: 'GET',
        headers: getConfigTokenHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to load credentials');
      }

      const data = await response.json();
      setCredentials(data.secrets || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load credentials';
      setError(message);
      console.error('Error loading credentials:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Create a new credential
   */
  const createCredential = useCallback(
    async (
      name: string,
      type: CredentialType,
      credentialData: Record<string, string>,
      description?: string,
      metadata?: Record<string, any>
    ) => {
      try {
        setLoading(true);
        setError(null);

        // Generate client-side encryption key
        const encryptionKey = crypto.lib.WordArray.random(32).toString();

        // Encrypt the credential data
        const encrypted = encryptCredentialData(credentialData, encryptionKey);

        // Send to backend (data already encrypted)
        const response = await fetch(API_BASE_URL, {
          method: 'POST',
          headers: getConfigTokenHeaders(),
          body: JSON.stringify({
            name,
            type,
            description,
            metadata,
            credentialData: encrypted,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to create credential');
        }

        const result = await response.json();

        // Store the client-side encryption key securely in sessionStorage
        // (only available during the session, not persisted to disk)
        sessionStorage.setItem(`key_${result.secret.id}`, encryptionKey);

        // Reload credentials
        await loadCredentials();

        return result.secret;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to create credential';
        setError(message);
        console.error('Error creating credential:', err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [loadCredentials]
  );

  /**
   * Retrieve a credential (decrypted)
   */
  const getCredential = useCallback(
    async (credentialId: string): Promise<Record<string, string> | null> => {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(`${API_BASE_URL}/${credentialId}`, {
          method: 'GET',
          headers: getConfigTokenHeaders(),
        });

        if (!response.ok) {
          throw new Error('Failed to retrieve credential');
        }

        const data = await response.json();

        // Get the client-side encryption key from sessionStorage
        const encryptionKey = sessionStorage.getItem(`key_${credentialId}`);
        if (!encryptionKey) {
          throw new Error('Encryption key not found. Credential may have expired.');
        }

        // Decrypt the credential data
        const decrypted = decryptCredentialData(data.credential, encryptionKey);

        return decrypted;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to retrieve credential';
        setError(message);
        console.error('Error retrieving credential:', err);
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  /**
   * Update a credential
   */
  const updateCredential = useCallback(
    async (
      credentialId: string,
      credentialData: Record<string, string>,
      metadata?: Record<string, any>
    ) => {
      try {
        setLoading(true);
        setError(null);

        // Get or generate encryption key
        let encryptionKey = sessionStorage.getItem(`key_${credentialId}`);
        if (!encryptionKey) {
          encryptionKey = crypto.lib.WordArray.random(32).toString();
        }

        // Encrypt the credential data
        const encrypted = encryptCredentialData(credentialData, encryptionKey);

        // Send to backend
        const response = await fetch(`${API_BASE_URL}/${credentialId}`, {
          method: 'PUT',
          headers: getConfigTokenHeaders(),
          body: JSON.stringify({
            credentialData: encrypted,
            metadata,
          }),
        });

        if (!response.ok) {
          throw new Error('Failed to update credential');
        }

        // Store the encryption key
        sessionStorage.setItem(`key_${credentialId}`, encryptionKey);

        // Reload credentials
        await loadCredentials();

        const result = await response.json();
        return result.secret;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update credential';
        setError(message);
        console.error('Error updating credential:', err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [loadCredentials]
  );

  /**
   * Delete a credential
   */
  const deleteCredential = useCallback(
    async (credentialId: string) => {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(`${API_BASE_URL}/${credentialId}`, {
          method: 'DELETE',
          headers: getConfigTokenHeaders(),
        });

        if (!response.ok) {
          throw new Error('Failed to delete credential');
        }

        // Clear the encryption key
        sessionStorage.removeItem(`key_${credentialId}`);

        // Reload credentials
        await loadCredentials();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete credential';
        setError(message);
        console.error('Error deleting credential:', err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [loadCredentials]
  );

  /**
   * Test a credential
   */
  const testCredential = useCallback(async (credentialId: string) => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`${API_BASE_URL}/${credentialId}/test`, {
        method: 'POST',
        headers: getConfigTokenHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to test credential');
      }

      const result = await response.json();
      return result.isValid;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to test credential';
      setError(message);
      console.error('Error testing credential:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Get audit trail
   */
  const getAuditTrail = useCallback(
    async (credentialId?: string, limit: number = 100) => {
      try {
        setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        if (credentialId) params.append('secretId', credentialId);
        params.append('limit', limit.toString());

        const response = await fetch(`${API_BASE_URL}/audit/trail?${params}`, {
          method: 'GET',
          headers: getConfigTokenHeaders(),
        });

        if (!response.ok) {
          throw new Error('Failed to retrieve audit trail');
        }

        const data = await response.json();
        return data.auditTrail || [];
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to retrieve audit trail';
        setError(message);
        console.error('Error retrieving audit trail:', err);
        return [];
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return {
    credentials,
    loading,
    error,
    loadCredentials,
    createCredential,
    getCredential,
    updateCredential,
    deleteCredential,
    testCredential,
    getAuditTrail,
  };
}
