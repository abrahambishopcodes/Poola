import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5500),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url().default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(32),
  OTP_HMAC_SECRET: z.string().min(32),
  SMTP_URL: z.url().optional(),
  MAIL_FROM: z.email().default('no-reply@poola.app'),
});

export type AppEnvironment = z.infer<typeof envSchema>;

export function validateEnvironment(config: Record<string, unknown>) {
  return envSchema.parse(config);
}
