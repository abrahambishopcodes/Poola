import { z } from 'zod';
import { OtpRequestSchema, OtpVerifySchema } from '../otp/otp.schemas.js';

export const UpdateProfileSchema = z
  .object({
    firstName: z.string().trim().min(1).max(60).optional(),
    lastName: z.string().trim().min(1).max(60).optional(),
    defaultTone: z.enum(['FRIENDLY', 'NEUTRAL', 'FIRM', 'PIDGIN']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export const PhoneRequestSchema = OtpRequestSchema;
export const PhoneVerifySchema = OtpVerifySchema.omit({ device: true });
export const ResolvePayoutSchema = z.object({
  bankCode: z.string().trim().min(1).max(20),
  accountNumber: z.string().regex(/^\d{10}$/),
});
export const SavePayoutSchema = ResolvePayoutSchema.extend({
  accountName: z.string().trim().min(1).max(120),
  challengeId: z.uuid().optional(),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
});
export const PayoutOtpSchema = OtpRequestSchema;
