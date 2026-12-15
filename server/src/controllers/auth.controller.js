import bcrypt from 'bcryptjs';
import { config } from '../config/env.js';
import AppError from '../utils/AppError.js';
import { REFRESH_COOKIE_NAME } from '../utils/constants.js';
import {
  signAccessToken,
  generateRefreshToken,
  hashToken,
  setRefreshCookie,
  clearRefreshCookie,
} from '../utils/tokens.js';
import User from '../models/User.js';
import Session from '../models/Session.js';

// Compared against when the email is unknown so login takes the same time either way
// (prevents user enumeration through response timing).
const DUMMY_HASH = await bcrypt.hash('dummy-password-for-timing', config.BCRYPT_ROUNDS);

/** Sends `{ data: { accessToken, user } }`. The refresh token is never put in the body. */
function sendAuth(res, status, user, session) {
  const accessToken = signAccessToken({ userId: user.id, sessionId: session.id });
  res.status(status).json({ data: { accessToken, user } });
}

/** Starts a session for a user: stores the hashed token, sets the cookie, replies. */
async function startSession(req, res, status, user) {
  const { session, refreshToken } = await Session.createForUser(
    user.id,
    req.get('User-Agent') || '',
  );
  setRefreshCookie(res, refreshToken, session.expiresAt);
  sendAuth(res, status, user, session);
}

/** Clears the cookie and fails with SESSION_REVOKED. */
function failRevoked(res) {
  clearRefreshCookie(res);
  throw new AppError(401, 'SESSION_REVOKED', 'Session is no longer active');
}

/**
 * Rotates a session's refresh token atomically. The filter on the current hash means that
 * of two simultaneous refreshes only one wins; the other returns null.
 */
async function rotate(session, hash) {
  const refreshToken = generateRefreshToken();
  const updated = await Session.findOneAndUpdate(
    { _id: session._id, refreshTokenHash: hash, revokedAt: null },
    {
      $set: {
        previousTokenHash: hash,
        refreshTokenHash: hashToken(refreshToken),
        rotatedAt: new Date(),
      },
    },
    { returnDocument: 'after' },
  );
  return updated ? { session: updated, refreshToken } : null;
}

/** POST /auth/register: creates the user and logs them in. */
export async function register(req, res) {
  const { name, email, password } = req.validated.body;
  const user = await User.create({ name, email, password });
  await startSession(req, res, 201, user);
}

/** POST /auth/login: same 401 for unknown email and wrong password. */
export async function login(req, res) {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email }).select('+password');
  const valid = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_HASH);
  if (!user || !valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  await startSession(req, res, 200, user);
}

/**
 * POST /auth/refresh: rotates the refresh token, with reuse detection.
 * - current token: rotate and issue a new access token
 * - previous token within the grace window: benign race (two tabs), reply without touching the cookie
 * - previous token after the grace window: it was replayed, so revoke the session
 */
export async function refresh(req, res) {
  const raw = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!raw) throw new AppError(401, 'UNAUTHORIZED', 'No refresh token');
  const hash = hashToken(raw);

  const current = await Session.findOne({ refreshTokenHash: hash });
  if (current) {
    if (!current.isActive()) failRevoked(res);
    const rotated = await rotate(current, hash);
    if (rotated) {
      setRefreshCookie(res, rotated.refreshToken, rotated.session.expiresAt);
      return replyForSession(res, rotated.session);
    }
  }

  const previous = await Session.findOne({ previousTokenHash: hash });
  if (previous) {
    const ageMs = Date.now() - (previous.rotatedAt?.getTime() ?? 0);
    if (previous.isActive() && ageMs <= config.REFRESH_REUSE_GRACE_SECONDS * 1000) {
      return replyForSession(res, previous); // benign race: the browser already has the newer cookie
    }
    // Reuse detected: an old token was replayed, so treat it as stolen and kill the session.
    if (!previous.revokedAt)
      await Session.updateOne({ _id: previous._id }, { revokedAt: new Date() });
    failRevoked(res);
  }

  clearRefreshCookie(res);
  throw new AppError(401, 'UNAUTHORIZED', 'Invalid refresh token');
}

/** Loads the session's user and sends a fresh access token. */
async function replyForSession(res, session) {
  const user = await User.findById(session.user);
  if (!user) {
    clearRefreshCookie(res);
    throw new AppError(401, 'UNAUTHORIZED', 'User no longer exists');
  }
  sendAuth(res, 200, user, session);
}

/** POST /auth/logout: revokes the session the cookie belongs to. Idempotent, always 204. */
export async function logout(req, res) {
  const raw = req.cookies?.[REFRESH_COOKIE_NAME];
  if (raw) {
    const hash = hashToken(raw);
    const session =
      (await Session.findOne({ refreshTokenHash: hash })) ??
      (await Session.findOne({ previousTokenHash: hash }));
    if (session && !session.revokedAt) {
      await Session.updateOne({ _id: session._id }, { revokedAt: new Date() });
    }
  }
  clearRefreshCookie(res);
  res.status(204).end();
}

/** POST /auth/logout-all: revokes every session of the current user. */
export async function logoutAll(req, res) {
  await Session.revokeAllForUser(req.user.id);
  clearRefreshCookie(res);
  res.status(204).end();
}

/** GET /auth/me: returns the current user. */
export async function me(req, res) {
  const user = await User.findById(req.user.id);
  res.json({ data: { user } });
}
