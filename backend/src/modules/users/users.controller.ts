import { z } from 'zod';
import { AccountDeletionService } from '../payout-accounts/account-deletion.service.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AllowIncompleteOnboarding,
  CurrentUser,
} from '../../common/decorators/auth.decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AccessTokenClaims } from '../tokens/token.service.js';
import { UsersService } from './users.service.js';
import {
  PhoneRequestSchema,
  PhoneVerifySchema,
  PayoutOtpSchema,
  ResolvePayoutSchema,
  SavePayoutSchema,
  UpdateProfileSchema,
} from './users.schemas.js';

@Controller('v1')
@ApiTags('Users')
@ApiBearerAuth('access-token')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly deletion: AccountDeletionService,
  ) {}

  @Get('users/me')
  @AllowIncompleteOnboarding()
  @ApiOperation({ summary: 'Get current user profile' })
  me(@CurrentUser() auth: AccessTokenClaims) {
    return this.users.getMe(auth.sub);
  }

  @Patch('users/me')
  @AllowIncompleteOnboarding()
  update(
    @CurrentUser() auth: AccessTokenClaims,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) body: unknown,
  ) {
    return this.users.updateProfile(auth.sub, body as never);
  }

  @Post('users/me/phone/request-otp')
  @AllowIncompleteOnboarding()
  @HttpCode(HttpStatus.OK)
  requestPhoneOtp(
    @CurrentUser() auth: AccessTokenClaims,
    @Body(new ZodValidationPipe(PhoneRequestSchema)) body: unknown,
    @Req() req: Request,
  ) {
    return this.users.requestPhoneOtp(auth.sub, body as never, req.ip);
  }

  @Post('users/me/phone/verify')
  @AllowIncompleteOnboarding()
  @HttpCode(HttpStatus.OK)
  verifyPhone(
    @CurrentUser() auth: AccessTokenClaims,
    @Body(new ZodValidationPipe(PhoneVerifySchema)) body: unknown,
    @Req() req: Request,
  ) {
    return this.users.verifyPhone(auth, body as never, req);
  }

  @Get('banks')
  @AllowIncompleteOnboarding()
  banks() {
    return this.users.listBanks();
  }

  @Post('users/me/payout-account/resolve')
  @AllowIncompleteOnboarding()
  @HttpCode(HttpStatus.OK)
  resolvePayout(
    @CurrentUser() auth: AccessTokenClaims,
    @Body(new ZodValidationPipe(ResolvePayoutSchema)) body: unknown,
    @Req() req: Request,
  ) {
    return this.users.resolvePayout(auth, body as never, req);
  }

  @Get('users/me/payout-account')
  @AllowIncompleteOnboarding()
  payout(@CurrentUser() auth: AccessTokenClaims) {
    return this.users.getPayout(auth.sub);
  }

  @Put('users/me/payout-account')
  @AllowIncompleteOnboarding()
  @HttpCode(HttpStatus.OK)
  savePayout(
    @CurrentUser() auth: AccessTokenClaims,
    @Body(new ZodValidationPipe(SavePayoutSchema)) body: unknown,
    @Req() req: Request,
  ) {
    return this.users.savePayout(auth, body as never, req);
  }

  @Post('users/me/payout-account/request-otp')
  @HttpCode(HttpStatus.OK)
  requestPayoutOtp(
    @CurrentUser() auth: AccessTokenClaims,
    @Body(new ZodValidationPipe(PayoutOtpSchema)) body: unknown,
    @Req() req: Request,
  ) {
    return this.users.requestPayoutOtp(auth.sub, body as never, req.ip);
  }

  @Get('users/me/deletion-preview')
  @AllowIncompleteOnboarding()
  preview(@CurrentUser() auth: AccessTokenClaims) {
    return this.deletion.preview(auth.sub);
  }

  @Delete('users/me')
  @AllowIncompleteOnboarding()
  deleteMe(
    @CurrentUser() auth: AccessTokenClaims,
    @Body(new ZodValidationPipe(z.object({ confirm: z.literal(true) })))
    _body: unknown,
  ) {
    return this.deletion.delete(auth.sub, auth.sid);
  }
}
