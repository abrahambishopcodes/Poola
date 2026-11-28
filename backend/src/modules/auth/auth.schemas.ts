import { z } from 'zod';

export const DeviceSchema = z.object({
  deviceName: z.string().trim().min(1).max(100).optional(),
  devicePlatform: z.enum(['android', 'ios', 'web']).optional(),
  appVersion: z.string().trim().max(40).optional(),
  smsRetrieverHash: z
    .string()
    .regex(/^[A-Za-z0-9+/]{11}$/)
    .optional(),
});

export const OtpRequestSchema = z.object({
  phone: z.string().trim().min(7).max(24),
  channel: z.enum(['WHATSAPP', 'SMS']).default('WHATSAPP'),
  device: DeviceSchema.optional(),
});

export const OtpVerifySchema = z.object({
  challengeId: z.uuid(),
  phone: z.string().trim().min(7).max(24),
  code: z.string().regex(/^\d{6}$/),
  device: DeviceSchema.optional(),
});

export const OAuthSchema = z.object({
  idToken: z.string().min(20).max(10_000),
  nonce: z.string().min(8).max(256).optional(),
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  device: DeviceSchema.optional(),
});

export const RefreshSchema = z.object({
  refreshToken: z.string().regex(/^pl_rt_[A-Za-z0-9_-]{43}$/),
});

export type DeviceInfo = z.infer<typeof DeviceSchema>;
export type OtpRequest = z.infer<typeof OtpRequestSchema>;
export type OtpVerify = z.infer<typeof OtpVerifySchema>;
export type OAuthRequest = z.infer<typeof OAuthSchema>;
export type RefreshRequest = z.infer<typeof RefreshSchema>;
