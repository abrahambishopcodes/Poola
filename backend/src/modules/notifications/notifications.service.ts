import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type NotificationType } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Tx = Prisma.TransactionClient;

const eventTypes: Record<string, NotificationType | undefined> = {
  AJO_INVITED: 'AJO_INVITATION', AJO_JOINED: 'AJO_NUMBER_NEEDED',
  AJO_NUMBER_GIVEN: 'AJO_NUMBER_GIVEN', AJO_NUMBER_TIMEOUT: 'AJO_NUMBER_GIVEN',
  AJO_CREATED: undefined, AJO_STARTED: 'AJO_CHANGED', AJO_CHANGED: 'AJO_CHANGED',
  AJO_CANCELLED: 'AJO_CHANGED', AJO_CANCELLED_EXPIRED: 'AJO_CHANGED',
  AJO_CYCLE_OPEN: 'AJO_CYCLE_OPEN', AJO_PAYMENT_CLAIMED: 'AJO_PAYMENT_CLAIMED',
  AJO_PAYMENT_RECORDED: 'AJO_PAYMENT_DECIDED', AJO_PAYMENT_CONFIRM: 'AJO_PAYMENT_DECIDED',
  AJO_PAYMENT_REJECT: 'AJO_PAYMENT_DECIDED', AJO_PAYMENT_REVERSE: 'AJO_PAYMENT_DECIDED',
  AJO_PAYOUT_RECORDED: 'AJO_PAYOUT_SENT', AJO_PAYOUT_CONFIRM: 'AJO_PAYOUT_DECIDED',
  AJO_PAYOUT_REJECT: 'AJO_PAYOUT_DECIDED', AJO_COMPLETED: 'AJO_CHANGED',
};

const pushText: Record<NotificationType, { title: string; body: string }> = {
  AJO_INVITATION: { title: 'Ajo invitation', body: 'You have an Ajo invitation to review.' },
  AJO_NUMBER_NEEDED: { title: 'Number needed', body: 'A member needs an Ajo number.' },
  AJO_NUMBER_GIVEN: { title: 'Ajo number', body: 'Your Ajo number is ready.' },
  AJO_CHANGED: { title: 'Ajo update', body: 'An Ajo you joined has changed.' },
  AJO_CYCLE_OPEN: { title: 'New Ajo cycle', body: 'A new cycle is open. Check your next action.' },
  AJO_DUE_SOON: { title: 'Ajo due soon', body: 'Check your contribution deadline.' },
  AJO_LATE: { title: 'Ajo contribution', body: 'Your contribution is late. Open Ajo for details.' },
  AJO_PAYMENT_CLAIMED: { title: 'Payment to confirm', body: 'A member says they paid. Please review.' },
  AJO_PAYMENT_DECIDED: { title: 'Payment update', body: 'Your Ajo payment status has changed.' },
  AJO_PAYOUT_SENT: { title: 'Payout to confirm', body: 'The organizer says your payout was sent.' },
  AJO_PAYOUT_DECIDED: { title: 'Payout update', body: 'The recipient responded to your payout.' },
  ACCOUNT_CHANGED: { title: 'Bank account updated', body: 'A verified bank account used by your Ajo has changed.' },
};

@Injectable()
export class NotificationsService {
  constructor(private readonly db: PrismaService) {}

  async enqueueAccountChanged(tx: Tx, eventId: string, ajoId: string) {
    const ajo = await tx.ajo.findUnique({ where: { id: ajoId }, include: { members: { where: { status: 'JOINED' }, include: { person: true } } } });
    if (!ajo) return;
    for (const userId of new Set([ajo.organizerId, ...ajo.members.map((member) => member.person.userId).filter((id): id is string => Boolean(id))])) {
      await tx.notification.create({ data: { userId, type: 'ACCOUNT_CHANGED', dedupeKey: eventId + ':' + userId, data: { ajoId, action: 'AJO_BANK_ACCOUNT_CHANGED' }, deliverAfter: this.deliveryTime(new Date()) } });
    }
  }

  private deliveryTime(now: Date, timerMessage = false) {
    if (timerMessage) return now;
    const local = new Date(now.getTime() + 3_600_000);
    const hour = local.getUTCHours();
    if (hour >= 8 && hour < 21) return now;
    const next = new Date(local);
    next.setUTCHours(8, 0, 0, 0);
    if (hour >= 21) next.setUTCDate(next.getUTCDate() + 1);
    return new Date(next.getTime() - 3_600_000);
  }

  async enqueueAjoEvent(tx: Tx, eventId: string, ajoId: string, action: string, subject?: { memberId?: string; paymentId?: string; payoutId?: string }) {
    const type = eventTypes[action];
    if (!type) return;
    const ajo = await tx.ajo.findUnique({ where: { id: ajoId }, include: { members: { include: { person: true } } } });
    if (!ajo) return;
    let recipients: string[] = [];
    if (action === 'AJO_INVITED' || action === 'AJO_NUMBER_GIVEN' || action === 'AJO_NUMBER_TIMEOUT') {
      const member = ajo.members.find((entry) => entry.id === subject?.memberId);
      if (member?.person.userId) recipients = [member.person.userId];
    } else if (action === 'AJO_JOINED' && ajo.numberMethod === 'ORGANIZER_ASSIGNS') {
      recipients = [ajo.organizerId];
    } else if (action.startsWith('AJO_PAYMENT_')) {
      if (action === 'AJO_PAYMENT_CLAIMED') recipients = [ajo.organizerId];
      else if (subject?.paymentId) {
        const payment = await tx.ajoPayment.findUnique({ where: { id: subject.paymentId }, include: { contribution: { include: { member: { include: { person: true } } } } } });
        if (payment?.contribution.member.person.userId) recipients = [payment.contribution.member.person.userId];
      }
    } else if (action.startsWith('AJO_PAYOUT_')) {
      if (action === 'AJO_PAYOUT_RECORDED' && subject?.payoutId) {
        const payout = await tx.ajoPayout.findUnique({ where: { id: subject.payoutId }, include: { cycle: { include: { recipient: { include: { person: true } } } } } });
        if (payout?.cycle.recipient?.person.userId) recipients = [payout.cycle.recipient.person.userId];
      } else recipients = [ajo.organizerId];
    } else {
      recipients = ajo.members.filter((entry) => entry.status === 'JOINED' && entry.person.userId).map((entry) => entry.person.userId!);
    }
    for (const userId of new Set(recipients)) {
      await tx.notification.create({ data: { userId, type, dedupeKey: eventId + ':' + userId, data: { ajoId, action }, deliverAfter: this.deliveryTime(new Date(), type === 'AJO_NUMBER_NEEDED') } });
    }
  }

  async list(userId: string) {
    return this.db.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  async read(userId: string, id: string) {
    const result = await this.db.notification.updateMany({ where: { id, userId }, data: { readAt: new Date() } });
    if (!result.count) throw new NotFoundException();
    return { read: true };
  }

  async settings(userId: string) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { mutedTypes: true } });
    return user;
  }

  async updateSettings(userId: string, mutedTypes: NotificationType[]) {
    if (mutedTypes.includes('ACCOUNT_CHANGED')) throw new BadRequestException({ code: 'ACCOUNT_NOTICES_REQUIRED' });
    return this.db.user.update({ where: { id: userId }, data: { mutedTypes }, select: { mutedTypes: true } });
  }

  async registerDevice(userId: string, token: string, platform: 'ANDROID' | 'IOS') {
    return this.db.pushDevice.upsert({ where: { token }, create: { userId, token, platform }, update: { userId, platform, disabledAt: null } });
  }

  async removeDevice(userId: string, token: string) {
    await this.db.pushDevice.deleteMany({ where: { userId, token } });
    return { removed: true };
  }

  async scheduleAjoReminders(now = new Date()) {
    const local = new Date(now.getTime() + 3_600_000);
    const today = local.toISOString().slice(0, 10);
    const cycles = await this.db.ajoCycle.findMany({ where: { openedAt: { not: null }, ajo: { status: 'ACTIVE' } }, include: { contributions: { include: { member: { include: { person: true } }, payments: true } } }, take: 1000 });
    for (const cycle of cycles) {
      if (!cycle.dueOn) continue;
      const due = cycle.dueOn.toISOString().slice(0, 10);
      const previous = new Date(cycle.dueOn.getTime() - 86_400_000).toISOString().slice(0, 10);
      const daily = cycle.opensOn?.toISOString().slice(0, 10) === due;
      let type: NotificationType | null = null;
      if (today > due) type = 'AJO_LATE';
      else if (daily && today === due && local.getUTCHours() >= 16) type = 'AJO_DUE_SOON';
      else if (!daily && today === previous) type = 'AJO_DUE_SOON';
      if (!type) continue;
      for (const contribution of cycle.contributions) {
        const userId = contribution.member.person.userId;
        if (!userId || contribution.payments.some((payment) => payment.state === 'PENDING' || payment.state === 'CONFIRMED')) continue;
        await this.db.notification.createMany({ data: [{ userId, type, dedupeKey: 'ajo:reminder:' + cycle.id + ':' + type + ':' + userId, data: { ajoId: cycle.ajoId, cycleNumber: cycle.number }, deliverAfter: this.deliveryTime(now) }], skipDuplicates: true });
      }
    }
  }

  async dispatch(now = new Date()) {
    const pending = await this.db.notification.findMany({ where: { sentAt: null, deliverAfter: { lte: now }, attempts: { lt: 5 } }, orderBy: { createdAt: 'asc' }, take: 100, include: { user: { select: { mutedTypes: true } } } });
    for (const item of pending) {
      if (item.user.mutedTypes.includes(item.type)) { await this.db.notification.update({ where: { id: item.id }, data: { sentAt: now } }); continue; }
      const devices = await this.db.pushDevice.findMany({ where: { userId: item.userId, disabledAt: null } });
      let failed = false;
      for (const device of devices) {
        try {
          const response = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: device.token, ...pushText[item.type], data: item.data }), signal: AbortSignal.timeout(8_000) });
          if (!response.ok) throw new Error('Push service unavailable');
          const result = await response.json() as { data?: { status?: string; details?: { error?: string } } };
          if (result.data?.details?.error === 'DeviceNotRegistered') await this.db.pushDevice.update({ where: { id: device.id }, data: { disabledAt: now } });
          else if (result.data?.status === 'error') throw new Error('Push service rejected message');
        } catch { failed = true; }
      }
      await this.db.notification.update({ where: { id: item.id }, data: failed ? { attempts: { increment: 1 }, lastError: 'Delivery failed', deliverAfter: new Date(now.getTime() + 300_000) } : { sentAt: now, lastError: null } });
    }
  }
}
