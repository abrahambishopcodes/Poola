import { ConfigService } from '@nestjs/config';
import type { RedisClientType } from 'redis';
import { OtpService } from '../../../../src/modules/otp/otp.service.js';
import { TokenService } from '../../../../src/modules/tokens/token.service.js';

function makeRedis(overrides: Record<string, unknown> = {}) {
  return {
    set: vi.fn().mockResolvedValue('OK'),
    get: vi.fn().mockResolvedValue(null),
    del: vi.fn().mockResolvedValue(1),
    incr: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(true),
    ...overrides,
  } as unknown as RedisClientType;
}

describe('OtpService', () => {
  const tokens = new TokenService(
    new ConfigService({
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      OTP_HMAC_SECRET: 'b'.repeat(32),
    }),
  );

  it('creates a WhatsApp-first challenge and stores only its HMAC', async () => {
    const redis = makeRedis();
    const delivery = { deliver: vi.fn().mockResolvedValue('WHATSAPP') };
    const service = new OtpService(tokens, delivery as never, redis);

    const response = await service.request(
      { phone: '08012345678', channel: 'WHATSAPP' },
      '127.0.0.1',
    );

    expect(response).toMatchObject({
      channel: 'WHATSAPP',
      expiresIn: 300,
      resendAfter: 45,
    });
    const payload = JSON.parse(String(vi.mocked(redis.set).mock.calls[1][1]));
    const code = delivery.deliver.mock.calls[0][1];
    expect(payload).toEqual({
      phone: '+2348012345678',
      codeHash: tokens.hashOtp(response.challengeId, '+2348012345678', code),
    });
    expect(payload.code).toBeUndefined();
  });

  it('enforces the per-phone request limit before sending', async () => {
    const delivery = { deliver: vi.fn() };
    const service = new OtpService(
      tokens,
      delivery as never,
      makeRedis({ incr: vi.fn().mockResolvedValue(4) }),
    );

    await expect(
      service.request(
        { phone: '08012345678', channel: 'WHATSAPP' },
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({ status: 429 });
    expect(delivery.deliver).not.toHaveBeenCalled();
  });

  it('consumes a valid challenge once and returns its normalized phone', async () => {
    const challengeId = '019a9c2e-0000-7000-8000-000000000001';
    const code = '123456';
    const redis = makeRedis({
      get: vi.fn().mockResolvedValue(
        JSON.stringify({
          phone: '+2348012345678',
          codeHash: tokens.hashOtp(challengeId, '+2348012345678', code),
        }),
      ),
    });
    const service = new OtpService(tokens, {} as never, redis);

    await expect(
      service.verify({ challengeId, phone: '08012345678', code }),
    ).resolves.toBe('+2348012345678');
    expect(redis.del).toHaveBeenCalledWith([
      `auth:otp:challenge:${challengeId}`,
      `auth:otp:attempts:${challengeId}`,
      'auth:otp:cooldown:+2348012345678',
    ]);
  });
});
