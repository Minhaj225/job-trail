import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import User from '../src/models/User.js';
import * as db from './db.js';
import {
  CLIENT_URL,
  bearer,
  loginAgent,
  refreshCookieLine,
  refreshCookieValue,
  registerUser,
  validUser,
} from './helpers.js';

const SECRET = process.env.JWT_ACCESS_SECRET;
const BASE_OPTIONS = { algorithm: 'HS256', issuer: 'jobtrail-api', audience: 'jobtrail-client' };

const post = (path) => request(app).post(path).set('Origin', CLIENT_URL);
const me = (token) =>
  request(app)
    .get('/api/auth/me')
    .set(token ? bearer(token) : {});

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('POST /api/auth/register', () => {
  test('creates the user and returns an access token and a refresh cookie', async () => {
    const { res, credentials } = await registerUser();

    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Test User', email: credentials.email });
    expect(res.body.data.user.password).toBeUndefined();

    const cookie = refreshCookieLine(res);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/api/auth');
    // The refresh token only ever travels in the cookie, never in the body.
    expect(JSON.stringify(res.body)).not.toContain(refreshCookieValue(res));

    const stored = await User.findOne({ email: credentials.email }).select('+password');
    expect(stored.password).not.toBe(credentials.password);
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  test('rejects a duplicate email with 409 EMAIL_TAKEN', async () => {
    const { credentials } = await registerUser();
    const res = await post('/api/auth/register').send(credentials);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await User.countDocuments()).toBe(1);
  });

  test.each([
    ['invalid email', { email: 'not-an-email' }],
    ['password without a number', { password: 'password' }],
    ['password without a letter', { password: '12345678' }],
    ['password that is too short', { password: 'abc123' }],
    ['missing name', { name: undefined }],
    ['unknown field', { role: 'admin' }],
  ])('rejects %s with 400 VALIDATION_ERROR and details', async (label, overrides) => {
    const res = await post('/api/auth/register').send(validUser(overrides));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThan(0);
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('POST /api/auth/login', () => {
  test('logs in with correct credentials and sets the refresh cookie', async () => {
    const { credentials } = await registerUser();
    const { res } = await loginAgent(credentials);

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(refreshCookieLine(res)).toContain('HttpOnly');
  });

  test('rejects a wrong password with 401 INVALID_CREDENTIALS', async () => {
    const { credentials } = await registerUser();
    const res = await post('/api/auth/login').send({
      email: credentials.email,
      password: 'Wrong1234',
    });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(refreshCookieLine(res)).toBeUndefined();
  });

  test('gives an unknown email the same response as a wrong password', async () => {
    const { credentials } = await registerUser();
    const wrongPassword = await post('/api/auth/login').send({
      email: credentials.email,
      password: 'Nope1234',
    });
    const unknownEmail = await post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Passw0rd!',
    });

    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownEmail.body.error.message).toBe(wrongPassword.body.error.message);
  });

  test('rejects a query-operator payload with 400, never 200', async () => {
    await registerUser();
    const res = await post('/api/auth/login').send({ email: { $gt: '' }, password: 'Passw0rd!' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/auth/me', () => {
  test('returns the current user for a valid token', async () => {
    const { accessToken, credentials } = await registerUser();
    const res = await me(accessToken);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(credentials.email);
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('rejects a missing token', async () => {
    const res = await me();
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('rejects a malformed token', async () => {
    const res = await me('not.a.jwt');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  describe('forged or expired tokens', () => {
    let payload;
    beforeEach(async () => {
      const { accessToken } = await registerUser();
      const { sub, sid } = jwt.decode(accessToken);
      payload = { sub, sid };
    });

    test('rejects a token signed with the wrong secret', async () => {
      const token = jwt.sign(payload, 'b'.repeat(64), { ...BASE_OPTIONS, expiresIn: '15m' });
      expect((await me(token)).status).toBe(401);
    });

    test('rejects the wrong audience', async () => {
      const token = jwt.sign(payload, SECRET, {
        ...BASE_OPTIONS,
        audience: 'other',
        expiresIn: '15m',
      });
      expect((await me(token)).status).toBe(401);
    });

    test('rejects the wrong issuer', async () => {
      const token = jwt.sign(payload, SECRET, {
        ...BASE_OPTIONS,
        issuer: 'other',
        expiresIn: '15m',
      });
      expect((await me(token)).status).toBe(401);
    });

    test('rejects an unsigned alg:none token', async () => {
      const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
      const exp = Math.floor(Date.now() / 1000) + 900;
      const token = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
        ...payload,
        exp,
        iss: BASE_OPTIONS.issuer,
        aud: BASE_OPTIONS.audience,
      })}.`;
      expect((await me(token)).status).toBe(401);
    });

    test('rejects an expired token with TOKEN_EXPIRED', async () => {
      const exp = Math.floor(Date.now() / 1000) - 60;
      const token = jwt.sign({ ...payload, exp }, SECRET, BASE_OPTIONS);
      const res = await me(token);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('TOKEN_EXPIRED');
    });
  });
});
