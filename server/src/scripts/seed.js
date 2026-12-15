import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import Application from '../models/Application.js';

const DEMO_USER = { name: 'Demo User', email: 'demo@jobtrail.dev', password: 'Demo@1234' };
const DAY_MS = 24 * 60 * 60 * 1000;

// The stages each final status has passed through, in order.
const PATHS = {
  Wishlist: ['Wishlist'],
  Applied: ['Applied'],
  OA: ['Applied', 'OA'],
  Interview: ['Applied', 'OA', 'Interview'],
  Offer: ['Applied', 'OA', 'Interview', 'Offer'],
  Rejected: ['Applied', 'Rejected'],
};

// prettier-ignore
// [company, role, jobType, location, final status, days ago, notes, optional custom path]
const SAMPLES = [
  ['Google', 'Software Engineer', 'Full-time', 'Bengaluru', 'Interview', 52, 'Referral from a senior.'],
  ['Microsoft', 'SDE Intern', 'Internship', 'Hyderabad', 'Offer', 58, 'Offer letter received.'],
  ['Amazon', 'SDE I', 'Full-time', 'Chennai', 'OA', 40, 'OA: 2 coding questions, 90 min.'],
  ['Flipkart', 'Backend Engineer', 'Full-time', 'Bengaluru', 'Rejected', 55, ''],
  ['Razorpay', 'Software Engineer', 'Full-time', 'Bengaluru', 'Interview', 35, 'Machine coding round next.'],
  ['Swiggy', 'SDE Intern', 'Internship', 'Bengaluru', 'Applied', 12, ''],
  ['Zoho', 'Member Technical Staff', 'Full-time', 'Chennai', 'Applied', 20, ''],
  ['Atlassian', 'Graduate Engineer', 'Full-time', 'Remote', 'Wishlist', 5, 'Opens in January.'],
  ['Stripe', 'Backend Engineer Intern', 'Internship', 'Remote', 'Rejected', 45, 'Rejected after OA.', ['Applied', 'OA', 'Rejected']],
  ['CRED', 'Frontend Engineer', 'Full-time', 'Bengaluru', 'OA', 18, ''],
  ['Uber', 'Software Engineer', 'Full-time', 'Hyderabad', 'Applied', 9, ''],
  ['Adobe', 'Software Engineering Intern', 'Internship', 'Noida', 'Rejected', 30, ''],
  ['Freshworks', 'Associate Engineer', 'Contract', 'Chennai', 'Applied', 25, 'Six-month contract.'],
  ['PhonePe', 'SDE I', 'Full-time', 'Pune', 'OA', 14, ''],
  ['Meesho', 'Software Engineer', 'Full-time', 'Bengaluru', 'Wishlist', 3, 'Waiting for the application link.'],
];

/** Turns a sample row into an application document with a history consistent with its status. */
function buildApplication(userId, now, sample) {
  const [company, role, jobType, location, status, daysAgo, notes, customPath] = sample;
  const path = customPath ?? PATHS[status];
  const start = now - daysAgo * DAY_MS;
  // Each stage happens 3 days after the previous one, but never in the future.
  const statusHistory = path.map((s, i) => ({
    status: s,
    changedAt: new Date(Math.min(start + i * 3 * DAY_MS, now)),
  }));
  const last = statusHistory[statusHistory.length - 1].changedAt;
  const app = {
    user: userId,
    company,
    role,
    jobType,
    location,
    status,
    notes,
    jobLink: `https://careers.example.com/${company.toLowerCase()}`,
    statusHistory,
    createdAt: last, // new documents get updatedAt = createdAt, so "recently updated" varies
  };
  if (status !== 'Wishlist') app.appliedDate = new Date(start);
  return app;
}

/** Creates or resets the demo user and replaces their applications. Safe to run repeatedly. */
async function seed() {
  let user = await User.findOne({ email: DEMO_USER.email });
  if (user) {
    user.name = DEMO_USER.name;
    user.password = DEMO_USER.password; // re-hashed by the pre-save hook
  } else {
    user = new User(DEMO_USER);
  }
  await user.save();

  const [apps, sessions] = await Promise.all([
    Application.deleteMany({ user: user._id }),
    Session.deleteMany({ user: user._id }),
  ]);

  const now = Date.now();
  const docs = SAMPLES.map((sample) => buildApplication(user._id, now, sample));
  await Application.insertMany(docs);

  console.log(`Demo user: ${DEMO_USER.email}`);
  console.log(`Removed ${apps.deletedCount} applications and ${sessions.deletedCount} sessions`);
  console.log(`Inserted ${docs.length} applications`);
}

if (config.NODE_ENV === 'production') {
  console.error('Refusing to seed with NODE_ENV=production.');
  process.exit(1);
}

try {
  await connectDB();
  await seed();
} catch (err) {
  console.error(`Seed failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
