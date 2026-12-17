import { NotificationsModule } from '../notifications/notifications.module.js';
import { AccountDeletionService } from '../payout-accounts/account-deletion.service.js';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OtpModule } from '../otp/otp.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { PeopleModule } from '../people/people.module.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [
    AuthModule,
    OtpModule,
    PaymentsModule,
    PeopleModule,
    NotificationsModule,
  ],
  controllers: [UsersController],
  providers: [UsersService, AccountDeletionService],
})
export class UsersModule {}
