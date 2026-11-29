import { validateEnvironment } from '../../../src/config/env.schema.js';

describe('validateEnvironment', () => {
  const validEnvironment = {
    DATABASE_URL: 'postgresql://poola:poola@localhost:5432/poola',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    OTP_HMAC_SECRET: 'b'.repeat(32),
  };

  it('applies safe local defaults', () => {
    expect(validateEnvironment(validEnvironment)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 5500,
      REDIS_URL: 'redis://localhost:6379',
      MAIL_FROM: 'no-reply@poola.app',
    });
  });

  it('rejects short auth secrets', () => {
    expect(() =>
      validateEnvironment({ ...validEnvironment, JWT_ACCESS_SECRET: 'too-short' }),
    ).toThrow();
  });

  it('rejects malformed database URLs', () => {
    expect(() =>
      validateEnvironment({ ...validEnvironment, DATABASE_URL: 'not-a-url' }),
    ).toThrow();
  });
});
