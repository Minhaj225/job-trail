import { Router } from 'express';
import validate from '../middleware/validate.js';
import auth from '../middleware/auth.js';
import requireSameOrigin from '../middleware/requireSameOrigin.js';
import { loginLimiter, registerLimiter, refreshLimiter } from '../middleware/rateLimiters.js';
import { registerSchema, loginSchema } from '../validators/auth.schema.js';
import * as controller from '../controllers/auth.controller.js';

const router = Router();

// POST routes use cookies, so each one checks Origin (CSRF) first.
router.post(
  '/register',
  requireSameOrigin,
  registerLimiter,
  validate({ body: registerSchema }),
  controller.register,
);
router.post(
  '/login',
  requireSameOrigin,
  loginLimiter,
  validate({ body: loginSchema }),
  controller.login,
);
router.post('/refresh', requireSameOrigin, refreshLimiter, controller.refresh);
router.post('/logout', requireSameOrigin, controller.logout);
router.post('/logout-all', requireSameOrigin, auth, controller.logoutAll);
router.get('/me', auth, controller.me);

export default router;
