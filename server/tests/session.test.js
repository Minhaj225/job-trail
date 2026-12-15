import request from 'supertest';
import app from '../src/app.js';
import Session from '../src/models/Session.js';
import { hashToken } from '../src/utils/tokens.js';
import * as db from './db.js';
import {
  CLIENT_URL,
  bearer,
  loginAgent,
  refreshCookieLine,
  refreshCookieValue,
  registerUser,
} from './helpers.js';

const refreshWith = (rawToken) =>
  request(app)
    .post('/api/auth/refresh')
    .set('Origin', CLIENT_URL)
    .set('Cookie', `jt_refresh=${rawToken}`);
const me = (token) => request(app).get('/api/auth/me').set(bearer(token));

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('session storage', () => {
  test('stores only a hash of the refresh token', async () => {
    const { res } = await registerUser();
    const raw = refreshCookieValue(res);
    const session = await Session.findOne().lean();

    expect(session.refreshTokenHash).toBe(hashToken(raw));
    expect(JSON.stringify(session)).not.toContain(raw);
  });
});

describe('POST /api/auth/refresh', () => {
  test('rotates the refresh token and returns a new access token', async () => {
    const { agent, res } = await registerUser();
    const oldRaw = refreshCookieValue(res);
    const before = await Session.findOne();

    const refreshed = await agent.post('/api/auth/refresh').set('Origin', CLIENT_URL);
    const after = await Session.findOne();

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toEqual(expect.any(String));
    expect(refreshed.body.data.user.email).toBeDefined();
    expect(refreshCookieValue(refreshed)).toBeDefined();
    expect(refreshCookieValue(refreshed)).not.toBe(oldRaw);
    expect(after.refreshTokenHash).not.toBe(before.refreshTokenHash);
    expect(after.previousTokenHash).toBe(before.refreshTokenHash);
  });

  test('without a cookie returns 401 UNAUTHORIZED', async () => {
    const res = await request(app).post('/api/auth/refresh').set('Origin', CLIENT_URL);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('rejects a missing Origin with 403 CSRF_REJECTED', async () => {
    const { agent } = await registerUser();
    const res = await agent.post('/api/auth/refresh');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });

  test('rejects a foreign Origin with 403 CSRF_REJECTED', async () => {
    const { agent } = await registerUser();
    const res = await agent.post('/api/auth/refresh').set('Origin', 'http://evil.test');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });

  test('replaying the previous token inside the grace window succeeds without a new cookie', async () => {
    const { agent, res } = await registerUser();
    const oldRaw = refreshCookieValue(res);
    await agent.post('/api/auth/refresh').set('Origin', CLIENT_URL); // rotates

    const replay = await refreshWith(oldRaw);

    expect(replay.status).toBe(200);
    expect(replay.body.data.accessToken).toEqual(expect.any(String));
    expect(replay.headers['set-cookie']).toBeUndefined();
    expect((await Session.findOne()).revokedAt).toBeNull();
  });

  test('replaying the previous token after the grace window revokes the session', async () => {
    const { agent, res } = await registerUser();
    const oldRaw = refreshCookieValue(res);
    await agent.post('/api/auth/refresh').set('Origin', CLIENT_URL); // rotates; agent now holds the new token
    await Session.updateOne({}, { rotatedAt: new Date(Date.now() - 60 * 1000) });

    const replay = await refreshWith(oldRaw);

    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('SESSION_REVOKED');
    expect((await Session.findOne()).revokedAt).not.toBeNull();

    // The legitimate (current) token for that session is now dead too.
    const current = await agent.post('/api/auth/refresh').set('Origin', CLIENT_URL);
    expect(current.status).toBe(401);
    expect(current.body.error.code).toBe('SESSION_REVOKED');
  });

  test('an expired session returns 401 SESSION_REVOKED', async () => {
    const { agent } = await registerUser();
    await Session.updateOne({}, { expiresAt: new Date(Date.now() - 1000) });

    const res = await agent.post('/api/auth/refresh').set('Origin', CLIENT_URL);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_REVOKED');
  });
});

describe('POST /api/auth/logout', () => {
  test('revokes the session, clears the cookie and kills the access token', async () => {
    const { agent, res, accessToken } = await registerUser();
    const raw = refreshCookieValue(res);

    const out = await agent.post('/api/auth/logout').set('Origin', CLIENT_URL);

    expect(out.status).toBe(204);
    expect(refreshCookieLine(out)).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/);
    expect((await Session.findOne()).revokedAt).not.toBeNull();

    const afterLogout = await me(accessToken);
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body.error.code).toBe('SESSION_REVOKED');
    expect((await refreshWith(raw)).status).toBe(401);
  });

  test('is idempotent: no cookie still returns 204', async () => {
    const res = await request(app).post('/api/auth/logout').set('Origin', CLIENT_URL);
    expect(res.status).toBe(204);
  });
});

describe('POST /api/auth/logout-all', () => {
  test('revokes every session of the user', async () => {
    const first = await registerUser();
    const second = await loginAgent(first.credentials);
    expect(await Session.countDocuments({ revokedAt: null })).toBe(2);

    const res = await first.agent
      .post('/api/auth/logout-all')
      .set('Origin', CLIENT_URL)
      .set(bearer(first.accessToken));

    expect(res.status).toBe(204);
    expect(await Session.countDocuments({ revokedAt: null })).toBe(0);
    expect((await me(first.accessToken)).status).toBe(401);
    expect((await me(second.accessToken)).status).toBe(401);
  });
});
