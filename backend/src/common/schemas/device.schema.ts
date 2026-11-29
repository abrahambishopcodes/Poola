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

export type DeviceInfo = z.infer<typeof DeviceSchema>;
