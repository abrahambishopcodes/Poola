import { Global, Module } from '@nestjs/common';
import { TokenService } from './token.service.js';
import { ProviderIdentityTokenVerifier } from './provider-identity-token-verifier.service.js';

@Global()
@Module({
  providers: [TokenService, ProviderIdentityTokenVerifier],
  exports: [TokenService, ProviderIdentityTokenVerifier],
})
export class TokenModule {}
