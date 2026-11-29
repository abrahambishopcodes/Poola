import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';

export const IS_PUBLIC_KEY = 'auth:isPublic';
export const ALLOW_INCOMPLETE_ONBOARDING_KEY = 'auth:allowIncompleteOnboarding';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const AllowIncompleteOnboarding = () =>
  SetMetadata(ALLOW_INCOMPLETE_ONBOARDING_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().authUser,
);
