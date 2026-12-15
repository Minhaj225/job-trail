import mongoose from 'mongoose';
import { config } from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';

mongoose.set('sanitizeFilter', true);

try {
  await connectDB();
} catch (err) {
  console.error(`Could not connect to MongoDB at the configured MONGO_URI: ${err.message}`);
  process.exit(1);
}

app.listen(config.PORT);
