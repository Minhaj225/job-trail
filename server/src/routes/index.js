import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

/** GET /api/health: liveness plus whether MongoDB is connected. */
router.get('/health', (req, res) => {
  const db = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({ data: { status: 'ok', db } });
});

// /auth and /applications are mounted here in later phases.

export default router;
