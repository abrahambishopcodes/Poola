import { BadGatewayException, BadRequestException, ConflictException, ForbiddenException, HttpException, HttpStatus, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { RedisClientType } from 'redis';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OtpService } from '../otp/otp.service.js';
import { sealAccountNumber } from '../ajo/bank-account-number.js';
import { NotificationsService } from '../notifications/notifications.service.js';

type Bank = { code: string; name: string };
type Resolved = { userId: string; bankCode: string; bankName: string; accountNumber: string; accountName: string };

@Injectable()
export class PayoutAccountsService {
  constructor(private readonly db: PrismaService, private readonly otp: OtpService, @Inject(REDIS_CLIENT) private readonly redis: RedisClientType, private readonly notifications: NotificationsService) {}

  private secret() {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) throw new ServiceUnavailableException({ code: 'BANK_VERIFICATION_UNAVAILABLE' });
    return secret;
  }

  private async paystack<T>(path: string): Promise<T> {
    let response: Response;
    try {
      response = await fetch('https://api.paystack.co' + path, { headers: { Authorization: 'Bearer ' + this.secret() }, signal: AbortSignal.timeout(8_000) });
    } catch {
      throw new ServiceUnavailableException({ code: 'BANK_VERIFICATION_UNAVAILABLE' });
    }
    if (response.status >= 500 || response.status === 429) throw new ServiceUnavailableException({ code: 'BANK_VERIFICATION_UNAVAILABLE' });
    if (!response.ok) throw new BadGatewayException({ code: 'BANK_VERIFICATION_FAILED' });
    const body = await response.json() as { status?: boolean; data?: T };
    if (!body.status || !body.data) throw new BadGatewayException({ code: 'BANK_VERIFICATION_FAILED' });
    return body.data;
  }

  async banks(): Promise<Bank[]> {
    const data = await this.paystack<Bank[]>('/bank?country=nigeria&perPage=100');
    return data.map(({ code, name }) => ({ code, name }));
  }

  private async rate(userId: string) {
    for (const [suffix, seconds, maximum] of [['hour', 3_600, 5], ['day', 86_400, 10]] as const) {
      const key = 'bank:resolve:' + suffix + ':' + userId;
      const count = await this.redis.incr(key);
      if (count === 1) await this.redis.expire(key, seconds);
      if (count > maximum) throw new HttpException({ code: 'BANK_LOOKUP_LIMIT' }, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async resolve(userId: string, bankCode: string, accountNumber: string) {
    await this.rate(userId);
    const bank = (await this.banks()).find((entry) => entry.code === bankCode);
    if (!bank) throw new BadRequestException({ code: 'BANK_CODE_INVALID' });
    let data: { account_number: string; account_name: string };
    try {
      data = await this.paystack<{ account_number: string; account_name: string }>('/bank/resolve?account_number=' + encodeURIComponent(accountNumber) + '&bank_code=' + encodeURIComponent(bankCode));
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new BadRequestException({ code: 'BANK_ACCOUNT_UNRESOLVED' });
    }
    if (data.account_number !== accountNumber || !data.account_name) throw new BadRequestException({ code: 'BANK_ACCOUNT_UNRESOLVED' });
    const resolutionId = randomUUID();
    const value: Resolved = { userId, bankCode, bankName: bank.name, accountNumber, accountName: data.account_name };
    await this.redis.set('bank:resolution:' + resolutionId, JSON.stringify(value), { EX: 600 });
    return { resolutionId, bankCode, bankName: bank.name, accountLast4: accountNumber.slice(-4), accountName: data.account_name, expiresIn: 600 };
  }

  async get(userId: string) {
    const account = await this.db.payoutAccount.findFirst({ where: { userId, replacedAt: null } });
    return account ? { bankCode: account.bankCode, bankName: account.bankName, accountLast4: account.accountLast4, accountName: account.accountName, verifiedAt: account.verifiedAt } : null;
  }

  async requestChangeOtp(userId: string) {
    const user = await this.db.user.findUnique({ where: { id: userId } });
    if (!user?.phoneE164 || !user.phoneVerifiedAt) throw new ForbiddenException({ code: 'PHONE_VERIFICATION_REQUIRED' });
    if (!await this.get(userId)) throw new BadRequestException({ code: 'BANK_ACCOUNT_NOT_SET' });
    const challenge = await this.otp.request({ phone: user.phoneE164, channel: 'WHATSAPP' });
    await this.redis.set('bank:change:challenge:' + userId, challenge.challengeId, { EX: 300 });
    return challenge;
  }

  async save(userId: string, resolutionId: string, challengeId?: string, code?: string) {
    const raw = await this.redis.get('bank:resolution:' + resolutionId);
    if (!raw) throw new BadRequestException({ code: 'BANK_RESOLUTION_EXPIRED' });
    const value = JSON.parse(raw) as Resolved;
    if (value.userId !== userId) throw new ForbiddenException();
    const current = await this.db.payoutAccount.findFirst({ where: { userId, replacedAt: null } });
    if (current) {
      const expected = await this.redis.get('bank:change:challenge:' + userId);
      if (!challengeId || !code || expected !== challengeId) throw new ForbiddenException({ code: 'BANK_CHANGE_OTP_REQUIRED' });
      const user = await this.db.user.findUniqueOrThrow({ where: { id: userId } });
      if (!user.phoneE164 || await this.otp.verify({ phone: user.phoneE164, challengeId, code }) !== user.phoneE164) throw new ForbiddenException();
    }
    const encrypted = sealAccountNumber(value.accountNumber, process.env.BANK_ACCOUNT_ENCRYPTION_KEY);
    try {
      const account = await this.db.$transaction(async (tx) => {
        if (current) await tx.payoutAccount.update({ where: { id: current.id }, data: { replacedAt: new Date() } });
        const created = await tx.payoutAccount.create({ data: { userId, bankCode: value.bankCode, bankName: value.bankName, accountNumberEnc: encrypted, accountLast4: value.accountNumber.slice(-4), accountName: value.accountName, verifiedAt: new Date() } });
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
        await tx.user.update({ where: { id: userId }, data: { payoutDeferredAt: null, status: user.firstName && user.lastName && user.phoneVerifiedAt ? 'ACTIVE' : 'ONBOARDING' } });
        if (current) {
          const memberships = await tx.ajoMember.findMany({ where: { person: { userId }, status: 'JOINED', ajo: { status: { in: ['SETUP', 'ACTIVE'] } } }, select: { ajoId: true } });
          for (const membership of memberships) {
            const event = await tx.activityEvent.create({ data: { ajoId: membership.ajoId, action: 'AJO_BANK_ACCOUNT_CHANGED' } });
            await this.notifications.enqueueAccountChanged(tx, event.id, membership.ajoId);
          }
        }
        return created;
      });
      await this.redis.del(['bank:resolution:' + resolutionId, 'bank:change:challenge:' + userId]);
      return { bankCode: account.bankCode, bankName: account.bankName, accountLast4: account.accountLast4, accountName: account.accountName, verifiedAt: account.verifiedAt };
    } catch {
      throw new ConflictException({ code: 'BANK_ACCOUNT_SAVE_FAILED' });
    }
  }
}
