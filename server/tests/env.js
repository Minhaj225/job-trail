// Jest setupFiles: runs before each test file, so config/env.js sees these values.
// BCRYPT_ROUNDS is the minimum (4) to keep password hashing fast in tests.
process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/unused'; // real tests use the in-memory server
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'a'.repeat(64);
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_TTL_DAYS = '7';
process.env.REFRESH_REUSE_GRACE_SECONDS = '10';
process.env.BCRYPT_ROUNDS = '4';
