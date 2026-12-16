import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import { AllowIncompleteOnboarding, CurrentUser } from '../../common/decorators/auth.decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AccessTokenClaims } from '../tokens/token.service.js';
import { PayoutAccountsService } from './payout-accounts.service.js';
import { resolveAccountSchema, saveAccountSchema } from './payout-accounts.schemas.js';

@Controller('v1/users/me/payout-account')
@AllowIncompleteOnboarding()
export class PayoutAccountsController {
  constructor(private readonly accounts: PayoutAccountsService) {}

  @Get('banks')
  banks() { return this.accounts.banks(); }

  @Post('resolve')
  resolve(@CurrentUser() user: AccessTokenClaims, @Body(new ZodValidationPipe(resolveAccountSchema)) body: z.infer<typeof resolveAccountSchema>) {
    return this.accounts.resolve(user.sub, body.bankCode, body.accountNumber);
  }

  @Get()
  get(@CurrentUser() user: AccessTokenClaims) { return this.accounts.get(user.sub); }

  @Post('request-otp')
  requestChangeOtp(@CurrentUser() user: AccessTokenClaims) { return this.accounts.requestChangeOtp(user.sub); }

  @Put()
  save(@CurrentUser() user: AccessTokenClaims, @Body(new ZodValidationPipe(saveAccountSchema)) body: z.infer<typeof saveAccountSchema>) {
    return this.accounts.save(user.sub, body.resolutionId, body.challengeId, body.code);
  }
}
