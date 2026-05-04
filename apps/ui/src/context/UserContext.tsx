import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios, { AxiosError } from 'axios';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'developer' | 'viewer' | 'editor';
  avatar?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserContextType {
  user: AuthUser | null;
  unlockToken: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isConfigured: boolean;
  error: string | null;
  setupConfiguration: (name: string, email: string, password: string) => Promise<void>;
  loadConfiguration: (password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<AuthUser>) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const TOKEN_STORAGE_KEY = 'callistoConfigToken';

interface UserContextProviderProps {
  children: React.ReactNode;
}

function profileToAuthUser(profile: any): AuthUser {
  return {
    id: profile.id || 'local-user',
    email: profile.email,
    name: profile.name,
    role: profile.role || 'admin',
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export const UserContextProvider: React.FC<UserContextProviderProps> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [unlockToken, setUnlockToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isConfigured, setIsConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getConfigHeaders = useCallback((token: string) => ({
    'x-config-token': token,
  }), []);

  const fetchCurrentProfile = useCallback(async (token: string) => {
    const response = await axios.get(`${API_BASE_URL}/local-config/profile`, {
      headers: getConfigHeaders(token),
    });

    const profile = response.data?.profile;
    if (!profile) {
      throw new Error('No local profile returned by API');
    }

    setUser(profileToAuthUser(profile));
    setError(null);
  }, [getConfigHeaders]);

  useEffect(() => {
    const initializeUser = async () => {
      try {
        setIsLoading(true);

        const statusResponse = await axios.get(`${API_BASE_URL}/local-config/status`);
        const configured = Boolean(statusResponse.data?.configured);
        setIsConfigured(configured);

        const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
        if (storedToken) {
          try {
            await fetchCurrentProfile(storedToken);
            setUnlockToken(storedToken);
          } catch {
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            setUnlockToken(null);
            setUser(null);
          }
        }
      } catch (err) {
        setError('Failed to initialize local configuration state');
      } finally {
        setIsLoading(false);
      }
    };

    initializeUser();
  }, [fetchCurrentProfile]);

  const setupConfiguration = useCallback(async (name: string, email: string, password: string) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await axios.post(`${API_BASE_URL}/local-config/setup`, {
        name,
        email,
        password,
      });

      const profile = response.data?.profile;
      const token = response.data?.unlockToken;

      if (!profile || !token) {
        throw new Error('Invalid setup response from API');
      }

      setUser(profileToAuthUser(profile));
      setUnlockToken(token);
      setIsConfigured(true);
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch (err) {
      const message = err instanceof AxiosError ? err.response?.data?.error : 'Failed to set up local configuration';
      setError(typeof message === 'string' ? message : 'Failed to set up local configuration');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadConfiguration = useCallback(async (password: string) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await axios.post(`${API_BASE_URL}/local-config/load`, {
        password,
      });

      const profile = response.data?.profile;
      const token = response.data?.unlockToken;

      if (!profile || !token) {
        throw new Error('Invalid load response from API');
      }

      setUser(profileToAuthUser(profile));
      setUnlockToken(token);
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch (err) {
      const message = err instanceof AxiosError ? err.response?.data?.error : 'Failed to load local configuration';
      setError(typeof message === 'string' ? message : 'Failed to load local configuration');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Legacy compatibility alias for previous login flow.
  const login = useCallback(async (_email: string, password: string) => {
    await loadConfiguration(password);
  }, [loadConfiguration]);

  // Legacy compatibility alias for previous register flow.
  const register = useCallback(async (email: string, name: string, password: string) => {
    await setupConfiguration(name, email, password);
  }, [setupConfiguration]);

  const logout = useCallback(async () => {
    try {
      if (unlockToken) {
        await axios.post(
          `${API_BASE_URL}/local-config/unload`,
          {},
          { headers: getConfigHeaders(unlockToken) }
        );
      }
    } catch {
      // Ignore unload errors and clear local state regardless.
    } finally {
      setUser(null);
      setUnlockToken(null);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setError(null);
    }
  }, [getConfigHeaders, unlockToken]);

  const updateProfile = useCallback(async (data: Partial<AuthUser>) => {
    if (!unlockToken) {
      throw new Error('Configuration is locked. Please load configuration first.');
    }

    try {
      setIsLoading(true);
      setError(null);

      const payload = {
        name: data.name,
        email: data.email,
      };

      const response = await axios.put(`${API_BASE_URL}/local-config/profile`, payload, {
        headers: getConfigHeaders(unlockToken),
      });

      const profile = response.data?.profile;
      if (!profile) {
        throw new Error('No profile returned after update');
      }

      setUser(profileToAuthUser(profile));
    } catch (err) {
      const message = err instanceof AxiosError ? err.response?.data?.error : 'Failed to update profile';
      setError(typeof message === 'string' ? message : 'Failed to update profile');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [getConfigHeaders, unlockToken]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    if (!unlockToken) {
      throw new Error('Configuration is locked. Please load configuration first.');
    }

    try {
      setIsLoading(true);
      setError(null);

      await axios.post(
        `${API_BASE_URL}/local-config/change-password`,
        { currentPassword, newPassword },
        { headers: getConfigHeaders(unlockToken) }
      );
    } catch (err) {
      const message = err instanceof AxiosError ? err.response?.data?.error : 'Failed to change password';
      setError(typeof message === 'string' ? message : 'Failed to change password');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [getConfigHeaders, unlockToken]);

  const refreshUser = useCallback(async () => {
    if (!unlockToken) {
      throw new Error('Configuration is locked. Please load configuration first.');
    }

    await fetchCurrentProfile(unlockToken);
  }, [fetchCurrentProfile, unlockToken]);

  const value: UserContextType = {
    user,
    unlockToken,
    isLoading,
    isAuthenticated: !!user,
    isConfigured,
    error,
    setupConfiguration,
    loadConfiguration,
    login,
    register,
    logout,
    updateProfile,
    changePassword,
    refreshUser,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export const useUser = (): UserContextType => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within UserContextProvider');
  }
  return context;
};

export const useAuth = (): UserContextType => {
  return useUser();
};
