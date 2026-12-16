import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { InternalServerErrorException } from '@nestjs/common';

/** Format: v1:base64(nonce):base64(ciphertext):base64(tag). */
export function sealAccountNumber(value: string, keyBase64: string | undefined): string {
  const key = keyBase64 ? Buffer.from(keyBase64, 'base64') : null;
  if (key?.length !== 32 || !/^\d{10}$/.test(value)) {
    throw new InternalServerErrorException({ code: 'BANK_ACCOUNT_ENCRYPT_UNAVAILABLE' });
  }
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return ['v1', nonce.toString('base64'), ciphertext.toString('base64'), cipher.getAuthTag().toString('base64')].join(':');
}

export function revealAccountNumber(value: string, keyBase64: string | undefined): string {
  const parts = value.split(':');
  const key = keyBase64 ? Buffer.from(keyBase64, 'base64') : null;
  if (parts.length !== 4 || parts[0] !== 'v1' || key?.length !== 32) {
    throw new InternalServerErrorException({ code: 'BANK_ACCOUNT_DECRYPT_UNAVAILABLE' });
  }
  try {
    const nonce = Buffer.from(parts[1], 'base64');
    const ciphertext = Buffer.from(parts[2], 'base64');
    const tag = Buffer.from(parts[3], 'base64');
    if (nonce.length !== 12 || tag.length !== 16) throw new Error('Invalid encrypted account');
    const decipher = createDecipheriv('aes-256-gcm', key, nonce);
    decipher.setAuthTag(tag);
    const number = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    if (!/^\d{10}$/.test(number)) throw new Error('Invalid account number');
    return number;
  } catch {
    throw new InternalServerErrorException({ code: 'BANK_ACCOUNT_DECRYPT_FAILED' });
  }
}
