import { ConfigService } from '@nestjs/config';
import { TokenService } from '../../../../src/modules/tokens/token.service.js';

describe('TokenService', () => {
  const service = new TokenService(
    new ConfigService({
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      OTP_HMAC_SECRET: 'b'.repeat(32),
    }),
  );

  it('signs and verifies HS256 access tokens', async () => {
    const token = await service.signAccessToken({
      sub: 'user-1',
      sid: 'session-1',
      tier: 'FREE',
      onboarded: false,
    });

    await expect(service.verifyAccessToken(token)).resolves.toMatchObject({
      sub: 'user-1',
      sid: 'session-1',
      tier: 'FREE',
      onboarded: false,
    });
  });

  it('creates opaque refresh tokens and stores only their SHA-256 digest', () => {
    const first = service.createRefreshToken();
    const second = service.createRefreshToken();

    expect(first).toMatch(/^pl_rt_[A-Za-z0-9_-]{43}$/);
    expect(second).not.toBe(first);
    expect(service.hashToken(first)).toMatch(/^[a-f0-9]{64}$/);
    expect(service.hashToken(first)).not.toContain(first);
  });

  it('creates six-digit OTP codes and challenge-bound HMAC hashes', () => {
    const code = service.createOtp();
    const hash = service.hashOtp('challenge-1', '+2348012345678', code);

    expect(code).toMatch(/^\d{6}$/);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(service.hashOtp('challenge-2', '+2348012345678', code)).not.toBe(hash);
  });
});
