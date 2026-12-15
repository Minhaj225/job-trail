import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';
import escapeRegex from '../utils/escapeRegex.js';
import { STATUSES, SORT_MAP } from '../utils/constants.js';
import Application from '../models/Application.js';

/**
 * Loads an application the current user owns. Ownership is part of the query, and a miss is
 * always 404 (never 403) so other users' ids are not revealed.
 */
async function findOwned(req) {
  const application = await Application.findOne({
    _id: req.validated.params.id,
    user: req.user.id,
  });
  if (!application) throw new AppError(404, 'NOT_FOUND', 'Application not found');
  return application;
}

/** Builds the list filter: always scoped to the user, plus optional status/jobType/search. */
function buildListFilter(userId, { status, jobType, search }) {
  const filter = { user: userId };
  if (status) filter.status = status;
  if (jobType) filter.jobType = jobType;
  if (search) {
    // Escaped so user input is matched literally (no regex injection / ReDoS).
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: pattern }, { role: pattern }];
  }
  return filter;
}

/** POST /applications: creates an application with its first status-history entry. */
export async function createApplication(req, res) {
  const body = req.validated.body;
  const status = body.status ?? 'Applied';
  const application = await Application.create({
    ...body,
    status,
    user: req.user.id,
    statusHistory: [{ status, changedAt: new Date() }],
  });
  res.status(201).json({ data: application });
}

/** GET /applications: filtered, sorted, paginated list of the user's applications. */
export async function listApplications(req, res) {
  const query = req.validated.query;
  const { page, limit, sort } = query;
  const filter = buildListFilter(req.user.id, query);
  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(SORT_MAP[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  res.json({ data: items, meta: { page, limit, total, totalPages } });
}

/** GET /applications/stats: counts per status, response rate and the 5 latest updates. */
export async function getStats(req, res) {
  const userId = new mongoose.Types.ObjectId(req.user.id); // aggregate() does not auto-cast
  const [groups, recent] = await Promise.all([
    Application.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.find({ user: userId }).sort({ updatedAt: -1 }).limit(5),
  ]);
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const { _id, count } of groups) byStatus[_id] = count;

  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  // Share of non-wishlist applications that got past "Applied" (heard back in some way).
  const denominator = total - byStatus.Wishlist;
  const responded = denominator - byStatus.Applied;
  const responseRate = denominator > 0 ? Math.round((100 * responded) / denominator) : 0;
  res.json({ data: { total, byStatus, responseRate, recent } });
}

/** GET /applications/:id */
export async function getApplication(req, res) {
  res.json({ data: await findOwned(req) });
}

/** PATCH /applications/:id: updates details (status is changed via its own endpoint). */
export async function updateApplication(req, res) {
  const application = await findOwned(req);
  application.set(req.validated.body);
  await application.save();
  res.json({ data: application });
}

/** PATCH /applications/:id/status: changes status and records it in the history. */
export async function updateStatus(req, res) {
  const application = await findOwned(req);
  const { status } = req.validated.body;
  if (status !== application.status) {
    application.status = status;
    application.statusHistory.push({ status, changedAt: new Date() });
    await application.save();
  }
  res.json({ data: application });
}

/** DELETE /applications/:id */
export async function deleteApplication(req, res) {
  const application = await findOwned(req);
  await application.deleteOne();
  res.status(204).end();
}
