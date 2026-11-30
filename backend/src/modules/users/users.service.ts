import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, randomBytes, scryptSync } from 'node:crypto';
import type { Request } from 'express';
import type { AccessTokenClaims } from '../tokens/token.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OtpService } from '../otp/otp.service.js';
import type { OtpRequest } from '../otp/otp.schemas.js';
import {
  PaystackService,
  PaymentProviderUnavailableError,
} from '../payments/paystack.service.js';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import type { RedisClientType } from 'redis';
import { AuthService } from '../auth/auth.service.js';
import type {
  ResolvePayoutSchema,
  SavePayoutSchema,
  UpdateProfileSchema,
} from './users.schemas.js';
import type { z } from 'zod';

type PhoneVerify = { challengeId: string; phone: string; code: string };
type ResolvePayout = z.infer<typeof ResolvePayoutSchema>;
type SavePayout = z.infer<typeof SavePayoutSchema>;
type ProfileUpdate = z.infer<typeof UpdateProfileSchema>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly paystack: PaystackService,
    private readonly config: ConfigService,
    private readonly auth: AuthService,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
  ) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        identities: {
          select: { provider: true, email: true, createdAt: true },
        },
        payoutAccounts: {
          where: { replacedAt: null },
          select: {
            type: true,
            bankCode: true,
            bankName: true,
            accountLast4: true,
            accountName: true,
            verifiedAt: true,
          },
        },
      },
    });
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND' });
    return {
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        phoneE164: user.phoneE164,
        phoneVerifiedAt: user.phoneVerifiedAt,
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt,
        planTier: user.planTier,
        defaultTone: user.defaultTone,
      },
      identities: user.identities,
      payoutAccount: user.payoutAccounts[0] ?? null,
      onboarding: await this.onboarding(user.id),
    };
  }

  async updateProfile(userId: string, input: ProfileUpdate) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: input,
    });
    await this.activateIfReady(userId);
    return {
      user: this.profile(user),
      onboarding: await this.onboarding(userId),
    };
  }

  async requestPhoneOtp(userId: string, input: OtpRequest, ip?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { phoneE164: true },
    });
    const { normalizeNigerianPhone } = await import('../otp/phone.util.js');
    const normalized = normalizeNigerianPhone(input.phone);
    if (
      normalized !== user.phoneE164 &&
      (await this.prisma.user.findUnique({
        where: { phoneE164: normalized },
        select: { id: true },
      }))
    )
      throw new ConflictException({ code: 'USER_PHONE_IN_USE' });
    return this.otp.request(input, ip);
  }

  async verifyPhone(
    claims: AccessTokenClaims,
    input: PhoneVerify,
    request: Request,
  ) {
    const phone = await this.otp.verify(input);
    const current = await this.prisma.user.findUniqueOrThrow({
      where: { id: claims.sub },
    });
    const existing = await this.prisma.user.findUnique({
      where: { phoneE164: phone },
    });
    if (existing && existing.id !== current.id) {
      if (current.phoneVerifiedAt || current.status !== 'ONBOARDING')
        throw new ConflictException({ code: 'USER_PHONE_IN_USE' });
      const targetPerson = await this.prisma.person.findUnique({
        where: { userId: existing.id },
      });
      const pendingPerson = await this.prisma.person.findUnique({
        where: { userId: current.id },
      });
      if (targetPerson && pendingPerson && targetPerson.id !== pendingPerson.id)
        throw new ConflictException({ code: 'USER_PERSON_MERGE_CONFLICT' });
      await this.prisma.$transaction(async (tx) => {
        await tx.authIdentity.updateMany({
          where: { userId: current.id },
          data: { userId: existing.id },
        });
        if (pendingPerson && !targetPerson)
          await tx.person.update({
            where: { id: pendingPerson.id },
            data: { userId: existing.id },
          });
        await tx.session.updateMany({
          where: { userId: current.id, revokedAt: null },
          data: { revokedAt: new Date(), revokedReason: 'ACCOUNT_MERGED' },
        });
        await tx.user.delete({ where: { id: current.id } });
        await tx.user.update({
          where: { id: existing.id },
          data: { phoneVerifiedAt: existing.phoneVerifiedAt ?? new Date() },
        });
      });
      return this.auth.reissueForUser(
        {
          ...existing,
          phoneVerifiedAt: existing.phoneVerifiedAt ?? new Date(),
        },
        claims.sid,
        request,
      );
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: current.id },
        data: { phoneE164: phone, phoneVerifiedAt: new Date() },
      });
      const identity = await tx.authIdentity.findUnique({
        where: {
          provider_providerUserId: { provider: 'PHONE', providerUserId: phone },
        },
      });
      if (identity && identity.userId !== user.id)
        throw new ConflictException({ code: 'USER_PHONE_IN_USE' });
      await tx.authIdentity.upsert({
        where: {
          provider_providerUserId: { provider: 'PHONE', providerUserId: phone },
        },
        create: { userId: user.id, provider: 'PHONE', providerUserId: phone },
        update: { lastUsedAt: new Date() },
      });
      const byPhone = await tx.person.findUnique({
        where: { phoneE164: phone },
      });
      const forUser = await tx.person.findUnique({
        where: { userId: user.id },
      });
      if (byPhone && forUser && byPhone.id !== forUser.id)
        throw new ConflictException({ code: 'USER_PERSON_MERGE_CONFLICT' });
      if (byPhone)
        await tx.person.update({
          where: { id: byPhone.id },
          data: { userId: user.id, phoneE164: null },
        });
      else if (!forUser) await tx.person.create({ data: { userId: user.id } });
      return user;
    });
    await this.activateIfReady(updated.id);
    return this.auth.reissueForUser(updated, claims.sid, request);
  }

  listBanks() {
    return this.paystack.listBanks();
  }

  async resolvePayout(
    claims: AccessTokenClaims,
    input: ResolvePayout,
    request: Request,
  ) {
    await this.limitLookup(claims.sub, 'hour', 3600, 5);
    await this.limitLookup(claims.sub, 'day', 86400, 10);
    try {
      const banks = await this.paystack.listBanks();
      const bank = banks.find((item) => item.code === input.bankCode);
      if (!bank) throw new BadRequestException({ code: 'PAYOUT_BANK_INVALID' });
      const result = await this.paystack.resolveAccount(
        input.bankCode,
        input.accountNumber,
      );
      return {
        ...result,
        bankCode: input.bankCode,
        bankName: bank.name,
        resolved: true,
      };
    } catch (error) {
      if (error instanceof PaymentProviderUnavailableError && error.temporary) {
        const user = await this.prisma.user.update({
          where: { id: claims.sub },
          data: { payoutDeferredAt: new Date() },
        });
        const session = await this.auth.reissueForUser(
          user,
          claims.sid,
          request,
        );
        return { resolved: false, deferred: true, ...session };
      }
      throw error;
    }
  }

  async getPayout(userId: string) {
    const account = await this.prisma.payoutAccount.findFirst({
      where: { userId, replacedAt: null },
      select: {
        type: true,
        bankCode: true,
        bankName: true,
        accountLast4: true,
        accountName: true,
        verifiedAt: true,
        createdAt: true,
      },
    });
    return { payoutAccount: account };
  }

  async requestPayoutOtp(userId: string, input: OtpRequest, ip?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { phoneE164: true, phoneVerifiedAt: true },
    });
    if (!user.phoneE164 || !user.phoneVerifiedAt)
      throw new ConflictException({ code: 'USER_PHONE_REQUIRED' });
    return this.otp.request({ ...input, phone: user.phoneE164 }, ip);
  }

  async savePayout(
    claims: AccessTokenClaims,
    input: SavePayout,
    request: Request,
  ) {
    const current = await this.prisma.payoutAccount.findFirst({
      where: { userId: claims.sub, replacedAt: null },
    });
    if (current) {
      if (!input.challengeId || !input.code)
        throw new ConflictException({
          code: 'PAYOUT_REPLACEMENT_OTP_REQUIRED',
        });
      const user = await this.prisma.user.findUniqueOrThrow({
        where: { id: claims.sub },
        select: { phoneE164: true },
      });
      await this.otp.verify({
        challengeId: input.challengeId,
        code: input.code,
        phone: user.phoneE164 ?? '',
      });
    }
    const bank = (await this.paystack.listBanks()).find(
      (item) => item.code === input.bankCode,
    );
    if (!bank) throw new BadRequestException({ code: 'PAYOUT_BANK_INVALID' });
    const resolved = await this.paystack.resolveAccount(
      input.bankCode,
      input.accountNumber,
    );
    if (
      resolved.accountName.trim().toLocaleLowerCase() !==
      input.accountName.trim().toLocaleLowerCase()
    )
      throw new ConflictException({
        code: 'PAYOUT_ACCOUNT_NAME_MISMATCH',
        message: 'Confirm the account name returned by your bank',
      });
    const keyText = this.config.get<string>('PAYOUT_ACCOUNT_ENCRYPTION_KEY');
    if (!keyText)
      throw new BadRequestException({
        code: 'PAYOUT_ENCRYPTION_NOT_CONFIGURED',
      });
    const cipherText = this.encrypt(input.accountNumber, keyText);
    const user = await this.prisma.$transaction(async (tx) => {
      if (current)
        await tx.payoutAccount.update({
          where: { id: current.id },
          data: { replacedAt: new Date() },
        });
      await tx.payoutAccount.create({
        data: {
          userId: claims.sub,
          type: 'BANK_ACCOUNT',
          bankCode: bank.code,
          bankName: bank.name,
          accountNumberEnc: cipherText,
          accountLast4: input.accountNumber.slice(-4),
          accountName: resolved.accountName,
          verifiedAt: new Date(),
        },
      });
      return tx.user.update({
        where: { id: claims.sub },
        data: { payoutDeferredAt: null },
      });
    });
    await this.activateIfReady(user.id);
    const refreshed = await this.auth.reissueForUser(user, claims.sid, request);
    return {
      ...refreshed,
      payoutAccount: {
        bankCode: bank.code,
        bankName: bank.name,
        accountLast4: input.accountNumber.slice(-4),
        accountName: resolved.accountName,
        verifiedAt: new Date(),
      },
    };
  }

  async deleteAccount(userId: string, sessionId: string) {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now, revokedReason: 'ACCOUNT_DELETED' },
      });
      await tx.payoutAccount.deleteMany({ where: { userId } });
      await tx.authIdentity.deleteMany({ where: { userId } });
      await tx.contact.updateMany({
        where: { person: { userId } },
        data: {
          displayName: 'Deleted user',
          phoneE164: null,
          sharesBank: false,
        },
      });
      await tx.person.updateMany({
        where: { userId },
        data: { phoneE164: null, userId: null },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          firstName: 'Deleted',
          lastName: 'user',
          phoneE164: null,
          phoneVerifiedAt: null,
          email: null,
          emailVerifiedAt: null,
          status: 'DELETED',
          deletedAt: now,
        },
      });
    });
    await this.redis.set(`auth:session:revoked:${sessionId}`, '1', { EX: 900 });
    await this.redis.set(
      `user_revoked_before:${userId}`,
      String(now.getTime()),
      { EX: 90 * 86400 },
    );
    return { success: true };
  }

  private async activateIfReady(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    const account = await this.prisma.payoutAccount.findFirst({
      where: { userId, replacedAt: null },
      select: { id: true },
    });
    if (
      user.phoneVerifiedAt &&
      user.firstName &&
      user.lastName &&
      (account || user.payoutDeferredAt)
    )
      await this.prisma.user.update({
        where: { id: userId },
        data: { status: 'ACTIVE' },
      });
  }

  private async onboarding(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    const account = await this.prisma.payoutAccount.findFirst({
      where: { userId, replacedAt: null },
      select: { id: true },
    });
    return {
      requiresPhone: !user.phoneVerifiedAt,
      requiresProfile: !user.firstName || !user.lastName,
      requiresPayoutAccount: !account && !user.payoutDeferredAt,
    };
  }

  private async limitLookup(
    userId: string,
    window: string,
    ttl: number,
    maximum: number,
  ) {
    const key = `users:payout-lookup:${window}:${userId}`;
    const count = await this.redis.incr(key);
    if (count === 1) await this.redis.expire(key, ttl);
    if (count > maximum)
      throw new ConflictException({ code: 'PAYOUT_LOOKUP_RATE_LIMITED' });
  }

  private encrypt(value: string, secret: string) {
    const key = scryptSync(secret, 'poola:payout-account:v1', 32);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);
    return `v1:${iv.toString('base64url')}:${cipher.getAuthTag().toString('base64url')}:${encrypted.toString('base64url')}`;
  }

  private profile(user: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    phoneE164: string | null;
    phoneVerifiedAt: Date | null;
    email: string | null;
    emailVerifiedAt: Date | null;
    planTier: string;
    defaultTone: string;
  }) {
    return user;
  }
}
