import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from '../../../src/common/guards/jwt-auth.guard.js';
import type { TokenService } from '../../../src/modules/tokens/token.service.js';
import type { RedisClientType } from 'redis';

describe('JwtAuthGuard', () => {
  it('allows routes marked public without reading a bearer token', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(true),
    } as unknown as Reflector;
    const verifyAccessToken = vi.fn();
    const tokens = { verifyAccessToken } as unknown as TokenService;
    const redis = { get: vi.fn() } as unknown as RedisClientType;
    const guard = new JwtAuthGuard(reflector, tokens, redis);
    const context = {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: vi.fn(),
    };
    const canActivate = guard.canActivate.bind(guard);

    await expect(canActivate(context as never)).resolves.toBe(true);
    expect(verifyAccessToken).not.toHaveBeenCalled();
  });
});
