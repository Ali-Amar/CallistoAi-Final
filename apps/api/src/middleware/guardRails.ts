import type { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';

/**
 * LLM Input Guard Rails
 * Classifies and blocks off-topic, abusive, or unsafe user inputs
 * before they reach the LLM or pipeline agents.
 */

// ─── Allowed topic patterns ─────────────────────────────────────────────────
const ALLOWED_TOPICS = [
  // CI/CD core
  /\b(build|test|deploy|pipeline|workflow|ci\/cd|cicd|devops|automation)\b/i,
  // Agents & infra
  /\b(agent|orchestrat|architect|terraform|pulumi|iac|infrastructure)\b/i,
  // Cloud platforms
  /\b(gcp|aws|azure|cloud run|kubernetes|k8s|docker|container|image|registry)\b/i,
  // Version control
  /\b(github|gitlab|git|repo|repository|commit|branch|clone|download)\b/i,
  // Languages & runtimes
  /\b(node|python|java|go|rust|typescript|javascript|typescript|next\.?js|react|express)\b/i,
  // Status & monitoring
  /\b(status|health|log|monitor|metric|error|fail|success|progress|check)\b/i,
  // CallistoAI-specific
  /\b(callisto|mcp|kafka|redis|neo4j|jenkins|worker|service)\b/i,
  // Documentation & secrets
  /\b(doc|documentation|secret|credential|token|key|config|setting)\b/i,
  // URLs (GitHub, GCP docs, etc.)
  /https?:\/\/[^\s]+/i,
  // General help
  /\b(help|explain|what|how|show|list|get|give)\b/i,
];

// ─── Blocked patterns (injections, abuse, off-topic) ────────────────────────
const BLOCKED_PATTERNS = [
  // Prompt injection attempts
  {
    pattern: /ignore (previous|all|prior) instructions?/i,
    reason: 'Prompt injection attempt detected.',
    code: 'PROMPT_INJECTION',
  },
  {
    pattern: /you are now (a )?different|pretend (you are|to be)|act as if/i,
    reason: 'Role-jailbreak attempt detected.',
    code: 'PROMPT_INJECTION',
  },
  {
    pattern: /\[SYSTEM\]|\[INST\]|<<SYS>>|<\|system\|>/i,
    reason: 'System prompt injection detected.',
    code: 'PROMPT_INJECTION',
  },
  // Personal data harvesting
  {
    pattern: /social security|passport number|credit card|bank account|cvv/i,
    reason: 'Sensitive personal data request blocked.',
    code: 'PII_REQUEST',
  },
  // Clearly off-topic
  {
    pattern: /\b(porn|adult content|gambling|cryptocurrency price|stock price|medical diagnosis|legal advice)\b/i,
    reason: 'Off-topic request. Callisto AI only handles DevOps and CI/CD topics.',
    code: 'OFF_TOPIC',
  },
  // Abuse / hate speech
  {
    pattern: /\b(racist|kill|murder|bomb|weapon|hate speech|slur)\b/i,
    reason: 'Abusive content detected.',
    code: 'ABUSE',
  },
];

// ─── Maximum input length ────────────────────────────────────────────────────
const MAX_INPUT_LENGTH = 4000;

export interface GuardRailResult {
  allowed: boolean;
  reason?: string;
  code?: string;
}

/**
 * Analyse a user message and determine if it should be allowed.
 */
export function analyseInput(message: string): GuardRailResult {
  if (!message || typeof message !== 'string') {
    return { allowed: false, reason: 'Empty or invalid message.', code: 'INVALID_INPUT' };
  }

  const trimmed = message.trim();

  // Length check
  if (trimmed.length > MAX_INPUT_LENGTH) {
    return {
      allowed: false,
      reason: `Message too long (${trimmed.length} chars). Maximum is ${MAX_INPUT_LENGTH} characters.`,
      code: 'TOO_LONG',
    };
  }

  // Very short input is fine (e.g., "help", "status")
  if (trimmed.length < 2) {
    return { allowed: false, reason: 'Message too short.', code: 'TOO_SHORT' };
  }

  // Check blocked patterns first (highest priority)
  for (const blocked of BLOCKED_PATTERNS) {
    if (blocked.pattern.test(trimmed)) {
      logger.warn('Guard rail tripped', { code: blocked.code, preview: trimmed.substring(0, 80) });
      return { allowed: false, reason: blocked.reason, code: blocked.code };
    }
  }

  // Check if at least one allowed topic is matched
  const isOnTopic = ALLOWED_TOPICS.some((pattern) => pattern.test(trimmed));
  if (!isOnTopic) {
    // Give benefit of the doubt for very short greetings / confirmations
    const shortAllowList = /^(yes|no|ok|okay|sure|thanks|hello|hi|bye|confirm|cancel|stop)$/i;
    if (!shortAllowList.test(trimmed)) {
      logger.info('Guard rail: off-topic message', { preview: trimmed.substring(0, 80) });
      return {
        allowed: false,
        reason:
          'I can only help with DevOps, CI/CD, build pipelines, deployments, and cloud infrastructure topics. Please ask something related to your project.',
        code: 'OFF_TOPIC',
      };
    }
  }

  return { allowed: true };
}

/**
 * Express middleware — applies guard rails to any endpoint that accepts a `message` field.
 * TEMPORARILY DISABLED: Guard rails are now logged but not blocking.
 * If the message is blocked, it logs a warning but allows the request to proceed.
 * The reason is safe to show directly to the user.
 */
export function guardRailsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const message: string | undefined =
    req.body?.message ?? req.body?.content ?? req.body?.userMessage;

  if (!message) {
    // No message field — let the route handler deal with it
    return next();
  }

  const result = analyseInput(message);

  // Attach guard rail result to request for downstream use (for logging/monitoring)
  (req as any).guardRailResult = result;

  // DISABLED: Guard rails no longer block messages, only log them
  // if (!result.allowed) {
  //   res.status(422).json({
  //     error: 'Guard rail tripped',
  //     guardRailTripped: true,
  //     code: result.code,
  //     reason: result.reason,
  //     userMessage: result.reason, // Safe to display in the UI
  //   });
  //   return;
  // }

  // Always proceed to next middleware/route handler
  next();
}
