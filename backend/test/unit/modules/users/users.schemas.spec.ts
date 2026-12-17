import { describe, expect, it } from 'vitest';
import {
  ResolvePayoutSchema,
  SavePayoutSchema,
  UpdateProfileSchema,
} from '../../../../src/modules/users/users.schemas.js';

describe('users request schemas', () => {
  it('rejects an invalid bank account number', () => {
    expect(
      ResolvePayoutSchema.safeParse({ bankCode: '058', accountNumber: '12345' })
        .success,
    ).toBe(false);
  });

  it('requires a profile update to contain at least one supported field', () => {
    expect(UpdateProfileSchema.safeParse({}).success).toBe(false);
    expect(
      UpdateProfileSchema.safeParse({
        firstName: 'Ada',
        defaultTone: 'NEUTRAL',
      }).success,
    ).toBe(true);
  });

  it('accepts a payout save with the confirmed name and ten digit number', () => {
    expect(
      SavePayoutSchema.safeParse({
        bankCode: '058',
        accountNumber: '0123456789',
        accountName: 'Ada Example',
      }).success,
    ).toBe(true);
  });
});
