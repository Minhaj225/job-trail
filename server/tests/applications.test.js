import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import Application from '../src/models/Application.js';
import * as db from './db.js';
import { bearer, createApplication, registerUser } from './helpers.js';

const api = (method, path, token) => {
  const req = request(app)[method](`/api/applications${path}`);
  return token ? req.set(bearer(token)) : req;
};

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('POST /api/applications', () => {
  test('creates an application owned by the caller with one history entry', async () => {
    const { accessToken, user } = await registerUser();
    const res = await createApplication(accessToken, { company: 'Google', status: 'OA' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ company: 'Google', status: 'OA', jobType: 'Full-time' });

    const stored = await Application.findById(res.body.data._id);
    expect(String(stored.user)).toBe(user._id);
    expect(stored.statusHistory).toHaveLength(1);
    expect(stored.statusHistory[0].status).toBe('OA');
  });

  test('defaults the status to Applied', async () => {
    const { accessToken } = await registerUser();
    const res = await createApplication(accessToken);
    expect(res.body.data.status).toBe('Applied');
  });

  test.each([
    ['a missing company', { company: undefined }],
    ['a javascript: job link', { jobLink: 'javascript:alert(1)' }],
    ['a non-URL job link', { jobLink: 'not a url' }],
    ['a future applied date', { appliedDate: '2999-01-01' }],
    ['an unknown field', { user: '507f1f77bcf86cd799439011' }],
    ['an invalid status', { status: 'Hired' }],
  ])('rejects %s with 400', async (label, overrides) => {
    const { accessToken } = await registerUser();
    const res = await createApplication(accessToken, overrides);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await Application.countDocuments()).toBe(0);
  });
});

describe('GET /api/applications', () => {
  test("returns only the caller's applications", async () => {
    const alice = await registerUser();
    const bob = await registerUser();
    await createApplication(alice.accessToken, { company: 'Alice One' });
    await createApplication(alice.accessToken, { company: 'Alice Two' });
    await createApplication(bob.accessToken, { company: 'Bob One' });

    const res = await api('get', '', alice.accessToken);

    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(2);
    expect(res.body.data.map((a) => a.company).sort()).toEqual(['Alice One', 'Alice Two']);
  });

  test('searches company and role case-insensitively', async () => {
    const { accessToken } = await registerUser();
    await createApplication(accessToken, { company: 'Google', role: 'Engineer' });
    await createApplication(accessToken, { company: 'Acme', role: 'Designer' });

    const byCompany = await api('get', '?search=goo', accessToken);
    expect(byCompany.body.data.map((a) => a.company)).toEqual(['Google']);

    const byRole = await api('get', '?search=DESIGN', accessToken);
    expect(byRole.body.data.map((a) => a.company)).toEqual(['Acme']);
  });

  test('treats regex characters in search literally and does not crash', async () => {
    const { accessToken } = await registerUser();
    await createApplication(accessToken, { company: 'Google' });

    const res = await api('get', `?search=${encodeURIComponent('.*(')}`, accessToken);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  test('filters by status and job type', async () => {
    const { accessToken } = await registerUser();
    await createApplication(accessToken, { company: 'A', status: 'Offer', jobType: 'Internship' });
    await createApplication(accessToken, { company: 'B', status: 'Applied' });

    const byStatus = await api('get', '?status=Offer', accessToken);
    expect(byStatus.body.data.map((a) => a.company)).toEqual(['A']);

    const byType = await api('get', '?jobType=Internship', accessToken);
    expect(byType.body.data.map((a) => a.company)).toEqual(['A']);
  });

  test('sorts by company_asc', async () => {
    const { accessToken } = await registerUser();
    for (const company of ['Zeta', 'Alpha', 'Mango']) {
      await createApplication(accessToken, { company });
    }

    const res = await api('get', '?sort=company_asc', accessToken);
    expect(res.body.data.map((a) => a.company)).toEqual(['Alpha', 'Mango', 'Zeta']);
  });

  test('paginates and reports meta', async () => {
    const { accessToken } = await registerUser();
    for (const company of ['A', 'B', 'C']) await createApplication(accessToken, { company });

    const page2 = await api('get', '?limit=2&page=2&sort=company_asc', accessToken);

    expect(page2.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(page2.body.data.map((a) => a.company)).toEqual(['C']);
  });

  test('reports totalPages 1 when there are no results', async () => {
    const { accessToken } = await registerUser();
    const res = await api('get', '', accessToken);
    expect(res.body.meta).toEqual({ page: 1, limit: 10, total: 0, totalPages: 1 });
  });

  test.each([
    ['an invalid status', '?status=Hired'],
    ['an invalid sort', '?sort=random'],
    ['limit above 50', '?limit=51'],
    ['page 0', '?page=0'],
    ['a repeated key', '?status=Offer&status=Applied'],
  ])('rejects %s with 400', async (label, query) => {
    const { accessToken } = await registerUser();
    const res = await api('get', query, accessToken);
    expect(res.status).toBe(400);
  });
});

describe('single application routes', () => {
  test('GET returns the caller own application', async () => {
    const { accessToken } = await registerUser();
    const { body } = await createApplication(accessToken, { company: 'Google' });

    const res = await api('get', `/${body.data._id}`, accessToken);

    expect(res.status).toBe(200);
    expect(res.body.data.company).toBe('Google');
  });

  test("get, update, status and delete on another user's application are all 404", async () => {
    const alice = await registerUser();
    const bob = await registerUser();
    const { body } = await createApplication(alice.accessToken);
    const id = body.data._id;

    const results = await Promise.all([
      api('get', `/${id}`, bob.accessToken),
      api('patch', `/${id}`, bob.accessToken).send({ company: 'Hacked' }),
      api('patch', `/${id}/status`, bob.accessToken).send({ status: 'Offer' }),
      api('delete', `/${id}`, bob.accessToken),
    ]);

    for (const res of results) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
    const stored = await Application.findById(id);
    expect(stored.company).toBe('Google');
    expect(stored.status).toBe('Applied');
  });

  test('a malformed id is 400 INVALID_ID', async () => {
    const { accessToken } = await registerUser();
    const res = await api('get', '/not-an-id', accessToken);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  test('a valid but unknown id is 404', async () => {
    const { accessToken } = await registerUser();
    const res = await api('get', `/${new mongoose.Types.ObjectId()}`, accessToken);
    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/applications/:id', () => {
  test('updates details', async () => {
    const { accessToken } = await registerUser();
    const { body } = await createApplication(accessToken);

    const res = await api('patch', `/${body.data._id}`, accessToken).send({
      company: 'Alphabet',
      notes: 'Referred',
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ company: 'Alphabet', notes: 'Referred' });
    expect((await Application.findById(body.data._id)).company).toBe('Alphabet');
  });

  test('rejects status in the body with a pointer to the status endpoint', async () => {
    const { accessToken } = await registerUser();
    const { body } = await createApplication(accessToken);

    const res = await api('patch', `/${body.data._id}`, accessToken).send({ status: 'Offer' });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].message).toMatch(/status/i);
    expect((await Application.findById(body.data._id)).status).toBe('Applied');
  });

  test('rejects an empty body', async () => {
    const { accessToken } = await registerUser();
    const { body } = await createApplication(accessToken);

    const res = await api('patch', `/${body.data._id}`, accessToken).send({});
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/applications/:id/status', () => {
  test('appends to the history, and the same status twice adds nothing', async () => {
    const { accessToken } = await registerUser();
    const { body } = await createApplication(accessToken);
    const id = body.data._id;

    const first = await api('patch', `/${id}/status`, accessToken).send({ status: 'Interview' });
    const again = await api('patch', `/${id}/status`, accessToken).send({ status: 'Interview' });

    expect(first.status).toBe(200);
    expect(again.status).toBe(200);
    const stored = await Application.findById(id);
    expect(stored.status).toBe('Interview');
    expect(stored.statusHistory.map((h) => h.status)).toEqual(['Applied', 'Interview']);
  });

  test('rejects an invalid status', async () => {
    const { accessToken } = await registerUser();
    const { body } = await createApplication(accessToken);

    const res = await api('patch', `/${body.data._id}/status`, accessToken).send({
      status: 'Hired',
    });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/applications/:id', () => {
  test('removes the application', async () => {
    const { accessToken } = await registerUser();
    const { body } = await createApplication(accessToken);
    const id = body.data._id;

    const res = await api('delete', `/${id}`, accessToken);

    expect(res.status).toBe(204);
    expect(await Application.findById(id)).toBeNull();
    expect((await api('get', `/${id}`, accessToken)).status).toBe(404);
  });
});

describe('authentication and routing', () => {
  test.each([
    ['get', ''],
    ['post', ''],
    ['get', '/stats'],
    ['get', '/507f1f77bcf86cd799439011'],
    ['patch', '/507f1f77bcf86cd799439011'],
    ['patch', '/507f1f77bcf86cd799439011/status'],
    ['delete', '/507f1f77bcf86cd799439011'],
  ])('%s /api/applications%s without a token is 401', async (method, path) => {
    const res = await api(method, path);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('an unknown route is 404 ROUTE_NOT_FOUND', async () => {
    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  test('malformed JSON is 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{ not json');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});
