import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import { localStoreService } from '../services/local-store.service.js';

const router = express.Router();

const setupSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

const loadSchema = z.object({
  password: z.string().min(1),
});

const profileUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

function getUnlockToken(req: Request): string | null {
  const directHeader = req.headers['x-config-token'];
  if (typeof directHeader === 'string' && directHeader.trim().length > 0) {
    return directHeader.trim();
  }

  const authHeader = req.headers['authorization'];
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}

router.get('/status', (req: Request, res: Response) => {
  res.json({
    configured: localStoreService.isConfigured(),
    databasePath: localStoreService.getDatabasePath(),
  });
});

router.post('/setup', (req: Request, res: Response) => {
  try {
    const payload = setupSchema.parse(req.body);
    const { profile, unlockToken } = localStoreService.setupConfiguration(
      payload.name,
      payload.email,
      payload.password
    );

    res.status(201).json({
      message: 'Local configuration created successfully.',
      profile,
      unlockToken,
      configured: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create local configuration';
    res.status(400).json({ error: message });
  }
});

router.post('/load', (req: Request, res: Response) => {
  try {
    const payload = loadSchema.parse(req.body);
    const { profile, unlockToken } = localStoreService.loadConfiguration(payload.password);

    res.json({
      message: 'Configuration loaded successfully.',
      profile,
      unlockToken,
      configured: true,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load configuration';
    res.status(401).json({ error: message });
  }
});

router.post('/unload', (req: Request, res: Response) => {
  try {
    const token = getUnlockToken(req);
    if (!token) {
      res.status(400).json({ error: 'x-config-token is required' });
      return;
    }

    localStoreService.unloadConfiguration(token);
    res.json({ message: 'Configuration unloaded.' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to unload configuration';
    res.status(400).json({ error: message });
  }
});

router.get('/profile', (req: Request, res: Response) => {
  try {
    const token = getUnlockToken(req);
    if (!token) {
      res.status(401).json({ error: 'x-config-token is required' });
      return;
    }

    const profile = localStoreService.getProfile(token);
    res.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load profile';
    res.status(401).json({ error: message });
  }
});

router.put('/profile', (req: Request, res: Response) => {
  try {
    const token = getUnlockToken(req);
    if (!token) {
      res.status(401).json({ error: 'x-config-token is required' });
      return;
    }

    const payload = profileUpdateSchema.parse(req.body);
    const profile = localStoreService.updateProfile(token, payload);

    res.json({
      message: 'Profile updated successfully.',
      profile,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update profile';
    res.status(400).json({ error: message });
  }
});

router.post('/change-password', (req: Request, res: Response) => {
  try {
    const token = getUnlockToken(req);
    if (!token) {
      res.status(401).json({ error: 'x-config-token is required' });
      return;
    }

    const payload = changePasswordSchema.parse(req.body);
    localStoreService.changePassword(token, payload.currentPassword, payload.newPassword);

    res.json({ message: 'Password changed successfully.' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to change password';
    res.status(400).json({ error: message });
  }
});

export default router;
