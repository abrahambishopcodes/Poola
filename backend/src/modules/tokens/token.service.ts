import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';

export type AccessTokenClaims = JWTPayload & {
  sub: string;
  sid: string;
  tier: 'FREE' | 'PRO';
  onboarded: boolean;
};

@Injectable()
export class TokenService {
  private readonly key: Uint8Array;
  private readonly otpSecret: Uint8Array;

  constructor(config: ConfigService) {
    this.key = new TextEncoder().encode(config.getOrThrow<string>('JWT_ACCESS_SECRET'));
    this.otpSecret = new TextEncoder().encode(config.getOrThrow<string>('OTP_HMAC_SECRET'));
  }

  async signAccessToken(claims: AccessTokenClaims, expiresInSeconds = 900) {
    return new SignJWT({ sid: claims.sid, tier: claims.tier, onboarded: claims.onboarded })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(claims.sub)
      .setIssuedAt()
      .setExpirationTime(`${expiresInSeconds}s`)
      .sign(this.key);
  }

  async verifyAccessToken(token: string) {
    const { payload, protectedHeader } = await jwtVerify(token, this.key, {
      algorithms: ['HS256'],
    });
    if (protectedHeader.typ !== 'JWT' || typeof payload.sub !== 'string' || typeof payload.sid !== 'string') {
      throw new Error('Invalid access token claims');
    }
    return payload as AccessTokenClaims;
  }

  createRefreshToken() {
    return `pl_rt_${randomBytes(32).toString('base64url')}`;
  }

  hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  createOtp() {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  hashOtp(challengeId: string, phone: string, code: string) {
    return createHmac('sha256', this.otpSecret)
      .update(`${challengeId}:${phone}:${code}`)
      .digest('hex');
  }
}
