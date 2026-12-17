import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    SWAGGER_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5500),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url().default('redis://localhost:6379'),
    JWT_ACCESS_SECRET: z.string().min(32),
    OTP_HMAC_SECRET: z.string().min(32),
    AJO_INVITE_RETENTION_DAYS: z.coerce.number().int().positive().max(36500).optional(),
    BANK_ACCOUNT_ENCRYPTION_KEY: z.string().optional(),
    SMTP_URL: z.url().optional(),
    MAIL_FROM: z.email().default('no-reply@poola.app'),
    WHATSAPP_PHONE_NUMBER_ID: z.string().min(1).optional(),
    WHATSAPP_ACCESS_TOKEN: z.string().min(1).optional(),
    WHATSAPP_TEMPLATE_NAME: z.string().min(1).default('poola_login_otp'),
    WHATSAPP_TEMPLATE_LANGUAGE: z.string().min(2).default('en'),
    WHATSAPP_GRAPH_API_VERSION: z
      .string()
      .regex(/^v\d+\.\d+$/)
      .default('v27.0'),
    TERMII_API_KEY: z.string().min(1).optional(),
    TERMII_SENDER_ID: z.string().min(1).optional(),
    TERMII_BASE_URL: z.url().default('https://api.ng.termii.com'),
    PAYSTACK_SECRET_KEY: z.string().min(1).optional(),
    PAYSTACK_BASE_URL: z.url().default('https://api.paystack.co'),
    PAYOUT_ACCOUNT_ENCRYPTION_KEY: z.string().min(32).optional(),
    GOOGLE_OAUTH_CLIENT_IDS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    APPLE_OAUTH_CLIENT_IDS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      ),
  })
  .superRefine((value, context) => {
    if (
      Boolean(value.WHATSAPP_PHONE_NUMBER_ID) !==
      Boolean(value.WHATSAPP_ACCESS_TOKEN)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN must be configured together',
        path: ['WHATSAPP_PHONE_NUMBER_ID'],
      });
    }
    if (Boolean(value.TERMII_API_KEY) !== Boolean(value.TERMII_SENDER_ID)) {
      context.addIssue({
        code: 'custom',
        message:
          'TERMII_API_KEY and TERMII_SENDER_ID must be configured together',
        path: ['TERMII_API_KEY'],
      });
    }
  });

export type AppEnvironment = z.infer<typeof envSchema>;

export function validateEnvironment(config: Record<string, unknown>) {
  return envSchema.parse(config);
}
