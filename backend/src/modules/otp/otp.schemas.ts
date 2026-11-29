import { z } from 'zod';
import { DeviceSchema } from '../../common/schemas/device.schema.js';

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

export type OtpRequest = z.infer<typeof OtpRequestSchema>;
export type OtpVerify = z.infer<typeof OtpVerifySchema>;
