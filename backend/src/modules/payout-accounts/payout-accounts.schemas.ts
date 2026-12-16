import { z } from 'zod';

export const resolveAccountSchema = z.object({ bankCode: z.string().min(2).max(12), accountNumber: z.string().regex(/^\d{10}$/) });
export const saveAccountSchema = z.object({ resolutionId: z.uuid(), challengeId: z.uuid().optional(), code: z.string().regex(/^\d{6}$/).optional() });
