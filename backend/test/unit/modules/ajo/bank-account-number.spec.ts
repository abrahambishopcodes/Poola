import { randomBytes } from 'node:crypto';
import {
  revealAccountNumber,
  sealAccountNumber,
  sealPayoutAccount,
} from '../../../../src/modules/ajo/bank-account-number.js';

describe('Ajo bank account encryption', () => {
  const key = randomBytes(32).toString('base64');

  it('encrypts account numbers with a fresh nonce and detects tampering', () => {
    const first = sealAccountNumber('0123456789', key);
    const second = sealAccountNumber('0123456789', key);
    expect(first).not.toBe(second);
    expect(first).not.toContain('0123456789');
    expect(revealAccountNumber(first, key)).toBe('0123456789');
    expect(() =>
      revealAccountNumber(first.slice(0, -3) + 'AAA', key),
    ).toThrow();
  });

  it('reads dev payout accounts with their own key, even when both keys exist', () => {
    const secret = randomBytes(32).toString('hex');
    const stored = sealPayoutAccount('0123456789', secret);
    expect(revealAccountNumber(stored, key, secret)).toBe('0123456789');
    expect(() => revealAccountNumber(stored, key, key)).toThrow();
  });

  it('requires a configured key for both storage and retrieval', () => {
    expect(() => sealAccountNumber('0123456789', undefined)).toThrow();
    expect(() =>
      revealAccountNumber(sealAccountNumber('0123456789', key), undefined),
    ).toThrow();
  });
});
