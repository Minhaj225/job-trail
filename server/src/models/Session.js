import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { generateRefreshToken, hashToken } from '../utils/tokens.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * One document per login on a device. The raw refresh token is never stored,
 * only its SHA-256 hash.
 */
const sessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    // The hash before the last rotation; lets us detect a replayed (stolen) token.
    previousTokenHash: { type: String, default: null, index: true },
    rotatedAt: { type: Date, default: null },
    // TTL index: MongoDB deletes expired sessions automatically.
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    revokedAt: { type: Date, default: null },
    userAgent: { type: String, maxlength: 200, default: '' },
  },
  { timestamps: true },
);

/**
 * Creates a session and returns the raw refresh token (shown once, to the cookie).
 * @param {string} userId
 * @param {string} [userAgent]
 * @returns {Promise<{ session: object, refreshToken: string }>}
 */
sessionSchema.statics.createForUser = async function (userId, userAgent = '') {
  const refreshToken = generateRefreshToken();
  const session = await this.create({
    user: userId,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + config.REFRESH_TOKEN_TTL_DAYS * DAY_MS),
    userAgent: userAgent.slice(0, 200),
  });
  return { session, refreshToken };
};

/** Revokes every active session of a user ("log out of all devices"). */
sessionSchema.statics.revokeAllForUser = function (userId) {
  return this.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() });
};

/** True while the session is not revoked and not expired. */
sessionSchema.methods.isActive = function () {
  return !this.revokedAt && this.expiresAt.getTime() > Date.now();
};

export default mongoose.model('Session', sessionSchema);
