import request from 'supertest';
import app from '../src/app.js';
import Application from '../src/models/Application.js';
import { STATUSES } from '../src/utils/constants.js';
import * as db from './db.js';
import { bearer, createApplication, registerUser } from './helpers.js';

const getStats = (token) => request(app).get('/api/applications/stats').set(bearer(token));

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

describe('GET /api/applications/stats', () => {
  test('is all zeros when there are no applications', async () => {
    const { accessToken } = await registerUser();
    const res = await getStats(accessToken);

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(0);
    expect(res.body.data.responseRate).toBe(0);
    expect(res.body.data.recent).toEqual([]);
    expect(Object.keys(res.body.data.byStatus)).toEqual(STATUSES);
    expect(Object.values(res.body.data.byStatus).every((n) => n === 0)).toBe(true);
  });

  test('counts per status and computes the response rate', async () => {
    const { accessToken } = await registerUser();
    const other = await registerUser();
    const statuses = ['Wishlist', 'Applied', 'Applied', 'OA', 'Interview', 'Offer', 'Rejected'];
    for (const status of statuses) await createApplication(accessToken, { status });
    await createApplication(other.accessToken, { status: 'Offer' }); // must not be counted

    const { data } = (await getStats(accessToken)).body;

    expect(data.total).toBe(7);
    expect(data.byStatus).toEqual({
      Wishlist: 1,
      Applied: 2,
      OA: 1,
      Interview: 1,
      Offer: 1,
      Rejected: 1,
    });
    // 7 total - 1 Wishlist = 6 sent; 6 - 2 still "Applied" = 4 heard back; round(4 / 6 * 100) = 67
    expect(data.responseRate).toBe(67);
  });

  test('returns the 5 most recently updated applications, newest first', async () => {
    const { accessToken } = await registerUser();
    const base = Date.now();
    for (let i = 0; i < 7; i += 1) {
      const { body } = await createApplication(accessToken, { company: `Company ${i}` });
      // Set updatedAt explicitly so the order doesn't depend on timing.
      await Application.updateOne(
        { _id: body.data._id },
        { $set: { updatedAt: new Date(base + i * 60_000) } },
        { timestamps: false },
      );
    }

    const { recent } = (await getStats(accessToken)).body.data;

    expect(recent.map((a) => a.company)).toEqual([
      'Company 6',
      'Company 5',
      'Company 4',
      'Company 3',
      'Company 2',
    ]);
  });

  test('is 0% when every application is still a Wishlist item', async () => {
    const { accessToken } = await registerUser();
    await createApplication(accessToken, { status: 'Wishlist' });

    expect((await getStats(accessToken)).body.data.responseRate).toBe(0);
  });
});
