import { AjoRetentionService } from './ajo-retention.service.js';
import { Module } from '@nestjs/common';
import { AjoController, AjoHomeController } from './ajo.controller.js';
import { AjoService } from './ajo.service.js';
import { AjoSweeper } from './ajo-sweeper.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AjoStaffController } from './ajo-staff.controller.js';
import { AjoStaffService } from './ajo-staff.service.js';

@Module({ imports: [NotificationsModule], controllers: [AjoController, AjoHomeController, AjoStaffController], providers: [AjoRetentionService, AjoService, AjoSweeper, AjoStaffService], exports: [AjoService] })
export class AjoModule {}
