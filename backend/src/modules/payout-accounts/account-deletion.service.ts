import { Inject, Injectable } from '@nestjs/common';
import type { RedisClientType } from 'redis';
import { PrismaService } from '../prisma/prisma.service.js';
import { REDIS_CLIENT } from '../redis/redis.constants.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class AccountDeletionService {
  constructor(private readonly db: PrismaService, private readonly notifications: NotificationsService, @Inject(REDIS_CLIENT) private readonly redis: RedisClientType) {}

  async preview(userId: string) {
    const person = await this.db.person.findUnique({ where: { userId } });
    if (!person) return { ajos: [] };
    const memberships = await this.db.ajoMember.findMany({
      where: { personId: person.id, status: 'JOINED', ajo: { status: { in: ['SETUP', 'ACTIVE', 'COMPLETED'] } } },
      orderBy: { ajoId: 'asc' },
      select: {
        hands: true,
        ajo: { select: { id: true, name: true, status: true, organizerId: true } },
        cycles: { select: { number: true }, orderBy: { number: 'asc' } },
        contributions: { select: { amountKobo: true, payments: { select: { state: true } } } },
      },
    });
    return { ajos: memberships.map(({ ajo, hands, cycles, contributions }) => {
      let unpaidKobo = 0;
      let pendingKobo = 0;
      for (const entry of contributions) {
        if (entry.payments.some(p => p.state === 'CONFIRMED')) continue;
        if (entry.payments.some(p => p.state === 'PENDING')) pendingKobo += Number(entry.amountKobo);
        else unpaidKobo += Number(entry.amountKobo);
      }
      return {
        id: ajo.id, name: ajo.name, status: ajo.status, organizer: ajo.organizerId === userId,
        hands, numbers: cycles.map(c => c.number), unpaidKobo, pendingKobo,
      };
    }).filter(ajo => ajo.status !== 'COMPLETED' || ajo.unpaidKobo || ajo.pendingKobo) };
  }

  async delete(userId: string, sessionId: string) {
    const now = new Date();
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const person = await tx.person.findUnique({ where: { userId } });
      // Serialize with starts, number changes and staff closure in a consistent order.
      await tx.$queryRaw`SELECT a.id FROM "Ajo" a WHERE a."organizerId" = ${userId}
        OR EXISTS (SELECT 1 FROM "AjoMember" m WHERE m."ajoId" = a.id AND m."personId" = ${person?.id ?? ''})
        ORDER BY a.id FOR UPDATE`;
      const organized = await tx.ajo.findMany({ where: { organizerId: userId, status: { in: ['SETUP', 'ACTIVE'] } }, select: { id: true } });
      for (const ajo of organized) {
        await tx.ajo.update({ where: { id: ajo.id }, data: { status: 'CANCELLED', endedAt: now } });
        await tx.ajoMember.updateMany({ where: { ajoId: ajo.id }, data: { numberDeadline: null } });
        const event = await tx.activityEvent.create({ data: { ajoId: ajo.id, actorId: person?.id ?? null, action: 'AJO_ORGANIZER_DELETED' } });
        await this.notifications.enqueueAjoEvent(tx, event.id, ajo.id, 'AJO_CANCELLED');
      }
      if (person) {
        const memberships = await tx.ajoMember.findMany({ where: { personId: person.id, status: 'JOINED', ajo: { status: 'SETUP' } } });
        for (const member of memberships) {
          await tx.ajoCycle.updateMany({ where: { ajoId: member.ajoId, recipientId: member.id }, data: { recipientId: null, assignedVia: null, assignedAt: null, assignedById: null } });
          await tx.ajoMember.update({ where: { id: member.id }, data: { status: 'LEFT', displayName: 'Deleted user', leftAt: now, numberDeadline: null } });
          const event = await tx.activityEvent.create({ data: { ajoId: member.ajoId, action: 'AJO_LEFT' } });
          await this.notifications.enqueueAjoEvent(tx, event.id, member.ajoId, 'AJO_CHANGED');
        }
        await tx.ajoMember.updateMany({ where: { personId: person.id, status: 'INVITED' }, data: { status: 'LEFT', leftAt: now } });
        await tx.ajoMember.updateMany({ where: { personId: person.id }, data: { displayName: 'Deleted user', numberDeadline: null } });
      }
      await tx.payoutAccount.deleteMany({ where: { userId } });
      await tx.contact.updateMany({ where: { person: { userId } }, data: { displayName: 'Deleted user', phoneE164: null, sharesBank: false } });
      await tx.person.updateMany({ where: { userId }, data: { phoneE164: null, userId: null } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.pushDevice.deleteMany({ where: { userId } });
      await tx.authIdentity.deleteMany({ where: { userId } });
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now, revokedReason: 'ACCOUNT_DELETED' } });
      await tx.user.update({ where: { id: userId }, data: { status: 'DELETED', isStaff: false, deletedAt: now, phoneE164: null, phoneVerifiedAt: null, emailVerifiedAt: null, email: null, firstName: null, lastName: null } });
      await tx.authAuditLog.create({ data: { userId, event: 'ACCOUNT_DELETED' } });
    });
    await this.redis.set('auth:session:revoked:' + sessionId, '1', { EX: 900 });
    await this.redis.set('user_revoked_before:' + userId, String(now.getTime()), { EX: 90 * 86_400 });
    return { deleted: true, success: true };
  }
}
