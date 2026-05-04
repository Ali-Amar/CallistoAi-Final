import express, { type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { sandboxVerificationService } from '../services/sandbox-verification.service.js';

const router = express.Router();

const verifySchema = z.object({
  command: z.string().min(1, 'command is required'),
  timeoutMs: z.number().int().positive().max(120000).optional(),
  image: z.string().min(1).optional(),
  networkMode: z.enum(['none', 'bridge']).optional(),
  workspaceRoot: z.string().optional(),
  readOnlyMount: z.boolean().optional(),
  env: z.record(z.string()).optional(),
});

router.get('/config', (_req: Request, res: Response) => {
  res.status(200).json({
    image: process.env.SANDBOX_DOCKER_IMAGE || 'node:20-alpine',
    networkMode: process.env.SANDBOX_CONTAINER_NETWORK_MODE || 'none',
    maxTimeoutMs: Number.parseInt(process.env.SANDBOX_MAX_TIMEOUT_MS || '120000', 10),
    workspaceRoot: process.env.CALLISTO_WORKSPACE_ROOT || null,
  });
});

router.post('/safety-check', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await sandboxVerificationService.runSafetyCheck();
    res.status(200).json(summary);
  } catch (error) {
    next(error);
  }
});

router.post('/verify', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = verifySchema.parse(req.body || {});
    const result = await sandboxVerificationService.verify(payload);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
