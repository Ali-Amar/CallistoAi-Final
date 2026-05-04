import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import { localStoreService } from '../services/local-store.service.js';

const router = express.Router();

const createSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  type: z.string().min(1).max(64),
  credentialData: z.record(z.string()),
  tags: z.array(z.string()).optional(),
  expiresAt: z.string().optional(),
});

const updateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(500).optional(),
  credentialData: z.record(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  expiresAt: z.string().optional(),
  isActive: z.boolean().optional(),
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

function requireToken(req: Request, res: Response): string | null {
  const token = getUnlockToken(req);
  if (!token) {
    res.status(401).json({ error: 'x-config-token is required. Load local configuration first.' });
    return null;
  }
  return token;
}

function toLegacyCredentialShape(secret: {
  id: string;
  name: string;
  type: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
}) {
  return {
    id: secret.id,
    name: secret.name,
    type: secret.type,
    placeholder: `{{credential:${secret.type}:${secret.name}}}`,
    description: secret.description,
    createdAt: secret.createdAt,
    updatedAt: secret.updatedAt,
    isActive: true,
    isValid: true,
    usageCount: 0,
    tags: Array.isArray(secret.metadata?.tags) ? (secret.metadata?.tags as string[]) : [],
    expiresAt: secret.metadata?.expiresAt,
    lastAccessedAt: undefined,
    lastTestedAt: undefined,
  };
}

router.post('/', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const payload = createSchema.parse(req.body);
    const secret = localStoreService.createSecret(token, {
      name: payload.name,
      description: payload.description,
      type: payload.type,
      credentialData: payload.credentialData,
      metadata: {
        tags: payload.tags || [],
        expiresAt: payload.expiresAt,
      },
    });

    res.status(201).json({
      message: 'Credential stored successfully',
      credential: toLegacyCredentialShape(secret),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to store credential';
    res.status(400).json({ error: message });
  }
});

router.get('/', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const typeFilter = (req.query.type as string | undefined)?.trim();
    const credentials = localStoreService
      .listSecrets(token)
      .filter((item) => !typeFilter || item.type === typeFilter)
      .map((item) => toLegacyCredentialShape(item));

    res.json({
      credentials,
      total: credentials.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to list credentials';
    res.status(400).json({ error: message });
  }
});

router.get('/:id', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const credential = localStoreService.getSecret(token, req.params.id || '');
    if (!credential) {
      res.status(404).json({ error: 'Credential not found' });
      return;
    }

    res.json({
      credential: toLegacyCredentialShape(credential.metadata),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get credential';
    res.status(400).json({ error: message });
  }
});

router.put('/:id', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const payload = updateSchema.parse(req.body);
    const updated = localStoreService.updateSecret(token, req.params.id || '', {
      name: payload.name,
      description: payload.description,
      credentialData: payload.credentialData,
      metadata: {
        tags: payload.tags || [],
        expiresAt: payload.expiresAt,
        isActive: payload.isActive,
      },
    });

    if (!updated) {
      res.status(404).json({ error: 'Credential not found' });
      return;
    }

    res.json({
      message: 'Credential updated successfully',
      credential: toLegacyCredentialShape(updated),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update credential';
    res.status(400).json({ error: message });
  }
});

router.delete('/:id', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const deleted = localStoreService.deleteSecret(token, req.params.id || '');
    if (!deleted) {
      res.status(404).json({ error: 'Credential not found' });
      return;
    }

    res.json({ message: 'Credential deleted successfully' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete credential';
    res.status(400).json({ error: message });
  }
});

router.post('/:id/test', (req: Request, res: Response) => {
  try {
    const token = requireToken(req, res);
    if (!token) {
      return;
    }

    const result = localStoreService.testSecret(token, req.params.id || '');

    res.json({
      testResult: {
        success: result.isValid,
        message: result.message,
        testedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to test credential';
    res.status(400).json({ error: message });
  }
});

router.post('/resolve', (req: Request, res: Response) => {
  res.status(403).json({
    error: 'Direct credential resolution is disabled in local-only secure mode.',
  });
});

router.get('/types/list', (_req: Request, res: Response) => {
  const types = [
    { type: 'github', requiredFields: ['token'] },
    { type: 'gitlab', requiredFields: ['token'] },
    { type: 'bitbucket', requiredFields: ['username', 'app_password'] },
    { type: 'jira', requiredFields: ['email', 'api_token'] },
    { type: 'jenkins', requiredFields: ['username', 'api_token'] },
    { type: 'aws', requiredFields: ['access_key_id', 'secret_access_key'] },
    { type: 'azure', requiredFields: ['client_id', 'client_secret', 'tenant_id'] },
    { type: 'gcp', requiredFields: ['service_account_json'] },
    { type: 'database', requiredFields: ['host', 'port', 'username', 'password', 'database'] },
    { type: 'ssh_key', requiredFields: ['private_key'] },
    { type: 'api_key', requiredFields: ['api_key'] },
    { type: 'oauth_token', requiredFields: ['access_token'] },
    { type: 'npm', requiredFields: ['token'] },
    { type: 'docker', requiredFields: ['username', 'password'] },
    { type: 'kubernetes', requiredFields: ['kubeconfig'] },
    { type: 'custom', requiredFields: ['value'] },
  ];

  res.json({ types });
});

export default router;
