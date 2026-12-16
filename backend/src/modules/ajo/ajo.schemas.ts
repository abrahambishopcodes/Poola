import { z } from 'zod';

const day = z.iso.date();
const phone = z.string().min(8).max(24);
const member = z.object({ name: z.string().trim().min(1).max(60), phone, hands: z.number().int().min(1).max(3).default(1) });

export const ajoTermsSchema = z.object({
  name: z.string().trim().min(1).max(60),
  amountKobo: z.number().int().min(10_000).refine((value) => value % 100 === 0),
  slots: z.number().int().min(3).max(30),
  frequency: z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY']),
  startsOn: day,
  weekdays: z.array(z.number().int().min(1).max(7)).default([]),
  daysToPay: z.number().int().min(1).max(6).nullish(),
  numberMethod: z.enum(['RANDOM', 'JOIN_ORDER', 'ORGANIZER_ASSIGNS', 'MEMBERS_PICK']),
}).superRefine((value, context) => {
  if (value.frequency === 'DAILY') {
    if (value.weekdays.length < 3 || value.weekdays.length > 7 || new Set(value.weekdays).size !== value.weekdays.length || value.daysToPay != null) {
      context.addIssue({ code: 'custom', message: 'Daily Ajo needs 3 to 7 distinct weekdays and no payment window', path: ['weekdays'] });
    }
  } else if (value.weekdays.length || value.daysToPay != null && (value.daysToPay < 1 || value.daysToPay > 6)) {
    context.addIssue({ code: 'custom', message: 'Invalid weekday or payment window', path: ['daysToPay'] });
  }
  if (value.amountKobo * value.slots > 200_000_000) {
    context.addIssue({ code: 'custom', message: 'Pot exceeds the current limit', path: ['amountKobo'] });
  }
});

export const ajoCreateSchema = ajoTermsSchema.safeExtend({ organizerHands: z.number().int().min(1).max(3).default(1), members: z.array(member).max(35).default([]) });
export const ajoEditSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  amountKobo: z.number().int().min(10_000).optional(),
  slots: z.number().int().min(3).max(30).optional(),
  frequency: z.enum(['DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY']).optional(),
  startsOn: day.optional(),
  weekdays: z.array(z.number().int().min(1).max(7)).optional(),
  daysToPay: z.number().int().min(1).max(6).nullish(),
  numberMethod: z.enum(['RANDOM', 'JOIN_ORDER', 'ORGANIZER_ASSIGNS', 'MEMBERS_PICK']).optional(),
}).refine((value) => Object.keys(value).length > 0);
export const ajoInviteSchema = member;
export const ajoNumberSchema = z.object({ numbers: z.array(z.number().int().min(1).max(30)).min(1).max(3) });
export const ajoPaymentSchema = z.object({ method: z.enum(['TRANSFER', 'CASH', 'OTHER']), reference: z.string().trim().max(120).optional() });
export const ajoPayoutSchema = ajoPaymentSchema.extend({ amountKobo: z.number().int().positive() });
export const ajoRejectSchema = z.object({ reason: z.string().trim().min(1).max(500) });
export const ajoPayoutRejectSchema = z.object({ reason: z.string().trim().max(500).optional() });
export const ajoReportSchema = z.object({ reason: z.enum(['NO_PAYOUT', 'PAYMENT_REJECTED', 'SUSPECTED_SCAM', 'HARASSMENT', 'OTHER']), details: z.string().trim().max(1000).optional() });

export type AjoTermsInput = z.infer<typeof ajoTermsSchema>;
export type AjoCreateInput = z.infer<typeof ajoCreateSchema>;
