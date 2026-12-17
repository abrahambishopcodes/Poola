import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './modules/prisma/prisma.module.js';
import { validateEnvironment } from './config/env.schema.js';
import { MailModule } from './modules/mail/mail.module.js';
import { RedisModule } from './modules/redis/redis.module.js';
import { TokenModule } from './modules/tokens/token.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { AjoModule } from './modules/ajo/ajo.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { ExpensesModule } from './modules/expenses/expenses.module.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { ApiResponseInterceptor } from './common/interceptors/api-response.interceptor.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { UsersModule } from './modules/users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    PrismaModule,
    RedisModule,
    TokenModule,
    MailModule,
    AuthModule,
    AjoModule,
    NotificationsModule,
    PaymentsModule,
    UsersModule,
    ExpensesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ApiResponseInterceptor },
  ],
})
export class AppModule {}
