/**
 * User Routes Tests
 * Test suite for user management endpoints
 */

import request from 'supertest';
import express from 'express';
import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import usersRouter from './users.routes.js';
import { userService } from '../services/user.service.js';
import { activityService } from '../services/activity.service.js';

// Mock services
jest.mock('../services/user.service');
jest.mock('../services/activity.service');
jest.mock('../middleware/auth.middleware');

describe('Users Routes', () => {
  let app: any;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    
    // Mock authentication middleware to not interfere with tests
    app.use((req: Request, res: Response, next: NextFunction) => {
      (req as any).userId = 'test-user-id';
      next();
    });
    
    app.use('/api/users', usersRouter);
    
    jest.clearAllMocks();
  });

  describe('POST /api/users/register', () => {
    it('should register a new user and return token', async () => {
      const userData = {
        email: 'newuser@example.com',
        name: 'New User',
        password: 'securepassword123',
      };

      const mockUser = {
        id: 'user-123',
        email: userData.email,
        name: userData.name,
        role: 'developer',
      };

      (userService.createUser as jest.Mock).mockResolvedValueOnce(mockUser);

      const response = await request(app)
        .post('/api/users/register')
        .send(userData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('token');
      expect(response.body.user.email).toBe(userData.email);
    });

    it('should reject invalid email', async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({
          email: 'invalid-email',
          name: 'User',
          password: 'securepassword123',
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    it('should reject weak password', async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({
          email: 'user@example.com',
          name: 'User',
          password: 'weak',
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Password must be at least 8 characters');
    });
  });

  describe('POST /api/users/login', () => {
    it('should authenticate user and return token', async () => {
      const loginData = {
        email: 'user@example.com',
        password: 'securepassword123',
      };

      const mockUser = {
        id: 'user-123',
        email: loginData.email,
        name: 'Test User',
        role: 'developer',
      };

      (userService.getUserByEmail as jest.Mock).mockResolvedValueOnce(mockUser);
      (userService.verifyPassword as jest.Mock).mockResolvedValueOnce(true);
      (userService.recordLogin as jest.Mock).mockResolvedValueOnce(undefined);

      const response = await request(app)
        .post('/api/users/login')
        .send(loginData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('token');
      expect(response.body.user.email).toBe(loginData.email);
    });

    it('should reject invalid credentials', async () => {
      const loginData = {
        email: 'user@example.com',
        password: 'wrongpassword',
      };

      (userService.getUserByEmail as jest.Mock).mockResolvedValueOnce(null);

      const response = await request(app)
        .post('/api/users/login')
        .send(loginData);

      expect(response.status).toBe(401);
      expect(response.body.error).toContain('Invalid credentials');
    });

    it('should reject malformed request', async () => {
      const response = await request(app)
        .post('/api/users/login')
        .send({
          email: 'user@example.com',
          // Missing password
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/users/me', () => {
    it('should return current user profile', async () => {
      const mockUser = {
        id: 'test-user-id',
        email: 'user@example.com',
        name: 'Test User',
        role: 'developer',
        lastLoginAt: new Date(),
        isActive: true,
      };

      (userService.getUserById as jest.Mock).mockResolvedValueOnce(mockUser);

      const response = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.user.email).toBe(mockUser.email);
    });

    it('should return 401 without token', async () => {
      const response = await request(app)
        .get('/api/users/me');

      expect(response.status).toBe(401);
    });
  });

  describe('PUT /api/users/me', () => {
    it('should update user profile', async () => {
      const updateData = {
        name: 'Updated Name',
        email: 'newemail@example.com',
      };

      const mockUpdatedUser = {
        id: 'test-user-id',
        ...updateData,
        role: 'developer',
      };

      (userService.updateUser as jest.Mock).mockResolvedValueOnce(mockUpdatedUser);

      const response = await request(app)
        .put('/api/users/me')
        .set('Authorization', 'Bearer valid-token')
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.user.name).toBe(updateData.name);
    });

    it('should reject invalid email format', async () => {
      const response = await request(app)
        .put('/api/users/me')
        .set('Authorization', 'Bearer valid-token')
        .send({
          email: 'invalid-email',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('PUT /api/users/me/password', () => {
    it('should change password successfully', async () => {
      const passwordData = {
        currentPassword: 'oldpassword123',
        newPassword: 'newpassword123',
      };

      (userService.changePassword as jest.Mock).mockResolvedValueOnce(undefined);

      const response = await request(app)
        .put('/api/users/me/password')
        .set('Authorization', 'Bearer valid-token')
        .send(passwordData);

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('Password changed');
    });

    it('should reject new password < 8 characters', async () => {
      const response = await request(app)
        .put('/api/users/me/password')
        .set('Authorization', 'Bearer valid-token')
        .send({
          currentPassword: 'oldpassword123',
          newPassword: 'short',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('PUT /api/users/me/preferences', () => {
    it('should update user preferences', async () => {
      const prefsData = {
        theme: 'dark',
        language: 'es',
        timezone: 'America/New_York',
        notifications: {
          email: true,
          builds: true,
        },
      };

      const mockUpdatedUser = {
        id: 'test-user-id',
        preferences: prefsData,
      };

      (userService.updateUserPreferences as jest.Mock).mockResolvedValueOnce(mockUpdatedUser);

      const response = await request(app)
        .put('/api/users/me/preferences')
        .set('Authorization', 'Bearer valid-token')
        .send(prefsData);

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('Preferences updated');
    });

    it('should reject invalid theme value', async () => {
      const response = await request(app)
        .put('/api/users/me/preferences')
        .set('Authorization', 'Bearer valid-token')
        .send({
          theme: 'invalid-theme',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/users/me/activities', () => {
    it('should return user activities', async () => {
      const mockActivities = [
        {
          id: 'activity-1',
          userId: 'test-user-id',
          action: 'LOGIN',
          resource: 'auth',
          resourceId: 'login-session',
          status: 'success',
          timestamp: new Date().toISOString(),
        },
      ];

      const mockStats = {
        totalActivities: 1,
        successCount: 1,
        failureCount: 0,
      };

      (activityService.getUserActivities as jest.Mock).mockResolvedValueOnce(mockActivities);
      (activityService.getUserActivitySummary as jest.Mock).mockResolvedValueOnce(mockStats);

      const response = await request(app)
        .get('/api/users/me/activities')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.activities).toHaveLength(1);
      expect(response.body.stats).toEqual(mockStats);
    });

    it('should filter activities by action', async () => {
      const mockActivities = [
        {
          id: 'activity-1',
          userId: 'test-user-id',
          action: 'UPDATE',
          resource: 'profile',
          resourceId: 'profile-123',
          status: 'success',
          timestamp: new Date().toISOString(),
        },
      ];

      (activityService.getActivitiesByAction as jest.Mock).mockResolvedValueOnce(mockActivities);
      (activityService.getUserActivitySummary as jest.Mock).mockResolvedValueOnce({
        totalActivities: 1,
        successCount: 1,
        failureCount: 0,
      });

      const response = await request(app)
        .get('/api/users/me/activities?action=UPDATE')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(activityService.getActivitiesByAction).toHaveBeenCalledWith(
        'test-user-id',
        'UPDATE',
        expect.any(Number),
        expect.any(Number)
      );
    });
  });

  describe('Error Handling', () => {
    it('should handle service errors gracefully', async () => {
      const error = new Error('Database connection failed');
      (userService.getUserById as jest.Mock).mockRejectedValueOnce(error);

      const response = await request(app)
        .get('/api/users/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });
  });
});
