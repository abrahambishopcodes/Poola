import { BadRequestException } from '@nestjs/common';
import { normalizeNigerianPhone } from '../../../../src/modules/auth/phone.util.js';

describe('normalizeNigerianPhone', () => {
  it.each([
    ['08012345678', '+2348012345678'],
    ['8012345678', '+2348012345678'],
    ['2348012345678', '+2348012345678'],
    ['+234 801 234 5678', '+2348012345678'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeNigerianPhone(input)).toBe(expected);
  });

  it.each([
    '+14155552671',
    '+234701234567',
    '+2348312345678',
    '+2346012345678',
  ])('rejects unsupported Nigerian or international number %s', (input) => {
    expect(() => normalizeNigerianPhone(input)).toThrow(BadRequestException);
  });
});
