import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RedisClientType } from 'redis';
import {
  ALLOW_INCOMPLETE_ONBOARDING_KEY,
  IS_PUBLIC_KEY,
} from '../decorators/auth.decorators.js';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { REDIS_CLIENT } from '../../modules/redis/redis.constants.js';
import { TokenService } from '../../modules/tokens/token.service.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    @Inject(REDIS_CLIENT) private readonly redis: RedisClientType,
  ) {}

  async canActivate(context: ExecutionContext) {
    const handler = context.getHandler();
    const controller = context.getClass();
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
        handler,
        controller,
      ])
    ) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer '))
      throw new UnauthorizedException();

    try {
      const claims = await this.tokens.verifyAccessToken(
        authorization.slice(7),
      );
      if (typeof claims.iat !== 'number') throw new UnauthorizedException();

      const revokedBefore = await this.redis.get(
        `user_revoked_before:${claims.sub}`,
      );
      const sessionRevoked = await this.redis.get(
        `auth:session:revoked:${claims.sid}`,
      );
      if (
        (revokedBefore && claims.iat * 1000 <= Number(revokedBefore)) ||
        sessionRevoked
      ) {
        throw new UnauthorizedException();
      }

      const allowIncomplete = this.reflector.getAllAndOverride<boolean>(
        ALLOW_INCOMPLETE_ONBOARDING_KEY,
        [handler, controller],
      );
      if (!allowIncomplete && claims.onboarded !== true)
        throw new UnauthorizedException();

      request.authUser = claims;
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
