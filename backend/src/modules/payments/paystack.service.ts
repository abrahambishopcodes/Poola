import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import type { RedisClientType } from 'redis';

const BANKS_CACHE_KEY = 'payments:paystack:banks:nigeria';
const BANKS_STALE_CACHE_KEY = `${BANKS_CACHE_KEY}:stale`;
const BANKS_CACHE_SECONDS = 12 * 60 * 60;
const BANKS_STALE_CACHE_SECONDS = 7 * 24 * 60 * 60;

export type Bank = { name: string; code: string };

type PaystackResponse<T> = {
  status: boolean;
  message?: string;
  data?: T;
  meta?: { pageCount?: number };
};

export class PaymentProviderUnavailableError extends ServiceUnavailableException {
  constructor(
    message: string,
    readonly temporary: boolean,
  ) {
    super({ code: 'PAYOUT_PROVIDER_UNAVAILABLE', message });
  }
}

@Injectable()
export class PaystackService {
  constructor(
    private readonly config: ConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
  ) {}

  async listBanks(): Promise<Bank[]> {
    const fresh = await this.redis.get(BANKS_CACHE_KEY);
    if (fresh) return this.parseBanks(fresh);

    try {
      const banks: Bank[] = [];
      let page = 1;
      let pageCount = 1;

      do {
        const result = await this.request<
          Array<{ name?: unknown; code?: unknown; active?: unknown }>
        >(`/bank?country=nigeria&perPage=100&page=${page}`);
        if (!Array.isArray(result.data)) {
          throw new PaymentProviderUnavailableError(
            'The bank provider returned an invalid response',
            false,
          );
        }

        for (const bank of result.data) {
          if (
            typeof bank.name === 'string' &&
            typeof bank.code === 'string' &&
            bank.code.length > 0 &&
            bank.active !== false
          ) {
            banks.push({ name: bank.name, code: bank.code });
          }
        }
        pageCount = Math.min(result.meta?.pageCount ?? page, 20);
        page += 1;
      } while (page <= pageCount);

      if (banks.length === 0) {
        throw new PaymentProviderUnavailableError(
          'The bank provider returned no available banks',
          false,
        );
      }

      const serialized = JSON.stringify(banks);
      await Promise.all([
        this.redis.set(BANKS_CACHE_KEY, serialized, {
          EX: BANKS_CACHE_SECONDS,
        }),
        this.redis.set(BANKS_STALE_CACHE_KEY, serialized, {
          EX: BANKS_STALE_CACHE_SECONDS,
        }),
      ]);
      return banks;
    } catch (error) {
      if (error instanceof PaymentProviderUnavailableError && error.temporary) {
        const stale = await this.redis.get(BANKS_STALE_CACHE_KEY);
        if (stale) return this.parseBanks(stale);
      }
      throw error;
    }
  }

  async resolveAccount(bankCode: string, accountNumber: string) {
    const query = new URLSearchParams({
      bank_code: bankCode,
      account_number: accountNumber,
    });
    const result = await this.request<{
      account_name?: unknown;
      account_number?: unknown;
    }>(`/bank/resolve?${query.toString()}`);

    if (
      typeof result.data?.account_name !== 'string' ||
      typeof result.data.account_number !== 'string' ||
      result.data.account_number !== accountNumber
    ) {
      throw new BadRequestException({
        code: 'PAYOUT_ACCOUNT_NOT_RESOLVED',
        message: 'The bank account could not be verified',
      });
    }
    return { accountName: result.data.account_name };
  }

  private async request<T>(path: string) {
    const secret = this.config.get<string>('PAYSTACK_SECRET_KEY');
    if (!secret) {
      throw new PaymentProviderUnavailableError(
        'The bank verification provider is not configured',
        false,
      );
    }

    const baseUrl = this.config
      .get<string>('PAYSTACK_BASE_URL', 'https://api.paystack.co')
      .replace(/\/$/, '');
    let response: Response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        headers: { Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new PaymentProviderUnavailableError(
        'The bank verification provider is temporarily unavailable',
        true,
      );
    }

    if (!response.ok) {
      if (response.status === 400 || response.status === 404) {
        throw new BadRequestException({
          code: 'PAYOUT_ACCOUNT_NOT_RESOLVED',
          message: 'The bank account could not be verified',
        });
      }
      throw new PaymentProviderUnavailableError(
        response.status === 401 || response.status === 403
          ? 'The bank verification provider credentials are invalid'
          : 'The bank verification provider is temporarily unavailable',
        response.status === 429 || response.status >= 500,
      );
    }

    let result: PaystackResponse<T>;
    try {
      result = (await response.json()) as PaystackResponse<T>;
    } catch {
      throw new PaymentProviderUnavailableError(
        'The bank provider returned an invalid response',
        false,
      );
    }
    if (result.status !== true || result.data === undefined) {
      throw new BadRequestException({
        code: 'PAYOUT_ACCOUNT_NOT_RESOLVED',
        message: 'The bank account could not be verified',
      });
    }
    return result;
  }

  private parseBanks(serialized: string): Bank[] {
    const value: unknown = JSON.parse(serialized);
    if (
      !Array.isArray(value) ||
      !value.every(
        (bank) =>
          bank &&
          typeof bank.name === 'string' &&
          typeof bank.code === 'string',
      )
    ) {
      throw new PaymentProviderUnavailableError(
        'The cached bank list is invalid',
        false,
      );
    }
    return value as Bank[];
  }
}
