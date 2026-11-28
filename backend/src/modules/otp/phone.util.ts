import { BadRequestException } from '@nestjs/common';

const NIGERIAN_MOBILE_PREFIXES = ['70', '80', '81', '90', '91'];

export function normalizeNigerianPhone(value: string) {
  let digits = value.replace(/[\s()-]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('234')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);

  if (
    !/^\d{10}$/.test(digits) ||
    !NIGERIAN_MOBILE_PREFIXES.some((prefix) => digits.startsWith(prefix))
  ) {
    throw new BadRequestException({
      code: 'AUTH_PHONE_INVALID',
      message: 'Enter a valid Nigerian mobile number',
    });
  }
  return `+234${digits}`;
}
