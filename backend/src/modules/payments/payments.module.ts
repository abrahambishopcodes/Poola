import { Module } from '@nestjs/common';
import { PaystackService } from './paystack.service.js';
import { RedisModule } from '../redis/redis.module.js';

@Module({
  imports: [RedisModule],
  providers: [PaystackService],
  exports: [PaystackService],
})
export class PaymentsModule {}
