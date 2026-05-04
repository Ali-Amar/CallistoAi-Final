/**
 * User Type Definitions
 * Defines TypeScript interfaces and enums for user-related data
 */

export enum UserRole {
  ADMIN = 'admin',
  DEVELOPER = 'developer',
  VIEWER = 'viewer',
  EDITOR = 'editor',
}

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
  isActive: boolean;
  preferences?: UserPreferences;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  notifications: {
    email: boolean;
    slack: boolean;
    builds: boolean;
    tests: boolean;
    deployments: boolean;
  };
  timezone: string;
}

export interface APIKey {
  id: string;
  userId: string;
  key: string; // Hashed API key
  name: string;
  scopes: string[];
  lastUsedAt?: Date;
  createdAt: Date;
  expiresAt?: Date;
  isActive: boolean;
}

export interface Activity {
  id: string;
  userId: string;
  action: ActivityAction;
  resource: string;
  resourceId: string;
  details?: Record<string, any>;
  ipAddress?: string;
  timestamp: Date;
  status: 'success' | 'failure';
}

export enum ActivityAction {
  USER_LOGIN = 'user_login',
  USER_LOGOUT = 'user_logout',
  USER_CREATED = 'user_created',
  USER_UPDATED = 'user_updated',
  PASSWORD_CHANGED = 'password_changed',
  PROFILE_UPDATED = 'profile_updated',
  AVATAR_UPLOADED = 'avatar_uploaded',
  PREFERENCES_UPDATED = 'preferences_updated',
  API_KEY_CREATED = 'api_key_created',
  API_KEY_DELETED = 'api_key_deleted',
  BUILD_TRIGGERED = 'build_triggered',
  TEST_RUN = 'test_run',
  DEPLOYMENT = 'deployment',
  SETTINGS_CHANGED = 'settings_changed',
  TEAM_MEMBER_ADDED = 'team_member_added',
  TEAM_MEMBER_REMOVED = 'team_member_removed',
}

export interface UserRegistrationInput {
  email: string;
  name: string;
  password: string;
  role?: UserRole;
}

export interface UserLoginInput {
  email: string;
  password: string;
}

export interface UserUpdateInput {
  name?: string;
  email?: string;
  role?: UserRole;
  avatar?: string;
  isActive?: boolean;
  preferences?: Partial<UserPreferences>;
}

export interface PasswordChangeInput {
  currentPassword: string;
  newPassword: string;
}

export interface AuthToken {
  accessToken: string;
  refreshToken?: string;
  expiresIn: number;
  user: Omit<User, 'passwordHash'>;
}

export interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat: number;
  exp: number;
}
