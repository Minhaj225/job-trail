import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { REFRESH_COOKIE_NAME } from './constants.js';

const JWT_ISSUER = 'jobtrail-api';
const JWT_AUDIENCE = 'jobtrail-client';

/**
 * Signs a short-lived access JWT (HS256).
 * `sid` ties the token to a Session so logout can revoke it before it expires.
 * @param {{ userId: string, sessionId: string }} ids
 * @returns {string}
 */
export function signAccessToken({ userId, sessionId }) {
  return jwt.sign({ sub: String(userId), sid: String(sessionId) }, config.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: config.JWT_ACCESS_EXPIRES_IN,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

/**
 * Verifies an access JWT and returns its payload; throws a jsonwebtoken error otherwise.
 * Security: `algorithms` is pinned so `alg: none` or a swapped algorithm is rejected.
 * @param {string} token
 */
export function verifyAccessToken(token) {
  return jwt.verify(token, config.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

/** Generates an opaque refresh token: 48 random bytes (384 bits), base64url. */
export function generateRefreshToken() {
  return crypto.randomBytes(48).toString('base64url');
}

/**
 * SHA-256 hex digest of a token. A fast hash is correct here: the refresh token
 * has 384 bits of entropy, so it can't be brute-forced like a password could.
 * Only this hash is stored in the database, never the token itself.
 * @param {string} token
 */
export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Cookie options shared by set and clear; they must match (esp. `path`) for the browser to clear it. */
function refreshCookieOptions() {
  return {
    httpOnly: true, // JavaScript (and so XSS) can't read it
    secure: config.NODE_ENV === 'production', // HTTPS only in production
    sameSite: 'strict', // not sent on cross-site requests (CSRF defence)
    path: '/api/auth', // only sent to auth routes
  };
}

/**
 * Sets the httpOnly refresh cookie.
 * @param {import('express').Response} res
 * @param {string} token Raw refresh token
 * @param {Date} expiresAt Absolute expiry of the session
 */
export function setRefreshCookie(res, token, expiresAt) {
  res.cookie(REFRESH_COOKIE_NAME, token, { ...refreshCookieOptions(), expires: expiresAt });
}

/** Clears the refresh cookie, using the same options it was set with. */
export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());
}
