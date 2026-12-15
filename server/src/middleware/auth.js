import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import AppError from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';
import Session from '../models/Session.js';
import User from '../models/User.js';

/**
 * Protects a route. Verifies the Bearer access token AND that its session is still live,
 * so logout / "log out of all devices" take effect immediately instead of after the
 * 15-minute token lifetime. Sets req.user = { id, name, email } and req.sessionId.
 */
export default async function auth(req, res, next) {
  const header = req.get('Authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Access token expired');
    }
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid token');
  }

  const session = mongoose.isValidObjectId(payload.sid)
    ? await Session.findById(payload.sid)
    : null;
  if (!session || String(session.user) !== payload.sub || !session.isActive()) {
    throw new AppError(401, 'SESSION_REVOKED', 'Session is no longer active');
  }

  const user = await User.findById(session.user);
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'User no longer exists');

  req.user = { id: user.id, name: user.name, email: user.email };
  req.sessionId = session.id;
  next();
}
