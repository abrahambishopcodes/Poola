import { Module } from '@nestjs/common';
import { OtpDeliveryService } from './otp-delivery.service.js';
import { OtpService } from './otp.service.js';

@Module({
  providers: [OtpDeliveryService, OtpService],
  exports: [OtpService],
})
export class OtpModule {}
