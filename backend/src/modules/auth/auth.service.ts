import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import type { AuthProvider, User } from '../../generated/prisma/client.js';
import type { RedisClientType } from 'redis';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import { TokenService } from '../tokens/token.service.js';
import type {
  DeviceInfo,
  OAuthRequest,
  OtpRequest,
  OtpVerify,
  RefreshRequest,
} from './auth.schemas.js';
import { normalizeNigerianPhone } from './phone.util.js';
import {
  OAuthTokenVerifier,
  type OAuthProvider,
} from './oauth-token-verifier.service.js';
import { OtpDeliveryService } from './otp-delivery.service.js';

const OTP_TTL_SECONDS = 300;
const SESSION_TTL_DAYS = 30;
const SESSION_ABSOLUTE_DAYS = 90;
const REFRESH_GRACE_SECONDS = 15;

type SessionResponse = {
  accessToken: string;
  refreshToken: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly delivery: OtpDeliveryService,
    private readonly oauthVerifier: OAuthTokenVerifier,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
  ) {}

  async requestOtp(input: OtpRequest, request: Request) {
    const phone = normalizeNigerianPhone(input.phone);
    const ip = request.ip || 'unknown';
    const cooldownKey = `auth:otp:cooldown:${phone}`;
    const cooldown = await this.redis.set(cooldownKey, '1', {
      NX: true,
      EX: 45,
    });
    if (cooldown !== 'OK') {
      throw new HttpException(
        {
          code: 'AUTH_OTP_RESEND_COOLDOWN',
          message: 'Wait before requesting another code',
          resendAfter: 45,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    try {
      await this.incrementLimit(`auth:otp:phone:10m:${phone}`, 600, 3);
      await this.incrementLimit(`auth:otp:phone:day:${phone}`, 86_400, 10);
      await this.incrementLimit(`auth:otp:ip:15m:${ip}`, 900, 10);

      const challengeId = randomUUID();
      const code = this.tokens.createOtp();
      const codeHash = this.tokens.hashOtp(challengeId, phone, code);
      await this.redis.set(
        `auth:otp:challenge:${challengeId}`,
        JSON.stringify({ phone, codeHash }),
        { EX: OTP_TTL_SECONDS },
      );

      let channel: 'WHATSAPP' | 'SMS';
      try {
        channel = await this.delivery.deliver(
          phone,
          code,
          input.channel,
          input.device,
        );
      } catch (error) {
        await this.redis.del(`auth:otp:challenge:${challengeId}`);
        await this.redis.del(cooldownKey);
        throw error;
      }

      await this.writeAudit({
        event: 'OTP_REQUESTED',
        provider: 'PHONE',
        ipAddress: ip,
      });
      return {
        challengeId,
        channel,
        expiresIn: OTP_TTL_SECONDS,
        resendAfter: 45,
      };
    } catch (error) {
      if (
        error instanceof HttpException &&
        error.getStatus() === HttpStatus.TOO_MANY_REQUESTS
      ) {
        await this.redis.del(cooldownKey);
      }
      throw error;
    }
  }

  async verifyOtp(input: OtpVerify, request: Request) {
    const phone = normalizeNigerianPhone(input.phone);
    const challengeKey = `auth:otp:challenge:${input.challengeId}`;
    const serialized = await this.redis.get(challengeKey);
    if (!serialized) throw this.otpError('AUTH_OTP_EXPIRED');

    const challenge = JSON.parse(serialized) as {
      phone: string;
      codeHash: string;
    };
    const attemptsKey = `auth:otp:attempts:${input.challengeId}`;
    const attempts = await this.redis.incr(attemptsKey);
    if (attempts === 1) await this.redis.expire(attemptsKey, OTP_TTL_SECONDS);
    if (attempts > 5) {
      await this.redis.del(challengeKey);
      throw this.otpError('AUTH_OTP_INVALID');
    }

    const actualHash = Buffer.from(
      this.tokens.hashOtp(input.challengeId, phone, input.code),
      'hex',
    );
    const expectedHash = Buffer.from(challenge.codeHash, 'hex');
    const hashMatches =
      actualHash.length === expectedHash.length &&
      timingSafeEqual(actualHash, expectedHash);
    const matches = challenge.phone === phone && hashMatches;
    if (!matches) {
      await this.writeAudit({
        event: 'LOGIN_FAILED',
        provider: 'PHONE',
        ipAddress: request.ip,
      });
      if (attempts === 5) await this.redis.del(challengeKey);
      throw this.otpError('AUTH_OTP_INVALID');
    }

    const consumeKey = `auth:otp:consumed:${input.challengeId}`;
    if (
      (await this.redis.set(consumeKey, '1', {
        NX: true,
        EX: OTP_TTL_SECONDS,
      })) !== 'OK'
    ) {
      throw this.otpError('AUTH_OTP_INVALID');
    }
    await this.redis.del([
      challengeKey,
      attemptsKey,
      `auth:otp:cooldown:${phone}`,
    ]);

    const now = new Date();
    const { user, isNewUser } = await this.prisma.$transaction(
      async (transaction) => {
        let user = await transaction.user.findUnique({
          where: { phoneE164: phone },
        });
        const isNewUser = user === null;
        if (user?.status === 'SUSPENDED' || user?.status === 'DELETED') {
          throw new UnauthorizedException({ code: 'AUTH_ACCOUNT_UNAVAILABLE' });
        }

        if (!user) {
          user = await transaction.user.create({
            data: { phoneE164: phone, phoneVerifiedAt: now },
          });
        } else {
          user = await transaction.user.update({
            where: { id: user.id },
            data: { phoneVerifiedAt: user.phoneVerifiedAt ?? now },
          });
        }

        const identity = await transaction.authIdentity.findUnique({
          where: {
            provider_providerUserId: {
              provider: 'PHONE',
              providerUserId: phone,
            },
          },
        });
        if (identity && identity.userId !== user.id) {
          throw new ConflictException({ code: 'AUTH_PHONE_IDENTITY_CONFLICT' });
        }
        await transaction.authIdentity.upsert({
          where: {
            provider_providerUserId: {
              provider: 'PHONE',
              providerUserId: phone,
            },
          },
          create: { userId: user.id, provider: 'PHONE', providerUserId: phone },
          update: { lastUsedAt: now },
        });
        return { user, isNewUser };
      },
    );

    const session = await this.createSession(user, input.device, request);
    await this.writeAudit({
      userId: user.id,
      event: 'LOGIN_SUCCESS',
      provider: 'PHONE',
      ipAddress: request.ip,
    });
    return {
      ...session,
      user: this.publicUser(user),
      isNewUser,
      onboarding: this.onboarding(user),
    };
  }

  async oauth(provider: OAuthProvider, input: OAuthRequest, request: Request) {
    await this.incrementLimit(
      `auth:oauth:ip:15m:${request.ip || 'unknown'}`,
      900,
      20,
    );
    const claims = await this.oauthVerifier.verify(
      provider,
      input.idToken,
      input.nonce,
    );
    const authProvider: AuthProvider = provider;
    let identity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: authProvider,
          providerUserId: claims.sub,
        },
      },
      include: { user: true },
    });
    let isNewUser = false;
    let user: User;

    if (identity) {
      if (identity.user.status !== 'ACTIVE') {
        throw new UnauthorizedException({ code: 'AUTH_ACCOUNT_UNAVAILABLE' });
      }
      user = identity.user;
      await this.prisma.authIdentity.update({
        where: { id: identity.id },
        data: { lastUsedAt: new Date() },
      });
    } else {
      const email = claims.email?.trim().toLowerCase() || null;
      const verifiedEmail =
        claims.email_verified === true || claims.email_verified === 'true';
      const firstName =
        input.firstName ?? claims.given_name ?? this.firstNameFrom(claims.name);
      const lastName = input.lastName ?? claims.family_name ?? null;
      try {
        user = await this.prisma.$transaction(async (transaction) => {
          const emailInUse = email
            ? await transaction.user.findFirst({ where: { email } })
            : null;
          const createdUser = await transaction.user.create({
            data: {
              firstName,
              lastName,
              email: verifiedEmail && !emailInUse ? email : null,
              emailVerifiedAt: verifiedEmail && !emailInUse ? new Date() : null,
            },
          });
          await transaction.authIdentity.create({
            data: {
              userId: createdUser.id,
              provider: authProvider,
              providerUserId: claims.sub,
              email,
            },
          });
          return createdUser;
        });
        isNewUser = true;
      } catch (error) {
        identity = await this.prisma.authIdentity.findUnique({
          where: {
            provider_providerUserId: {
              provider: authProvider,
              providerUserId: claims.sub,
            },
          },
          include: { user: true },
        });
        if (!identity) throw error;
        user = identity.user;
      }
    }

    const session = await this.createSession(user, input.device, request);
    await this.writeAudit({
      userId: user.id,
      event: 'LOGIN_SUCCESS',
      provider: authProvider,
      ipAddress: request.ip,
    });
    return {
      ...session,
      user: this.publicUser(user),
      isNewUser,
      onboarding: this.onboarding(user),
    };
  }

  async refresh(input: RefreshRequest) {
    const oldHash = this.tokens.hashToken(input.refreshToken);
    const previous = await this.prisma.session.findUnique({
      where: { refreshTokenHash: oldHash },
      include: { user: true },
    });
    if (!previous || previous.revokedAt || previous.user.status !== 'ACTIVE') {
      throw this.sessionRevokedError();
    }

    if (previous.rotatedAt) {
      const retry = await this.redis.get(`auth:refresh:grace:${oldHash}`);
      if (
        retry &&
        Date.now() - previous.rotatedAt.getTime() <=
          REFRESH_GRACE_SECONDS * 1000
      ) {
        return JSON.parse(retry) as SessionResponse;
      }
      await this.prisma.session.updateMany({
        where: { tokenFamilyId: previous.tokenFamilyId, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: 'REFRESH_TOKEN_REUSE' },
      });
      await this.writeAudit({
        userId: previous.userId,
        event: 'TOKEN_REUSE_DETECTED',
        provider: 'PHONE',
      });
      throw this.sessionRevokedError();
    }

    const now = new Date();
    if (previous.expiresAt <= now || previous.absoluteExpiryAt <= now) {
      throw this.sessionRevokedError();
    }
    const refreshToken = this.tokens.createRefreshToken();
    const nextExpiresAt = new Date(
      Math.min(
        now.getTime() + SESSION_TTL_DAYS * 86_400_000,
        previous.absoluteExpiryAt.getTime(),
      ),
    );

    let response: SessionResponse;
    try {
      response = await this.prisma.$transaction(async (transaction) => {
        const next = await transaction.session.create({
          data: {
            userId: previous.userId,
            tokenFamilyId: previous.tokenFamilyId,
            refreshTokenHash: this.tokens.hashToken(refreshToken),
            expiresAt: nextExpiresAt,
            absoluteExpiryAt: previous.absoluteExpiryAt,
            deviceName: previous.deviceName,
            devicePlatform: previous.devicePlatform,
            appVersion: previous.appVersion,
            ipAddress: previous.ipAddress,
          },
        });
        const updated = await transaction.session.updateMany({
          where: { id: previous.id, rotatedAt: null, revokedAt: null },
          data: { rotatedAt: now, replacedById: next.id, lastUsedAt: now },
        });
        if (updated.count !== 1) throw this.sessionRevokedError();
        const issued = await this.issueAccess(
          previous.user,
          next.id,
          refreshToken,
        );
        await this.redis.set(
          `auth:refresh:grace:${oldHash}`,
          JSON.stringify(issued),
          {
            EX: REFRESH_GRACE_SECONDS,
          },
        );
        return issued;
      });
    } catch (error) {
      const [retry, latestSession] = await Promise.all([
        this.redis.get(`auth:refresh:grace:${oldHash}`),
        this.prisma.session.findUnique({
          where: { id: previous.id },
          select: { rotatedAt: true },
        }),
      ]);
      if (
        retry &&
        latestSession?.rotatedAt &&
        Date.now() - latestSession.rotatedAt.getTime() <=
          REFRESH_GRACE_SECONDS * 1000
      ) {
        return JSON.parse(retry) as SessionResponse;
      }
      throw error;
    }

    return response;
  }

  async logout(userId: string, sessionId: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'LOGOUT' },
    });
    await this.redis.set(`auth:session:revoked:${sessionId}`, '1', { EX: 900 });
    await this.writeAudit({ userId, event: 'LOGOUT' });
    return { success: true };
  }

  async logoutAll(userId: string) {
    const now = new Date();
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now, revokedReason: 'LOGOUT_ALL' },
    });
    await this.redis.set(
      `user_revoked_before:${userId}`,
      String(now.getTime()),
      {
        EX: SESSION_ABSOLUTE_DAYS * 86_400,
      },
    );
    await this.writeAudit({ userId, event: 'LOGOUT_ALL' });
    return { success: true };
  }

  async listSessions(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        rotatedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { lastUsedAt: 'desc' },
      select: {
        id: true,
        deviceName: true,
        devicePlatform: true,
        appVersion: true,
        ipAddress: true,
        lastUsedAt: true,
        createdAt: true,
        expiresAt: true,
      },
    });
    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string) {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'REVOKED_BY_USER' },
    });
    if (result.count === 0)
      throw new NotFoundException({ code: 'AUTH_SESSION_NOT_FOUND' });
    await this.redis.set(`auth:session:revoked:${sessionId}`, '1', { EX: 900 });
    await this.writeAudit({ userId, event: 'SESSION_REVOKED' });
    return { success: true };
  }

  async linkIdentity(
    userId: string,
    provider: OAuthProvider,
    input: OAuthRequest,
  ) {
    const claims = await this.oauthVerifier.verify(
      provider,
      input.idToken,
      input.nonce,
    );
    const authProvider: AuthProvider = provider;
    const unique = {
      provider_providerUserId: {
        provider: authProvider,
        providerUserId: claims.sub,
      },
    };
    const existing = await this.prisma.authIdentity.findUnique({
      where: unique,
    });
    if (existing && existing.userId !== userId) {
      throw new ConflictException({ code: 'AUTH_IDENTITY_IN_USE' });
    }
    if (!existing) {
      await this.prisma.authIdentity.create({
        data: {
          userId,
          provider: authProvider,
          providerUserId: claims.sub,
          email: claims.email,
        },
      });
    } else {
      await this.prisma.authIdentity.update({
        where: { id: existing.id },
        data: { lastUsedAt: new Date() },
      });
    }
    await this.writeAudit({
      userId,
      event: 'IDENTITY_LINKED',
      provider: authProvider,
    });
    return { provider: authProvider, linked: true };
  }

  async unlinkIdentity(userId: string, providerName: string) {
    const provider = providerName.toUpperCase() as AuthProvider;
    if (!['PHONE', 'GOOGLE', 'APPLE'].includes(provider)) {
      throw new NotFoundException({ code: 'AUTH_PROVIDER_NOT_FOUND' });
    }
    if (provider === 'PHONE') {
      throw new ConflictException({
        code: 'AUTH_PHONE_REQUIRED',
        message: 'Phone identity cannot be unlinked',
      });
    }
    const identities = await this.prisma.authIdentity.findMany({
      where: { userId },
      select: { id: true, provider: true },
    });
    const target = identities.find(
      (identity) => identity.provider === provider,
    );
    if (!target)
      throw new NotFoundException({ code: 'AUTH_IDENTITY_NOT_FOUND' });
    if (identities.length <= 1) {
      throw new ConflictException({ code: 'AUTH_IDENTITY_LAST_METHOD' });
    }
    await this.prisma.authIdentity.delete({ where: { id: target.id } });
    await this.writeAudit({ userId, event: 'IDENTITY_UNLINKED', provider });
    return { success: true };
  }

  private async createSession(
    user: User,
    device: DeviceInfo | undefined,
    request: Request,
  ) {
    const now = new Date();
    const absoluteExpiryAt = new Date(
      now.getTime() + SESSION_ABSOLUTE_DAYS * 86_400_000,
    );
    const refreshToken = this.tokens.createRefreshToken();
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenFamilyId: randomUUID(),
        refreshTokenHash: this.tokens.hashToken(refreshToken),
        expiresAt: new Date(
          Math.min(
            now.getTime() + SESSION_TTL_DAYS * 86_400_000,
            absoluteExpiryAt.getTime(),
          ),
        ),
        absoluteExpiryAt,
        deviceName: device?.deviceName,
        devicePlatform: device?.devicePlatform,
        appVersion: device?.appVersion,
        ipAddress: request.ip,
      },
    });
    return this.issueAccess(user, session.id, refreshToken);
  }

  private async issueAccess(
    user: User,
    sessionId: string,
    refreshToken: string,
  ): Promise<SessionResponse> {
    const onboarded = user.phoneVerifiedAt !== null && user.firstName !== null;
    const accessToken = await this.tokens.signAccessToken({
      sub: user.id,
      sid: sessionId,
      tier: user.planTier,
      onboarded,
    });
    return { accessToken, refreshToken };
  }

  private publicUser(user: User) {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      phoneE164: user.phoneE164,
      phoneVerifiedAt: user.phoneVerifiedAt,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
      planTier: user.planTier,
      defaultTone: user.defaultTone,
    };
  }

  private onboarding(user: User) {
    return {
      requiresPhone: user.phoneVerifiedAt === null,
      requiresProfile: user.firstName === null,
    };
  }

  private firstNameFrom(name?: string) {
    return name?.trim().split(/\s+/)[0] || null;
  }

  private async incrementLimit(
    key: string,
    ttlSeconds: number,
    maximum: number,
  ) {
    const count = await this.redis.incr(key);
    if (count === 1) await this.redis.expire(key, ttlSeconds);
    if (count > maximum) {
      throw new HttpException(
        {
          code: 'AUTH_RATE_LIMITED',
          message: 'Too many requests; try again later',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private otpError(code: 'AUTH_OTP_INVALID' | 'AUTH_OTP_EXPIRED') {
    return new UnauthorizedException({
      code,
      message: 'The verification code is invalid or expired',
    });
  }

  private sessionRevokedError() {
    return new UnauthorizedException({
      code: 'AUTH_SESSION_REVOKED',
      message: 'Session is invalid or revoked',
    });
  }

  private async writeAudit(input: {
    userId?: string;
    event: string;
    provider?: string;
    ipAddress?: string;
  }) {
    await this.prisma.authAuditLog.create({ data: input });
  }
}
