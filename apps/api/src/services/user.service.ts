/**
 * User Service
 * Handles user CRUD operations, authentication, and password management
 */

import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import neo4j, { type Driver } from 'neo4j-driver';
import Redis from 'ioredis';
import {
  type User,
  UserRole,
  type UserRegistrationInput,
  type UserUpdateInput,
  type PasswordChangeInput,
  type UserPreferences,
  ActivityAction,
} from '../types/user.types.js';
import { ActivityService } from './activity.service.js';

const SALT_ROUNDS = 10;
const USER_CACHE_TTL = 3600; // 1 hour

export class UserService {
  private neo4j: Driver;
  private redis: Redis;
  private activityService: ActivityService;

  constructor() {
    this.neo4j = neo4j.driver(
      process.env.NEO4J_URI || 'bolt://localhost:7687',
      neo4j.auth.basic(
        process.env.NEO4J_USERNAME || 'neo4j',
        process.env.NEO4J_PASSWORD || 'callistoai123'
      ),
      {
        maxConnectionPoolSize: 50,
        connectionAcquisitionTimeout: 60000,
      }
    );

    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0', 10),
      lazyConnect: true,
    });

    this.activityService = new ActivityService();
  }

  /**
   * Create a new user
   */
  async createUser(input: UserRegistrationInput, ipAddress?: string): Promise<User> {
    try {
      // Check if user already exists
      const existingUser = await this.getUserByEmail(input.email);
      if (existingUser) {
        throw new Error('User with this email already exists');
      }

      // Hash password
      const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

      // Create user in Neo4j
      const userId = uuidv4();
      const now = new Date();

      const session = this.neo4j.session();
      try {
        await session.run(
          `CREATE (u:User {
            id: $id,
            email: $email,
            name: $name,
            passwordHash: $passwordHash,
            role: $role,
            createdAt: $createdAt,
            updatedAt: $updatedAt,
            isActive: true
          }) RETURN u`,
          {
            id: userId,
            email: input.email,
            name: input.name,
            passwordHash,
            role: input.role || UserRole.DEVELOPER,
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
          }
        );

        // Set default preferences
        const preferences = this.getDefaultPreferences();
        await this.updateUserPreferences(userId, preferences);

        // Record activity
        await this.activityService.recordActivity({
          userId,
          action: ActivityAction.USER_CREATED,
          resource: 'user',
          resourceId: userId,
          ipAddress,
          status: 'success',
        });

        // Invalidate cache
        await this.redis.del(`user:${userId}`);
        await this.redis.del(`user:email:${input.email}`);

        return this.getUserById(userId) as Promise<User>;
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to create user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<User | null> {
    try {
      // Try cache first
      const cached = await this.redis.get(`user:${userId}`);
      if (cached) {
        return JSON.parse(cached);
      }

      const session = this.neo4j.session();
      try {
        const result = await session.run(
          `MATCH (u:User {id: $id}) RETURN u`,
          { id: userId }
        );

        if (result.records.length === 0) {
          return null;
        }

        const record = result.records[0];
        if (!record) {
          return null;
        }

        const user = this.mapNodeToUser(record.get('u'));

        // Cache the user
        await this.redis.setex(
          `user:${userId}`,
          USER_CACHE_TTL,
          JSON.stringify(user)
        );

        return user;
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get user by email
   */
  async getUserByEmail(email: string): Promise<User | null> {
    try {
      // Try cache first
      const cached = await this.redis.get(`user:email:${email}`);
      if (cached) {
        return JSON.parse(cached);
      }

      const session = this.neo4j.session();
      try {
        const result = await session.run(
          `MATCH (u:User {email: $email}) RETURN u`,
          { email }
        );

        if (result.records.length === 0) {
          return null;
        }

        const record = result.records[0];
        if (!record) {
          return null;
        }

        const user = this.mapNodeToUser(record.get('u'));

        // Cache the user
        await this.redis.setex(
          `user:email:${email}`,
          USER_CACHE_TTL,
          JSON.stringify(user)
        );

        return user;
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get user by email: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Update user
   */
  async updateUser(userId: string, input: UserUpdateInput, ipAddress?: string): Promise<User> {
    try {
      const session = this.neo4j.session();
      try {
        const updates: string[] = [];
        const params: Record<string, any> = { id: userId, updatedAt: new Date().toISOString() };

        if (input.name !== undefined) {
          updates.push('u.name = $name');
          params.name = input.name;
        }
        if (input.email !== undefined) {
          updates.push('u.email = $email');
          params.email = input.email;
        }
        if (input.role !== undefined) {
          updates.push('u.role = $role');
          params.role = input.role;
        }
        if (input.avatar !== undefined) {
          updates.push('u.avatar = $avatar');
          params.avatar = input.avatar;
        }
        if (input.isActive !== undefined) {
          updates.push('u.isActive = $isActive');
          params.isActive = input.isActive;
        }

        updates.push('u.updatedAt = $updatedAt');

        if (updates.length === 1) {
          return this.getUserById(userId) as Promise<User>;
        }

        await session.run(
          `MATCH (u:User {id: $id}) SET ${updates.join(', ')} RETURN u`,
          params
        );

        // Record activity
        await this.activityService.recordActivity({
          userId,
          action: ActivityAction.USER_UPDATED,
          resource: 'user',
          resourceId: userId,
          ipAddress,
          status: 'success',
        });

        // Invalidate cache
        await this.redis.del(`user:${userId}`);
        if (input.email) {
          await this.redis.del(`user:email:${input.email}`);
        }

        return this.getUserById(userId) as Promise<User>;
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to update user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Update user preferences
   */
  async updateUserPreferences(userId: string, preferences: Partial<UserPreferences>): Promise<void> {
    try {
      const session = this.neo4j.session();
      try {
        await session.run(
          `MATCH (u:User {id: $id})
           SET u.preferences = $preferences
           RETURN u`,
          {
            id: userId,
            preferences: JSON.stringify(preferences),
          }
        );

        // Invalidate cache
        await this.redis.del(`user:${userId}`);
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to update preferences: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Verify password for login
   */
  async verifyPassword(userId: string, password: string): Promise<boolean> {
    try {
      const user = await this.getUserById(userId);
      if (!user) {
        return false;
      }

      return bcrypt.compare(password, user.passwordHash);
    } catch (error) {
      return false;
    }
  }

  /**
   * Change user password
   */
  async changePassword(
    userId: string,
    input: PasswordChangeInput,
    ipAddress?: string
  ): Promise<void> {
    try {
      const user = await this.getUserById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      // Verify current password
      const isValid = await this.verifyPassword(userId, input.currentPassword);
      if (!isValid) {
        throw new Error('Current password is incorrect');
      }

      // Hash new password
      const newPasswordHash = await bcrypt.hash(input.newPassword, SALT_ROUNDS);

      // Update in Neo4j
      const session = this.neo4j.session();
      try {
        await session.run(
          `MATCH (u:User {id: $id})
           SET u.passwordHash = $passwordHash,
               u.updatedAt = $updatedAt
           RETURN u`,
          {
            id: userId,
            passwordHash: newPasswordHash,
            updatedAt: new Date().toISOString(),
          }
        );

        // Record activity
        await this.activityService.recordActivity({
          userId,
          action: ActivityAction.PASSWORD_CHANGED,
          resource: 'user',
          resourceId: userId,
          ipAddress,
          status: 'success',
        });

        // Invalidate cache
        await this.redis.del(`user:${userId}`);
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to change password: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Record user login
   */
  async recordLogin(userId: string, ipAddress?: string): Promise<void> {
    try {
      const session = this.neo4j.session();
      try {
        await session.run(
          `MATCH (u:User {id: $id})
           SET u.lastLoginAt = $lastLoginAt
           RETURN u`,
          {
            id: userId,
            lastLoginAt: new Date().toISOString(),
          }
        );

        // Record activity
        await this.activityService.recordActivity({
          userId,
          action: ActivityAction.USER_LOGIN,
          resource: 'user',
          resourceId: userId,
          ipAddress,
          status: 'success',
        });

        // Invalidate cache
        await this.redis.del(`user:${userId}`);
      } finally {
        await session.close();
      }
    } catch (error) {
      console.error('Failed to record login:', error);
    }
  }

  /**
   * Get all users (admin only)
   */
  async getAllUsers(limit = 100, skip = 0): Promise<User[]> {
    try {
      const session = this.neo4j.session();
      try {
        const result = await session.run(
          `MATCH (u:User) RETURN u ORDER BY u.createdAt DESC SKIP $skip LIMIT $limit`,
          { skip, limit }
        );

        return result.records.map(record => this.mapNodeToUser(record.get('u')));
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to get users: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Delete user (soft delete)
   */
  async deleteUser(userId: string, ipAddress?: string): Promise<void> {
    try {
      const session = this.neo4j.session();
      try {
        await session.run(
          `MATCH (u:User {id: $id})
           SET u.isActive = false,
               u.updatedAt = $updatedAt
           RETURN u`,
          {
            id: userId,
            updatedAt: new Date().toISOString(),
          }
        );

        // Invalidate cache
        await this.redis.del(`user:${userId}`);
      } finally {
        await session.close();
      }
    } catch (error) {
      throw new Error(`Failed to delete user: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Helper: Map Neo4j node to User object
   */
  private mapNodeToUser(node: any): User {
    const properties = node.properties;
    return {
      id: properties.id,
      email: properties.email,
      name: properties.name,
      passwordHash: properties.passwordHash,
      role: properties.role,
      avatar: properties.avatar,
      createdAt: new Date(properties.createdAt),
      updatedAt: new Date(properties.updatedAt),
      lastLoginAt: properties.lastLoginAt ? new Date(properties.lastLoginAt) : undefined,
      isActive: properties.isActive,
      preferences: properties.preferences ? JSON.parse(properties.preferences) : this.getDefaultPreferences(),
    };
  }

  /**
   * Helper: Get default user preferences
   */
  private getDefaultPreferences(): UserPreferences {
    return {
      theme: 'system',
      language: 'en',
      notifications: {
        email: true,
        slack: false,
        builds: true,
        tests: true,
        deployments: true,
      },
      timezone: 'UTC',
    };
  }
}

// Export singleton instance
export const userService = new UserService();
