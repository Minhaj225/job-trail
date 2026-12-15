import { rateLimit } from 'express-rate-limit';
import { config } from '../config/env.js';

const MINUTE_MS = 60 * 1000;

/**
 * Builds a per-IP limiter that answers 429 in the standard error envelope.
 * Skipped in tests so suites can make many requests.
 */
function makeLimiter({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.NODE_ENV === 'test',
    handler: (req, res) => {
      res.status(429).json({
        error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests, please try again later' },
      });
    },
  });
}

// Slows password guessing.
export const loginLimiter = makeLimiter({ windowMs: 15 * MINUTE_MS, limit: 10 });
// Limits mass account creation.
export const registerLimiter = makeLimiter({ windowMs: 60 * MINUTE_MS, limit: 10 });
export const refreshLimiter = makeLimiter({ windowMs: 15 * MINUTE_MS, limit: 60 });
