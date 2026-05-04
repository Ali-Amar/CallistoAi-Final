/**
 * User Routes
 * Handles user registration, login, profile management, and settings
 */

import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  authenticateToken,
  generateToken,
  getClientIpAddress,
  requireAdmin,
} from '../middleware/auth.middleware.js';
import { userService } from '../services/user.service.js';
import { activityService } from '../services/activity.service.js';
import { UserRole } from '../types/user.types.js';

const router = Router();

// Validation schemas
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string(),
});

const updateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  avatar: z.string().optional(),
});

const passwordChangeSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

const preferenceSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  language: z.string().optional(),
  timezone: z.string().optional(),
  notifications: z
    .object({
      email: z.boolean(),
      slack: z.boolean(),
      builds: z.boolean(),
      tests: z.boolean(),
      deployments: z.boolean(),
    })
    .partial()
    .optional(),
});

/**
 * POST /api/users/register
 * Register a new user
 */
router.post('/register', async (req: Request, res: Response) => {
  try {
    const validated = registerSchema.parse(req.body);
    const ipAddress = getClientIpAddress(req);

    const user = await userService.createUser(
      {
        email: validated.email,
        name: validated.name,
        password: validated.password,
        role: UserRole.DEVELOPER, // Default role
      },
      ipAddress
    );

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    res.status(201).json({
      message: 'User registered successfully',
      accessToken: token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Registration failed';
    res.status(400).json({ error: message });
  }
});

/**
 * POST /api/users/login
 * Authenticate user and get token
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const validated = loginSchema.parse(req.body);
    const ipAddress = getClientIpAddress(req);

    // Find user by email
    const user = await userService.getUserByEmail(validated.email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    // Verify password
    const isValid = await userService.verifyPassword(user.id, validated.password);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    // Record login
    await userService.recordLogin(user.id, ipAddress);

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    res.json({
      message: 'Login successful',
      accessToken: token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Login failed';
    res.status(400).json({ error: message });
  }
});

/**
 * GET /api/users/me
 * Get current user profile
 */
router.get('/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const user = await userService.getUserById(req.user.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatar: user.avatar,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
      preferences: user.preferences,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

/**
 * PUT /api/users/me
 * Update current user profile
 */
router.put('/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const validated = updateProfileSchema.parse(req.body);
    const ipAddress = getClientIpAddress(req);

    const user = await userService.updateUser(req.user.userId, validated, ipAddress);

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Update failed';
    res.status(400).json({ error: message });
  }
});

/**
 * PUT /api/users/me/password
 * Change password for current user
 */
router.put('/me/password', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const validated = passwordChangeSchema.parse(req.body);
    const ipAddress = getClientIpAddress(req);

    await userService.changePassword(
      req.user.userId,
      {
        currentPassword: validated.currentPassword,
        newPassword: validated.newPassword,
      },
      ipAddress
    );

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Password change failed';
    res.status(400).json({ error: message });
  }
});

/**
 * PUT /api/users/me/preferences
 * Update user preferences
 */
router.put('/me/preferences', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const validated = preferenceSchema.parse(req.body);

    await userService.updateUserPreferences(req.user.userId, validated as any);

    res.json({ message: 'Preferences updated successfully' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Update failed';
    res.status(400).json({ error: message });
  }
});

/**
 * GET /api/users/:userId
 * Get user by ID (admin only)
 */
router.get('/:userId', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  try {
    const user = await userService.getUserById(req.params.userId || "");
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatar: user.avatar,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
      isActive: user.isActive,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

/**
 * GET /api/users
 * Get all users (admin only)
 */
router.get('/', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const skip = parseInt(req.query.skip as string) || 0;

    const users = await userService.getAllUsers(limit, skip);

    res.json({
      users: users.map(u => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
        isActive: u.isActive,
      })),
      limit,
      skip,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

/**
 * PUT /api/users/:userId
 * Update user (admin only)
 */
router.put('/:userId', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  try {
    const validated = updateProfileSchema.parse(req.body);
    const ipAddress = getClientIpAddress(req);

    const user = await userService.updateUser(req.params.userId || "", validated, ipAddress);

    res.json({
      message: 'User updated successfully',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Update failed';
    res.status(400).json({ error: message });
  }
});

/**
 * DELETE /api/users/:userId
 * Delete user (admin only)
 */
router.delete('/:userId', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  try {
    await userService.deleteUser(req.params.userId || "");
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

/**
 * GET /api/users/me/activities
 * Get current user's activities (paginated)
 */
router.get('/me/activities', authenticateToken, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const action = req.query.action as string | undefined;
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const skip = parseInt(req.query.skip as string) || 0;

    let activities;
    if (action) {
      activities = await activityService.getActivitiesByAction(action as any, limit, skip);
    } else {
      activities = await activityService.getUserActivities(userId, limit, skip);
    }

    const stats = await activityService.getUserActivitySummary(userId);

    res.json({
      activities: activities.map(a => ({
        id: a.id,
        userId: a.userId,
        action: a.action,
        resource: a.resource,
        resourceId: a.resourceId,
        details: a.details,
        ipAddress: a.ipAddress,
        timestamp: a.timestamp,
        status: a.status,
      })),
      stats,
      limit,
      skip,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch activities';
    res.status(500).json({ error: message });
  }
});

export default router;
