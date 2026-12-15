import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import '../src/models/User.js';
import '../src/models/Session.js';
import '../src/models/Application.js';

let mongod;

/** Starts an in-memory MongoDB and connects Mongoose to it. Call in beforeAll. */
export async function connect() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  // Build indexes up front so unique constraints (e.g. email) are enforced from test one.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

/** Deletes every document in every collection (keeps indexes). Call in afterEach. */
export async function clear() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

/** Disconnects and stops the in-memory server. Call in afterAll. */
export async function close() {
  await mongoose.disconnect();
  await mongod?.stop();
}
