import { z } from 'zod';
import { ExpenseCategory, SplitType } from '../../generated/prisma/client.js';

const MAX_TOTAL_KOBO = 100_000_000 * 100; // ₦100,000,000 in kobo
const MIN_PEOPLE = 2;
const MAX_PEOPLE = 50;

export const CreateExpenseSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80, 'Name is too long'),
  totalKobo: z
    .number()
    .int('Amount must be a whole number')
    .positive('Amount must be above zero')
    .max(MAX_TOTAL_KOBO, 'Amount is too large'),
  category: z.nativeEnum(ExpenseCategory).default(ExpenseCategory.OTHER),
  occurredAt: z.string().datetime().optional(),
  payerId: z.string().uuid('Invalid payer').optional(),
  splitType: z.nativeEnum(SplitType).default(SplitType.EQUAL),
  shares: z
    .array(
      z.object({
        personId: z.string().uuid('Invalid person'),
        shareKobo: z
          .number()
          .int('Share must be a whole number')
          .nonnegative('Share cannot be negative'),
        splitValue: z.number().int().nonnegative().optional(),
        displayName: z.string().trim().min(1).max(60).optional(),
      }),
    )
    .min(MIN_PEOPLE, 'Add at least two people')
    .max(MAX_PEOPLE, 'Too many people'),
});

export type CreateExpenseRequest = z.infer<typeof CreateExpenseSchema>;

export const UpdateExpenseSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  totalKobo: z
    .number()
    .int()
    .positive()
    .max(MAX_TOTAL_KOBO)
    .optional(),
  category: z.nativeEnum(ExpenseCategory).optional(),
  occurredAt: z.string().datetime().optional(),
  payerId: z.string().uuid('Invalid payer').optional(),
  splitType: z.nativeEnum(SplitType).optional(),
  shares: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        personId: z.string().uuid('Invalid person'),
        shareKobo: z.number().int().nonnegative(),
        splitValue: z.number().int().nonnegative().optional(),
        displayName: z.string().trim().min(1).max(60).optional(),
      }),
    )
    .min(MIN_PEOPLE)
    .max(MAX_PEOPLE)
    .optional(),
});

export type UpdateExpenseRequest = z.infer<typeof UpdateExpenseSchema>;

export const ExpenseIdParam = z.object({
  id: z.string().uuid('Invalid expense ID'),
});

export type ExpenseIdParams = z.infer<typeof ExpenseIdParam>;

export const ContactSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(60, 'Name is too long'),
  phoneE164: z.string().optional(),
});

export type ContactRequest = z.infer<typeof ContactSchema>;

export const ContactListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().uuid().optional(),
});

export type ContactListQuery = z.infer<typeof ContactListQuery>;
