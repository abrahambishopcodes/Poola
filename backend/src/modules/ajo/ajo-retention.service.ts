import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AjoRetentionService {
  private readonly logger = new Logger(AjoRetentionService.name);
  private nextRun = 0;

  constructor(private readonly db: PrismaService, private readonly config: ConfigService) {}

  async run(now = new Date()) {
    const days = this.config.get<number>('AJO_INVITE_RETENTION_DAYS');
    if (!days || !Number.isSafeInteger(days) || days < 1 || now.getTime() < this.nextRun) return 0;
    const cutoff = new Date(now.getTime() - days * 86_400_000);
    const removed = await this.db.$transaction(async tx => {
      // Only never-accepted invitations in closed groups without reports qualify.
      const expired: Prisma.AjoMemberWhereInput = {
        status: { in: ['INVITED', 'DECLINED', 'LEFT'] },
        joinedAt: null, termsAcceptedAt: null,
        cycles: { none: {} }, contributions: { none: {} },
        ajo: { status: { in: ['CANCELLED', 'COMPLETED'] }, endedAt: { lt: cutoff }, reports: { none: {} } },
      };
      const candidates = await tx.person.findMany({
        where: {
          userId: null, phoneE164: { not: null }, createdAt: { lt: cutoff },
          ajoMemberships: { some: expired, every: expired },
          contacts: { none: {} }, participants: { none: {} }, links: { none: {} },
          shares: { none: {} }, authoredExpenses: { none: {} }, paidExpenses: { none: {} },
          paymentsMade: { none: {} }, paymentsReceived: { none: {} }, paymentsRecorded: { none: {} },
          paymentsDecided: { none: {} }, settleUps: { none: {} }, ledgerLines: { none: {} },
          ledgerCounterLines: { none: {} }, transfersOwed: { none: {} }, transfersDue: { none: {} },
          activity: { none: {} }, ajoPaymentsRecorded: { none: {} },
        },
        select: { id: true }, orderBy: { createdAt: 'asc' }, take: 100,
      });
      if (!candidates.length) return 0;
      // These audit IDs do not have Prisma relations or foreign keys.
      const safe = await tx.$queryRaw<{ id: string }[]>`
        SELECT p.id FROM "Person" p
        WHERE p.id IN (${Prisma.join(candidates.map(row => row.id))}) AND p."userId" IS NULL
          AND NOT EXISTS (SELECT 1 FROM "AjoMember" WHERE "invitedById" = p.id)
          AND NOT EXISTS (SELECT 1 FROM "AjoCycle" WHERE "assignedById" = p.id)
          AND NOT EXISTS (SELECT 1 FROM "AjoPayment" WHERE "decidedById" = p.id)
          AND NOT EXISTS (SELECT 1 FROM "AjoPayout" WHERE "recordedById" = p.id OR "decidedById" = p.id)
        ORDER BY p.id FOR UPDATE SKIP LOCKED`;
      const ids = safe.map(row => row.id);
      await tx.ajoMember.deleteMany({ where: { ...expired, personId: { in: ids } } });
      return (await tx.person.deleteMany({ where: { id: { in: ids }, userId: null } })).count;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    this.nextRun = now.getTime() + 3_600_000;
    this.logger.log({ event: 'AJO_INVITE_RETENTION', removed });
    return removed;
  }
}
