import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import type { RedisClientType } from 'redis';
import type { User } from '../../../../src/generated/prisma/client.js';
import type { PrismaService } from '../../../../src/modules/prisma/prisma.service.js';
import { AuthService } from '../../../../src/modules/auth/auth.service.js';
import { TokenService } from '../../../../src/modules/tokens/token.service.js';

const testConfig = new ConfigService({
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  OTP_HMAC_SECRET: 'b'.repeat(32),
});

function makeRedis(overrides: Record<string, unknown> = {}) {
  return {
    set: vi.fn().mockResolvedValue('OK'),
    get: vi.fn().mockResolvedValue(null),
    getDel: vi.fn(),
    del: vi.fn().mockResolvedValue(1),
    incr: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(true),
    ...overrides,
  } as unknown as RedisClientType;
}

function makeUser(overrides: Partial<User> = {}) {
  return {
    id: '019a9c2e-0000-7000-8000-000000000001',
    firstName: null,
    lastName: null,
    phoneE164: '+2348012345678',
    phoneVerifiedAt: new Date(),
    email: null,
    emailVerifiedAt: null,
    payoutDeferredAt: null,
    status: 'ACTIVE',
    planTier: 'FREE',
    defaultTone: 'FRIENDLY',
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  } as User;
}

describe('AuthService OTP and session security', () => {
  const tokenService = new TokenService(testConfig);

  it('verifies a valid phone OTP, creates the phone identity and issues an incomplete session', async () => {
    const challengeId = '019a9c2e-0000-7000-8000-000000000001';
    const code = '123456';
    const user = makeUser();
    const transaction = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(user),
      },
      authIdentity: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue({}),
      },
      person: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({}),
        update: vi.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      $transaction: vi.fn((callback: (tx: typeof transaction) => unknown) =>
        callback(transaction),
      ),
      session: { create: vi.fn().mockResolvedValue({ id: 'session-1' }) },
      payoutAccount: { findFirst: vi.fn().mockResolvedValue(null) },
      authAuditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const otp = { verify: vi.fn().mockResolvedValue('+2348012345678') };
    const redis = makeRedis();
    const service = new AuthService(
      prisma as unknown as PrismaService,
      tokenService,
      otp as never,
      {} as never,
      redis,
    );

    const result = await service.verifyOtp(
      { challengeId, phone: '08012345678', code },
      { ip: '127.0.0.1' } as never,
    );

    expect(result).toMatchObject({
      isNewUser: true,
      onboarding: {
        requiresPhone: false,
        requiresProfile: true,
        requiresPayoutAccount: true,
      },
      user: { phoneE164: '+2348012345678' },
    });
    expect(result.accessToken).toMatch(/^ey/);
    expect(result.refreshToken).toMatch(/^pl_rt_/);
    expect(transaction.authIdentity.upsert).toHaveBeenCalled();
    expect(otp.verify).toHaveBeenCalledWith({
      challengeId,
      phone: '08012345678',
      code,
    });
  });

  it('invalidates a token family when a rotated refresh token is reused outside grace', async () => {
    const priorSession = {
      id: 'session-1',
      userId: 'user-1',
      tokenFamilyId: 'family-1',
      rotatedAt: new Date(Date.now() - 60_000),
      revokedAt: null,
      user: makeUser({ id: 'user-1' }),
    };
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue(priorSession),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      authAuditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const service = new AuthService(
      prisma as unknown as PrismaService,
      tokenService,
      {} as never,
      {} as never,
      makeRedis(),
    );

    await expect(
      service.refresh({ refreshToken: `pl_rt_${'a'.repeat(43)}` }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tokenFamilyId: 'family-1', revokedAt: null },
      }),
    );
  });

  it('rotates refresh tokens and returns the same pair for a retry in the grace window', async () => {
    const refreshToken = `pl_rt_${'b'.repeat(43)}`;
    const previousSession = {
      id: 'session-old',
      userId: 'user-1',
      tokenFamilyId: 'family-1',
      rotatedAt: null,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
      absoluteExpiryAt: new Date(Date.now() + 90 * 86_400_000),
      deviceName: 'Phone',
      devicePlatform: 'android',
      appVersion: '1.0.0',
      ipAddress: '127.0.0.1',
      user: makeUser({ id: 'user-1', firstName: 'Ada' }),
    };
    let cachedResponse: string | null = null;
    const redis = makeRedis({
      get: vi.fn(async () => cachedResponse),
      set: vi.fn(async (key: string, value: string) => {
        if (key.startsWith('auth:refresh:grace:')) cachedResponse = value;
        return 'OK';
      }),
    });
    const transaction = {
      session: {
        create: vi.fn().mockResolvedValue({ id: 'session-new' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      $transaction: vi.fn((callback: (tx: typeof transaction) => unknown) =>
        callback(transaction),
      ),
      session: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce(previousSession)
          .mockResolvedValueOnce({ ...previousSession, rotatedAt: new Date() }),
      },
      payoutAccount: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const service = new AuthService(
      prisma as unknown as PrismaService,
      tokenService,
      {} as never,
      {} as never,
      redis,
    );

    const first = await service.refresh({ refreshToken });
    const second = await service.refresh({ refreshToken });

    expect(first).toMatchObject({
      refreshToken: expect.stringMatching(/^pl_rt_/),
    });
    expect(second).toEqual(first);
    expect(transaction.session.create).toHaveBeenCalledTimes(1);
    const nextSessionData = transaction.session.create.mock.calls[0][0].data;
    expect(nextSessionData.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(nextSessionData.refreshTokenHash).not.toBe(first.refreshToken);
  });
});
