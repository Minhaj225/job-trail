import request from 'supertest';
import app from '../src/app.js';

export const CLIENT_URL = process.env.CLIENT_URL;

let counter = 0;

/** Valid registration data with a unique email; override any field. */
export function validUser(overrides = {}) {
  counter += 1;
  return {
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: 'Passw0rd!',
    ...overrides,
  };
}

/** Returns the raw `Set-Cookie` line for the refresh cookie, or undefined if there is none. */
export function refreshCookieLine(res) {
  return (res.headers['set-cookie'] ?? []).find((line) => line.startsWith('jt_refresh='));
}

/** Returns the refresh token value from a response's Set-Cookie header. */
export function refreshCookieValue(res) {
  return refreshCookieLine(res)?.split(';')[0].split('=')[1];
}

/** Header object for an authenticated request. */
export function bearer(accessToken) {
  return { Authorization: `Bearer ${accessToken}` };
}

/**
 * Registers a user. The agent keeps cookies between requests, so the refresh cookie stays
 * attached to it. `/auth` POSTs always carry the Origin header (CSRF check).
 */
export async function registerUser(overrides = {}, agent = request.agent(app)) {
  const credentials = validUser(overrides);
  const res = await agent.post('/api/auth/register').set('Origin', CLIENT_URL).send(credentials);
  return {
    agent,
    res,
    credentials,
    accessToken: res.body.data?.accessToken,
    user: res.body.data?.user,
  };
}

/** Logs in with a fresh agent (a new "device"). */
export async function loginAgent({ email, password }) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/login')
    .set('Origin', CLIENT_URL)
    .send({ email, password });
  return { agent, res, accessToken: res.body.data?.accessToken, user: res.body.data?.user };
}

/** Creates an application for the user owning `accessToken`. Returns the supertest response. */
export function createApplication(accessToken, overrides = {}) {
  return request(app)
    .post('/api/applications')
    .set(bearer(accessToken))
    .send({ company: 'Google', role: 'Software Engineer', ...overrides });
}
