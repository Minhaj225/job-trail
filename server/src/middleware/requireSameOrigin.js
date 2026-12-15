import { config } from '../config/env.js';
import AppError from '../utils/AppError.js';

const ALLOWED_ORIGIN = new URL(config.CLIENT_URL).origin;

/**
 * CSRF defence for the cookie-based /auth routes (on top of SameSite=Strict).
 * Browsers always send an Origin header on same-origin and cross-site fetch/XHR POSTs,
 * so a missing or different Origin means the request did not come from our client.
 */
export default function requireSameOrigin(req, res, next) {
  if (req.get('Origin') !== ALLOWED_ORIGIN) {
    return next(new AppError(403, 'CSRF_REJECTED', 'Request origin not allowed'));
  }
  next();
}
