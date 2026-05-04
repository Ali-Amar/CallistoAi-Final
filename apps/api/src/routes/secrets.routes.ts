import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import { localStoreService } from '../services/local-store.service.js';

const router = express.Router();

const createSecretSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  type: z.string().min(1).max(64),
  credentialData: z.record(z.unknown()),
  metadata: z.record(z.unknown()).optional(),
});

const updateSecretSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(500).optional(),
  credentialData: z.record(z.unknown()).optional(),
  metadata: z.record(z.unknown()).optional(),
});

function getUnlockToken(req: Request): string | null {
  const tokenHeader = req.headers['x-config-token'];
  if (typeof tokenHeader === 'string' && tokenHeader.trim().length > 0) {
    return tokenHeader.trim();
  }

  const authHeader = req.headers['authorization'];
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}

function requireToken(req: Request, res: Response): string | null {
  const token = getUnlockToken(req);
  if (!token) {
    res.status(401).json({
      error: 'Configuration is locked. Use "Load Configuration" and send x-config-token.',
    });
    return null;
  }
  return token;
}

router.get('/', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const secrets = localStoreService.listSecrets(token);
    res.json({ secrets });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to list secrets';
    res.status(400).json({ error: message });
  }
});

router.post('/', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const payload = createSecretSchema.parse(req.body);
    const secret = localStoreService.createSecret(token, payload);

    res.status(201).json({
      message: 'Secret saved in local encrypted store.',
      secret,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create secret';
    res.status(400).json({ error: message });
  }
});

router.get('/audit/trail', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    // Placeholder until audit rows are persisted to sqlite.
    res.json({ auditTrail: [], total: 0 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load audit trail';
    res.status(400).json({ error: message });
  }
});

router.get('/:id', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const secretId = req.params.id || '';
    const secret = localStoreService.getSecret(token, secretId);

    if (!secret) {
      res.status(404).json({ error: 'Secret not found' });
      return;
    }

    res.json({
      message: 'Secret loaded successfully.',
      credential: secret.credentialData,
      metadata: secret.metadata,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get secret';
    res.status(400).json({ error: message });
  }
});

router.put('/:id', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const secretId = req.params.id || '';
    const payload = updateSecretSchema.parse(req.body);

    const updated = localStoreService.updateSecret(token, secretId, payload);
    if (!updated) {
      res.status(404).json({ error: 'Secret not found' });
      return;
    }

    res.json({
      message: 'Secret updated successfully.',
      secret: updated,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update secret';
    res.status(400).json({ error: message });
  }
});

router.delete('/:id', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const secretId = req.params.id || '';
    const deleted = localStoreService.deleteSecret(token, secretId);

    if (!deleted) {
      res.status(404).json({ error: 'Secret not found' });
      return;
    }

    res.json({ message: 'Secret deleted successfully.' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete secret';
    res.status(400).json({ error: message });
  }
});

router.post('/:id/test', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const secretId = req.params.id || '';
    const result = localStoreService.testSecret(token, secretId);

    res.json({
      secretId,
      isValid: result.isValid,
      message: result.message,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to test secret';
    res.status(400).json({ error: message });
  }
});

export default router;
