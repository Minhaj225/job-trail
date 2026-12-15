import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes.js';
import applicationRoutes from './application.routes.js';

const router = Router();

/** GET /api/health: liveness plus whether MongoDB is connected. */
router.get('/health', (req, res) => {
  const db = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({ data: { status: 'ok', db } });
});

router.use('/auth', authRoutes);
router.use('/applications', applicationRoutes);

export default router;
