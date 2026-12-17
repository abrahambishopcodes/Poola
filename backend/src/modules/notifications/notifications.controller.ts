import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/auth.decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AccessTokenClaims } from '../tokens/token.service.js';
import { NotificationsService } from './notifications.service.js';

const device = z.object({ token: z.string().min(10).max(256), platform: z.enum(['ANDROID', 'IOS']) });
const muted = z.object({ mutedTypes: z.array(z.enum(['AJO_INVITATION', 'AJO_NUMBER_NEEDED', 'AJO_NUMBER_GIVEN', 'AJO_CHANGED', 'AJO_CYCLE_OPEN', 'AJO_DUE_SOON', 'AJO_LATE', 'AJO_PAYMENT_CLAIMED', 'AJO_PAYMENT_DECIDED', 'AJO_PAYOUT_SENT', 'AJO_PAYOUT_DECIDED'])).max(11) });

@Controller('v1/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AccessTokenClaims) { return this.notifications.list(user.sub); }

  @Post(':id/read')
  read(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string) { return this.notifications.read(user.sub, id); }
}

@Controller('v1/users/me')
export class NotificationSettingsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Put('push-devices')
  register(@CurrentUser() user: AccessTokenClaims, @Body(new ZodValidationPipe(device)) body: z.infer<typeof device>) { return this.notifications.registerDevice(user.sub, user.sid, body.token, body.platform); }

  @Delete('push-devices')
  remove(@CurrentUser() user: AccessTokenClaims, @Body(new ZodValidationPipe(device.pick({ token: true }))) body: { token: string }) { return this.notifications.removeDevice(user.sub, user.sid, body.token); }

  @Get('notification-settings')
  settings(@CurrentUser() user: AccessTokenClaims) { return this.notifications.settings(user.sub); }

  @Patch('notification-settings')
  update(@CurrentUser() user: AccessTokenClaims, @Body(new ZodValidationPipe(muted)) body: z.infer<typeof muted>) { return this.notifications.updateSettings(user.sub, body.mutedTypes); }
}
