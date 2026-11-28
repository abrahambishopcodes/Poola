import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import {
  AllowIncompleteOnboarding,
  CurrentUser,
  Public,
} from '../../common/decorators/auth.decorators.js';
import type { AccessTokenClaims } from '../tokens/token.service.js';
import { AuthService } from './auth.service.js';
import { OAuthSchema, RefreshSchema } from './auth.schemas.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { OtpRequestSchema, OtpVerifySchema } from '../otp/otp.schemas.js';

@Controller('v1/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  requestOtp(
    @Body(new ZodValidationPipe(OtpRequestSchema))
    body: z.infer<typeof OtpRequestSchema>,
    @Req() request: Request,
  ) {
    return this.auth.requestOtp(body, request);
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  verifyOtp(
    @Body(new ZodValidationPipe(OtpVerifySchema))
    body: z.infer<typeof OtpVerifySchema>,
    @Req() request: Request,
  ) {
    return this.auth.verifyOtp(body, request);
  }

  @Public()
  @Post('oauth/google')
  @HttpCode(HttpStatus.OK)
  google(
    @Body(new ZodValidationPipe(OAuthSchema)) body: z.infer<typeof OAuthSchema>,
    @Req() request: Request,
  ) {
    return this.auth.oauth('GOOGLE', body, request);
  }

  @Public()
  @Post('oauth/apple')
  @HttpCode(HttpStatus.OK)
  apple(
    @Body(new ZodValidationPipe(OAuthSchema)) body: z.infer<typeof OAuthSchema>,
    @Req() request: Request,
  ) {
    return this.auth.oauth('APPLE', body, request);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(
    @Body(new ZodValidationPipe(RefreshSchema))
    body: z.infer<typeof RefreshSchema>,
  ) {
    return this.auth.refresh(body);
  }

  @AllowIncompleteOnboarding()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@CurrentUser() user: AccessTokenClaims) {
    return this.auth.logout(user.sub, user.sid);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  logoutAll(@CurrentUser() user: AccessTokenClaims) {
    return this.auth.logoutAll(user.sub);
  }

  @Get('sessions')
  sessions(@CurrentUser() user: AccessTokenClaims) {
    return this.auth.listSessions(user.sub, user.sid);
  }

  @Delete('sessions/:id')
  revokeSession(
    @CurrentUser() user: AccessTokenClaims,
    @Param('id', new ZodValidationPipe(z.uuid())) sessionId: string,
  ) {
    return this.auth.revokeSession(user.sub, sessionId);
  }

  @Post('identities/google')
  @HttpCode(HttpStatus.OK)
  linkGoogle(
    @CurrentUser() user: AccessTokenClaims,
    @Body(new ZodValidationPipe(OAuthSchema)) body: z.infer<typeof OAuthSchema>,
  ) {
    return this.auth.linkIdentity(user.sub, 'GOOGLE', body);
  }

  @Post('identities/apple')
  @HttpCode(HttpStatus.OK)
  linkApple(
    @CurrentUser() user: AccessTokenClaims,
    @Body(new ZodValidationPipe(OAuthSchema)) body: z.infer<typeof OAuthSchema>,
  ) {
    return this.auth.linkIdentity(user.sub, 'APPLE', body);
  }

  @Delete('identities/:provider')
  unlinkIdentity(
    @CurrentUser() user: AccessTokenClaims,
    @Param('provider') provider: string,
  ) {
    return this.auth.unlinkIdentity(user.sub, provider);
  }
}
