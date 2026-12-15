import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/jobtrail'),
  CLIENT_URL: z.url(),
  // 64+ chars so the HS256 signing key can't be brute-forced.
  JWT_ACCESS_SECRET: z.string().min(64),
  JWT_ACCESS_EXPIRES_IN: z.string().min(1).default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  REFRESH_REUSE_GRACE_SECONDS: z.coerce.number().int().min(0).default(10),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
});

/**
 * Parses and validates process.env once at startup.
 * On failure it prints only the names of the invalid variables (never their
 * values, which may be secrets) and exits.
 */
function loadEnv() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((i) => i.path.join('.')))];
    console.error(`Invalid environment variables: ${names.join(', ')}`);
    process.exit(1);
  }
  return Object.freeze(result.data);
}

export const config = loadEnv();
