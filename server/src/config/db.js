import mongoose from 'mongoose';
import { config } from './env.js';

/**
 * Connects Mongoose to MongoDB. Rejects if the server can't be reached so the
 * caller (server.js) can log a clear message and exit.
 */
export async function connectDB() {
  await mongoose.connect(config.MONGO_URI);
}
