import { Module } from '@nestjs/common';
import { OtpModule } from '../otp/otp.module.js';
import { PayoutAccountsController } from './payout-accounts.controller.js';
import { PayoutAccountsService } from './payout-accounts.service.js';
import { UsersController } from './users.controller.js';
import { AccountDeletionService } from './account-deletion.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';

@Module({ imports: [OtpModule, NotificationsModule], controllers: [PayoutAccountsController, UsersController], providers: [PayoutAccountsService, AccountDeletionService], exports: [PayoutAccountsService] })
export class PayoutAccountsModule {}
