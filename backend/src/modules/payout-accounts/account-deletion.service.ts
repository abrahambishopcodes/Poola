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
    const memberships = await this.db.ajoMember.findMany({ where: { personId: person.id, status: 'JOINED' }, include: { ajo: true, contributions: { include: { payments: true } } } });
    return { ajos: memberships.map((member) => ({
      id: member.ajoId, name: member.ajo.name, status: member.ajo.status,
      hands: member.hands, numbers: member.ajo.status === 'SETUP' ? [] : undefined,
      unpaidKobo: member.contributions.filter((item) => !item.payments.some((payment) => payment.state === 'CONFIRMED')).reduce((sum, item) => sum + Number(item.amountKobo), 0),
      organizer: member.ajo.organizerId === userId,
    })) };
  }

  async delete(userId: string, sessionId: string) {
    const now = new Date();
    await this.db.$transaction(async (tx) => {
      const person = await tx.person.findUnique({ where: { userId } });
      const organized = await tx.ajo.findMany({ where: { organizerId: userId, status: { in: ['SETUP', 'ACTIVE'] } }, select: { id: true } });
      for (const ajo of organized) {
        await tx.ajo.update({ where: { id: ajo.id }, data: { status: 'CANCELLED', endedAt: now } });
        const event = await tx.activityEvent.create({ data: { ajoId: ajo.id, actorId: person?.id ?? null, action: 'AJO_ORGANIZER_DELETED' } });
        await this.notifications.enqueueAjoEvent(tx, event.id, ajo.id, 'AJO_CANCELLED');
      }
      if (person) {
        const memberships = await tx.ajoMember.findMany({ where: { personId: person.id, status: 'JOINED', ajo: { status: 'SETUP' } } });
        for (const member of memberships) {
          await tx.ajoCycle.updateMany({ where: { ajoId: member.ajoId, recipientId: member.id }, data: { recipientId: null, assignedVia: null, assignedAt: null, assignedById: null } });
          await tx.ajoMember.update({ where: { id: member.id }, data: { status: 'LEFT', displayName: 'Deleted user', leftAt: now, numberDeadline: null } });
        }
        await tx.ajoMember.updateMany({ where: { personId: person.id, status: 'JOINED' }, data: { displayName: 'Deleted user' } });
      }
      await tx.payoutAccount.deleteMany({ where: { userId } });
      await tx.contact.updateMany({ where: { person: { userId } }, data: { displayName: 'Deleted user', phoneE164: null, sharesBank: false } });
      await tx.person.updateMany({ where: { userId }, data: { phoneE164: null, userId: null } });
      await tx.pushDevice.deleteMany({ where: { userId } });
      await tx.authIdentity.deleteMany({ where: { userId } });
      await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now, revokedReason: 'ACCOUNT_DELETED' } });
      await tx.user.update({ where: { id: userId }, data: { status: 'DELETED', deletedAt: now, phoneE164: null, phoneVerifiedAt: null, emailVerifiedAt: null, email: null, firstName: null, lastName: null } });
      await tx.authAuditLog.create({ data: { userId, event: 'ACCOUNT_DELETED' } });
    });
    await this.redis.set('auth:session:revoked:' + sessionId, '1', { EX: 900 });
    await this.redis.set('user_revoked_before:' + userId, String(now.getTime()), { EX: 90 * 86_400 });
    return { deleted: true, success: true };
  }
}
