import { z } from 'zod';
import { DeviceSchema } from '../../common/schemas/device.schema.js';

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

export type OAuthRequest = z.infer<typeof OAuthSchema>;
export type RefreshRequest = z.infer<typeof RefreshSchema>;
