import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { OAuthTokenVerifier } from './oauth-token-verifier.service.js';
import { OtpDeliveryService } from './otp-delivery.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    OAuthTokenVerifier,
    OtpDeliveryService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
