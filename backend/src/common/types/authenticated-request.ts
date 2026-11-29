import type { Request } from 'express';
import type { AccessTokenClaims } from '../../modules/tokens/token.service.js';

export type AuthenticatedRequest = Request & {
  authUser: AccessTokenClaims;
};
