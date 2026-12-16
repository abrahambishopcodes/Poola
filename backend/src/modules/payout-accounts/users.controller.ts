import { Body, Controller, Delete, Get, Patch } from '@nestjs/common';
import { z } from 'zod';
import { AllowIncompleteOnboarding, CurrentUser } from '../../common/decorators/auth.decorators.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AccessTokenClaims } from '../tokens/token.service.js';
import { PayoutAccountsService } from './payout-accounts.service.js';
import { AccountDeletionService } from './account-deletion.service.js';

const nameSchema = z.object({ firstName: z.string().trim().min(1).max(100), lastName: z.string().trim().min(1).max(100) });

@Controller('v1/users/me')
@AllowIncompleteOnboarding()
export class UsersController {
  constructor(private readonly db: PrismaService, private readonly accounts: PayoutAccountsService, private readonly deletion: AccountDeletionService) {}

  @Get()
  async me(@CurrentUser() user: AccessTokenClaims) {
    const found = await this.db.user.findUniqueOrThrow({ where: { id: user.sub }, select: { id: true, firstName: true, lastName: true, phoneE164: true, phoneVerifiedAt: true, status: true } });
    const person = await this.db.person.findUnique({ where: { userId: user.sub }, select: { id: true } });
    return { ...found, personId: person?.id ?? null, payoutAccount: await this.accounts.get(user.sub) };
  }

  @Patch()
  async name(@CurrentUser() user: AccessTokenClaims, @Body(new ZodValidationPipe(nameSchema)) body: z.infer<typeof nameSchema>) {
    const account = await this.accounts.get(user.sub);
    const found = await this.db.user.update({ where: { id: user.sub }, data: { ...body, status: account ? 'ACTIVE' : 'ONBOARDING' }, select: { id: true, firstName: true, lastName: true, phoneE164: true, status: true } });
    return found;
  }

  @Get('deletion-preview')
  deletionPreview(@CurrentUser() user: AccessTokenClaims) { return this.deletion.preview(user.sub); }

  @Delete()
  delete(@CurrentUser() user: AccessTokenClaims, @Body(new ZodValidationPipe(z.object({ confirm: z.literal(true) }))) _body: { confirm: true }) { return this.deletion.delete(user.sub); }
}
