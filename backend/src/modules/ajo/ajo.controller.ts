import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators/auth.decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AccessTokenClaims } from '../tokens/token.service.js';
import { AjoService } from './ajo.service.js';
import { ajoCreateSchema, ajoEditSchema, ajoInviteSchema, ajoNumberSchema, ajoPaymentSchema, ajoPayoutSchema, ajoPayoutRejectSchema, ajoRejectSchema, ajoReportSchema, ajoTermsSchema } from './ajo.schemas.js';

@Controller('v1/ajo')
export class AjoController {
  constructor(private readonly ajo: AjoService) {}

  @Post('preview')
  preview(@Body(new ZodValidationPipe(ajoTermsSchema)) body: z.infer<typeof ajoTermsSchema>) {
    return this.ajo.preview(body);
  }

  @Post()
  create(@CurrentUser() user: AccessTokenClaims, @Body(new ZodValidationPipe(ajoCreateSchema)) body: z.infer<typeof ajoCreateSchema>, @Headers('idempotency-key') key?: string) {
    return this.ajo.create(user.sub, body, key);
  }

  @Get()
  list(@CurrentUser() user: AccessTokenClaims) {
    return this.ajo.list(user.sub);
  }

  @Get(':id')
  detail(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.detail(user.sub, id);
  }

  @Patch(':id')
  edit(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(ajoEditSchema)) body: z.infer<typeof ajoEditSchema>) {
    return this.ajo.edit(user.sub, id, body);
  }

  @Post(':id/members')
  invite(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(ajoInviteSchema)) body: z.infer<typeof ajoInviteSchema>) {
    return this.ajo.invite(user.sub, id, body);
  }

  @Post(':id/join')
  join(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.join(user.sub, id);
  }

  @Post(':id/decline')
  decline(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.decline(user.sub, id);
  }

  @Post(':id/leave')
  leave(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.leave(user.sub, id);
  }

  @Delete(':id/members/:memberId')
  remove(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Param('memberId', new ZodValidationPipe(z.uuid())) memberId: string) {
    return this.ajo.remove(user.sub, id, memberId);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.cancel(user.sub, id);
  }

  @Put(':id/members/:memberId/numbers')
  chooseNumbers(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Param('memberId', new ZodValidationPipe(z.uuid())) memberId: string, @Body(new ZodValidationPipe(ajoNumberSchema)) body: z.infer<typeof ajoNumberSchema>) {
    return this.ajo.chooseNumbers(user.sub, id, memberId, body.numbers);
  }

  @Get(':id/cycles')
  cycles(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.cycles(user.sub, id);
  }

  @Get(':id/cycles/:number')
  cycle(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Param('number', new ZodValidationPipe(z.coerce.number().int().positive())) number: number) {
    return this.ajo.cycle(user.sub, id, number);
  }

  @Get(':id/cycles/:number/pay-in')
  payInAccount(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Param('number', new ZodValidationPipe(z.coerce.number().int().positive())) number: number) {
    return this.ajo.payInAccount(user.sub, id, number);
  }

  @Get(':id/cycles/:number/payout-account')
  payoutAccount(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Param('number', new ZodValidationPipe(z.coerce.number().int().positive())) number: number) {
    return this.ajo.payoutAccount(user.sub, id, number);
  }

  @Post('contributions/:cid/payments')
  claimPayment(@CurrentUser() user: AccessTokenClaims, @Param('cid', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(ajoPaymentSchema)) body: z.infer<typeof ajoPaymentSchema>, @Headers('idempotency-key') key?: string) {
    return this.ajo.claimPayment(user.sub, id, body, key);
  }

  @Post('payments/:pid/confirm')
  confirmPayment(@CurrentUser() user: AccessTokenClaims, @Param('pid', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.decidePayment(user.sub, id, 'confirm');
  }

  @Post('payments/:pid/reject')
  rejectPayment(@CurrentUser() user: AccessTokenClaims, @Param('pid', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(ajoRejectSchema)) body: z.infer<typeof ajoRejectSchema>) {
    return this.ajo.decidePayment(user.sub, id, 'reject', body.reason);
  }

  @Post('payments/:pid/reverse')
  reversePayment(@CurrentUser() user: AccessTokenClaims, @Param('pid', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.decidePayment(user.sub, id, 'reverse');
  }

  @Post(':id/cycles/:number/payouts')
  payout(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Param('number', new ZodValidationPipe(z.coerce.number().int().positive())) number: number, @Body(new ZodValidationPipe(ajoPayoutSchema)) body: z.infer<typeof ajoPayoutSchema>, @Headers('idempotency-key') key?: string) {
    return this.ajo.recordPayout(user.sub, id, number, body, key);
  }

  @Post('payouts/:pid/confirm')
  confirmPayout(@CurrentUser() user: AccessTokenClaims, @Param('pid', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.decidePayout(user.sub, id, 'confirm');
  }

  @Post('payouts/:pid/reject')
  rejectPayout(@CurrentUser() user: AccessTokenClaims, @Param('pid', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(ajoPayoutRejectSchema)) body: z.infer<typeof ajoPayoutRejectSchema>) {
    return this.ajo.decidePayout(user.sub, id, 'reject', body.reason);
  }

  @Get(':id/activity')
  activity(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string) {
    return this.ajo.activity(user.sub, id);
  }

  @Post(':id/report')
  report(@CurrentUser() user: AccessTokenClaims, @Param('id', new ZodValidationPipe(z.uuid())) id: string, @Body(new ZodValidationPipe(ajoReportSchema)) body: z.infer<typeof ajoReportSchema>) {
    return this.ajo.report(user.sub, id, body.reason, body.details);
  }
}

@Controller('v1/home')
export class AjoHomeController {
  constructor(private readonly ajo: AjoService) {}

  @Get()
  home(@CurrentUser() user: AccessTokenClaims) {
    return this.ajo.home(user.sub);
  }
}
