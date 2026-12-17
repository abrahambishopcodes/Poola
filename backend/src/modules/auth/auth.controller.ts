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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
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
import {
  ApiErrorResponse,
  ApiSuccessResponse,
  ApiZodBody,
} from '../../common/openapi/api-docs.js';

@Controller('v1/auth')
@ApiTags('Auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a phone verification code' })
  @ApiZodBody(OtpRequestSchema)
  @ApiSuccessResponse('OTP challenge details.')
  @ApiErrorResponse(400, 'The phone number or channel is invalid.')
  @ApiErrorResponse(429, 'OTP request rate limit exceeded.')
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
  @ApiOperation({ summary: 'Verify a phone code and sign in' })
  @ApiZodBody(OtpVerifySchema)
  @ApiSuccessResponse('Session tokens, user and onboarding state.')
  @ApiErrorResponse(400, 'The request body is invalid.')
  @ApiErrorResponse(
    401,
    'The code is invalid, expired, or the account is unavailable.',
  )
  @ApiErrorResponse(409, 'The phone identity or person record conflicts.')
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
  @ApiOperation({ summary: 'Sign in with a Google identity token' })
  @ApiZodBody(OAuthSchema)
  @ApiSuccessResponse('Session tokens, user and onboarding state.')
  @ApiErrorResponse(401, 'The identity token is invalid.')
  @ApiErrorResponse(429, 'OAuth request rate limit exceeded.')
  @ApiErrorResponse(503, 'Google token verification is unavailable.')
  google(
    @Body(new ZodValidationPipe(OAuthSchema)) body: z.infer<typeof OAuthSchema>,
    @Req() request: Request,
  ) {
    return this.auth.oauth('GOOGLE', body, request);
  }

  @Public()
  @Post('oauth/apple')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with an Apple identity token' })
  @ApiZodBody(OAuthSchema)
  @ApiSuccessResponse('Session tokens, user and onboarding state.')
  @ApiErrorResponse(401, 'The identity token is invalid.')
  @ApiErrorResponse(429, 'OAuth request rate limit exceeded.')
  @ApiErrorResponse(503, 'Apple token verification is unavailable.')
  apple(
    @Body(new ZodValidationPipe(OAuthSchema)) body: z.infer<typeof OAuthSchema>,
    @Req() request: Request,
  ) {
    return this.auth.oauth('APPLE', body, request);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate a refresh token' })
  @ApiZodBody(RefreshSchema)
  @ApiSuccessResponse('A rotated access and refresh token pair.')
  @ApiErrorResponse(401, 'The refresh session is invalid or revoked.')
  refresh(
    @Body(new ZodValidationPipe(RefreshSchema))
    body: z.infer<typeof RefreshSchema>,
  ) {
    return this.auth.refresh(body);
  }

  @AllowIncompleteOnboarding()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Revoke the current session' })
  @ApiSuccessResponse('The current session was revoked.')
  @ApiErrorResponse(401, 'The access token is invalid.')
  logout(@CurrentUser() user: AccessTokenClaims) {
    return this.auth.logout(user.sub, user.sid);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Revoke all sessions for the current user' })
  @ApiSuccessResponse('All sessions were revoked.')
  @ApiErrorResponse(401, 'The access token is invalid.')
  logoutAll(@CurrentUser() user: AccessTokenClaims) {
    return this.auth.logoutAll(user.sub);
  }

  @Get('sessions')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List active sessions' })
  @ApiSuccessResponse('Active sessions and device details.')
  @ApiErrorResponse(401, 'The access token is invalid.')
  sessions(@CurrentUser() user: AccessTokenClaims) {
    return this.auth.listSessions(user.sub, user.sid);
  }

  @Delete('sessions/:id')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Revoke one session' })
  @ApiSuccessResponse('The session was revoked.')
  @ApiErrorResponse(401, 'The access token is invalid.')
  @ApiErrorResponse(404, 'The session does not exist or is already revoked.')
  revokeSession(
    @CurrentUser() user: AccessTokenClaims,
    @Param('id', new ZodValidationPipe(z.uuid())) sessionId: string,
  ) {
    return this.auth.revokeSession(user.sub, sessionId);
  }

  @Post('identities/google')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Link a Google identity to the current user' })
  @ApiZodBody(OAuthSchema)
  @ApiSuccessResponse('Google identity linked.')
  @ApiErrorResponse(401, 'The access or provider identity token is invalid.')
  @ApiErrorResponse(409, 'The Google identity belongs to another user.')
  linkGoogle(
    @CurrentUser() user: AccessTokenClaims,
    @Body(new ZodValidationPipe(OAuthSchema)) body: z.infer<typeof OAuthSchema>,
  ) {
    return this.auth.linkIdentity(user.sub, 'GOOGLE', body);
  }

  @Post('identities/apple')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Link an Apple identity to the current user' })
  @ApiZodBody(OAuthSchema)
  @ApiSuccessResponse('Apple identity linked.')
  @ApiErrorResponse(401, 'The access or provider identity token is invalid.')
  @ApiErrorResponse(409, 'The Apple identity belongs to another user.')
  linkApple(
    @CurrentUser() user: AccessTokenClaims,
    @Body(new ZodValidationPipe(OAuthSchema)) body: z.infer<typeof OAuthSchema>,
  ) {
    return this.auth.linkIdentity(user.sub, 'APPLE', body);
  }

  @Delete('identities/:provider')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Unlink a provider identity' })
  @ApiSuccessResponse('The provider identity was unlinked.')
  @ApiErrorResponse(401, 'The access token is invalid.')
  @ApiErrorResponse(404, 'The provider or identity does not exist.')
  @ApiErrorResponse(409, 'The last sign-in method cannot be unlinked.')
  unlinkIdentity(
    @CurrentUser() user: AccessTokenClaims,
    @Param('provider') provider: string,
  ) {
    return this.auth.unlinkIdentity(user.sub, provider);
  }
}
