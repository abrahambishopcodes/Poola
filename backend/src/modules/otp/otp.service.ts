import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { RedisClientType } from 'redis';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import { TokenService } from '../tokens/token.service.js';
import { OtpDeliveryService } from './otp-delivery.service.js';
import type { OtpRequest, OtpVerify } from './otp.schemas.js';
import { normalizeNigerianPhone } from './phone.util.js';

const OTP_TTL_SECONDS = 300;

@Injectable()
export class OtpService {
  constructor(
    private readonly tokens: TokenService,
    private readonly delivery: OtpDeliveryService,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
  ) {}

  async request(input: OtpRequest, ipAddress?: string) {
    const phone = normalizeNigerianPhone(input.phone);
    const ip = ipAddress || 'unknown';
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

  async verify(input: OtpVerify) {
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
    if (challenge.phone !== phone || !hashMatches) {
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
    return phone;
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
}
