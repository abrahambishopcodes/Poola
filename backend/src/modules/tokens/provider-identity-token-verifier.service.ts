import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from 'jose';
import type { RedisClientType } from 'redis';
import { createHash } from 'node:crypto';
import { REDIS_CLIENT } from '../redis/redis.constants.js';

export type OAuthProvider = 'GOOGLE' | 'APPLE';
export type OAuthClaims = {
  sub: string;
  email?: string;
  email_verified?: boolean | string;
  given_name?: string;
  family_name?: string;
  name?: string;
  nonce?: string;
};

const PROVIDERS = {
  GOOGLE: {
    jwksUrl: 'https://www.googleapis.com/oauth2/v3/certs',
    issuers: ['https://accounts.google.com', 'accounts.google.com'],
    audiencesKey: 'GOOGLE_OAUTH_CLIENT_IDS',
  },
  APPLE: {
    jwksUrl: 'https://appleid.apple.com/auth/keys',
    issuers: ['https://appleid.apple.com'],
    audiencesKey: 'APPLE_OAUTH_CLIENT_IDS',
  },
} as const;

@Injectable()
export class ProviderIdentityTokenVerifier {
  constructor(
    private readonly config: ConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
  ) {}

  async verify(
    provider: OAuthProvider,
    token: string,
    nonce?: string,
  ): Promise<OAuthClaims> {
    const settings = PROVIDERS[provider];
    const audiences = this.config.get<string[]>(settings.audiencesKey) ?? [];
    if (audiences.length === 0) {
      throw new ServiceUnavailableException({
        code: 'AUTH_OAUTH_NOT_CONFIGURED',
        message: `${provider} sign-in is not configured`,
      });
    }

    try {
      let keySet = await this.getKeySet(provider, settings.jwksUrl);
      let verified;
      try {
        verified = await jwtVerify(token, keySet, {
          algorithms: ['RS256'],
          issuer: [...settings.issuers],
          audience: audiences,
        });
      } catch (error) {
        if (
          !(error instanceof Error) ||
          !('code' in error) ||
          error.code !== 'ERR_JWKS_NO_MATCHING_KEY'
        ) {
          throw error;
        }
        keySet = await this.getKeySet(provider, settings.jwksUrl, true);
        verified = await jwtVerify(token, keySet, {
          algorithms: ['RS256'],
          issuer: [...settings.issuers],
          audience: audiences,
        });
      }

      const payload = verified.payload;
      if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
        throw new UnauthorizedException();
      }
      if (nonce) {
        const expectedNonce = createHash('sha256').update(nonce).digest('hex');
        if (payload.nonce !== expectedNonce) throw new UnauthorizedException();
      }
      return payload as OAuthClaims;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new UnauthorizedException({
        code: 'AUTH_OAUTH_TOKEN_INVALID',
        message: 'The identity token could not be verified',
      });
    }
  }

  private async getKeySet(
    provider: OAuthProvider,
    url: string,
    forceRefresh = false,
  ) {
    const cacheKey = `auth:oauth:jwks:${provider.toLowerCase()}`;
    if (!forceRefresh) {
      const cached = await this.redis.get(cacheKey);
      if (cached) return createLocalJWKSet(JSON.parse(cached) as JSONWebKeySet);
    }

    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    } catch {
      throw new ServiceUnavailableException({
        code: 'AUTH_OAUTH_PROVIDER_UNAVAILABLE',
        message: 'Identity provider verification is temporarily unavailable',
      });
    }
    if (!response.ok) {
      throw new ServiceUnavailableException({
        code: 'AUTH_OAUTH_PROVIDER_UNAVAILABLE',
        message: 'Identity provider verification is temporarily unavailable',
      });
    }
    const keySet = (await response.json()) as JSONWebKeySet;
    if (!Array.isArray(keySet.keys) || keySet.keys.length === 0) {
      throw new ServiceUnavailableException({
        code: 'AUTH_OAUTH_PROVIDER_UNAVAILABLE',
        message: 'Identity provider returned an invalid signing key set',
      });
    }
    await this.redis.set(cacheKey, JSON.stringify(keySet), { EX: 21_600 });
    return createLocalJWKSet(keySet);
  }
}
