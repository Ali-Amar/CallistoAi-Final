/**
 * useCredentials Hook
 * Custom hook for credential management in the frontend
 */

import { useState, useCallback, useEffect } from 'react';
import {
  Credential,
  CredentialType,
  CreateCredentialRequest,
  UpdateCredentialRequest,
  CredentialTestResult,
  listCredentials,
  getCredential,
  createCredential,
  updateCredential,
  deleteCredential,
  testCredential,
} from '../api/credentials';

interface UseCredentialsOptions {
  autoFetch?: boolean;
  type?: CredentialType;
  activeOnly?: boolean;
  tags?: string[];
}

interface UseCredentialsReturn {
  // State
  credentials: Credential[];
  loading: boolean;
  error: string | null;
  selectedCredential: Credential | null;
  testResult: CredentialTestResult | null;
  testing: boolean;

  // Actions
  fetchCredentials: () => Promise<void>;
  fetchCredential: (id: string) => Promise<Credential | null>;
  addCredential: (request: CreateCredentialRequest) => Promise<Credential | null>;
  editCredential: (id: string, request: UpdateCredentialRequest) => Promise<Credential | null>;
  removeCredential: (id: string) => Promise<boolean>;
  validateCredential: (id: string) => Promise<CredentialTestResult | null>;
  selectCredential: (credential: Credential | null) => void;
  clearError: () => void;
  clearTestResult: () => void;
}

export function useCredentials(options: UseCredentialsOptions = {}): UseCredentialsReturn {
  const { autoFetch = true, type, activeOnly = true, tags } = options;

  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCredential, setSelectedCredential] = useState<Credential | null>(null);
  const [testResult, setTestResult] = useState<CredentialTestResult | null>(null);
  const [testing, setTesting] = useState(false);

  const fetchCredentials = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await listCredentials({ type, activeOnly, tags });
      setCredentials(response.credentials);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } }; message?: string };
      setError(error.response?.data?.error || error.message || 'Failed to fetch credentials');
    } finally {
      setLoading(false);
    }
  }, [type, activeOnly, tags]);

  const fetchCredential = useCallback(async (id: string): Promise<Credential | null> => {
    setLoading(true);
    setError(null);
    try {
      const response = await getCredential(id);
      setSelectedCredential(response.credential);
      return response.credential;
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } }; message?: string };
      setError(error.response?.data?.error || error.message || 'Failed to fetch credential');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const addCredential = useCallback(async (request: CreateCredentialRequest): Promise<Credential | null> => {
    setLoading(true);
    setError(null);
    try {
      const response = await createCredential(request);
      // Add to local state
      setCredentials((prev) => [response.credential, ...prev]);
      return response.credential;
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } }; message?: string };
      setError(error.response?.data?.error || error.message || 'Failed to create credential');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const editCredential = useCallback(
    async (id: string, request: UpdateCredentialRequest): Promise<Credential | null> => {
      setLoading(true);
      setError(null);
      try {
        const response = await updateCredential(id, request);
        // Update local state
        setCredentials((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...response.credential } : c))
        );
        if (selectedCredential?.id === id) {
          setSelectedCredential({ ...selectedCredential, ...response.credential });
        }
        return response.credential;
      } catch (err: unknown) {
        const error = err as { response?: { data?: { error?: string } }; message?: string };
        setError(error.response?.data?.error || error.message || 'Failed to update credential');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [selectedCredential]
  );

  const removeCredential = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      await deleteCredential(id);
      // Remove from local state
      setCredentials((prev) => prev.filter((c) => c.id !== id));
      if (selectedCredential?.id === id) {
        setSelectedCredential(null);
      }
      return true;
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } }; message?: string };
      setError(error.response?.data?.error || error.message || 'Failed to delete credential');
      return false;
    } finally {
      setLoading(false);
    }
  }, [selectedCredential]);

  const validateCredential = useCallback(async (id: string): Promise<CredentialTestResult | null> => {
    setTesting(true);
    setTestResult(null);
    setError(null);
    try {
      const response = await testCredential(id);
      setTestResult(response.testResult);
      // Update credential in local state with test result
      setCredentials((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, isValid: response.testResult.success, lastTestedAt: response.testResult.testedAt }
            : c
        )
      );
      return response.testResult;
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } }; message?: string };
      setError(error.response?.data?.error || error.message || 'Failed to test credential');
      return null;
    } finally {
      setTesting(false);
    }
  }, []);

  const selectCredential = useCallback((credential: Credential | null) => {
    setSelectedCredential(credential);
    setTestResult(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const clearTestResult = useCallback(() => {
    setTestResult(null);
  }, []);

  // Auto-fetch on mount if enabled
  useEffect(() => {
    if (autoFetch) {
      fetchCredentials();
    }
  }, [autoFetch, fetchCredentials]);

  return {
    credentials,
    loading,
    error,
    selectedCredential,
    testResult,
    testing,
    fetchCredentials,
    fetchCredential,
    addCredential,
    editCredential,
    removeCredential,
    validateCredential,
    selectCredential,
    clearError,
    clearTestResult,
  };
}

export default useCredentials;
