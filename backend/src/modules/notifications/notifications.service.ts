import { watDayAt } from '../ajo/ajo-schedule.js';
import { BadRequestException, Injectable, UnauthorizedException, NotFoundException } from '@nestjs/common';
import { Prisma, type Notification, type PushDevice, type NotificationType } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

type Tx = Prisma.TransactionClient;

const eventTypes: Record<string, NotificationType | undefined> = {
  AJO_NUMBER_NEEDED: 'AJO_NUMBER_NEEDED', AJO_INVITED: 'AJO_INVITATION', AJO_JOINED: 'AJO_NUMBER_NEEDED',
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
  AJO_NUMBER_NEEDED: { title: 'Number needed', body: 'Choose or assign a number before the timer ends.' },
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
    } else if (type === 'AJO_NUMBER_NEEDED') {
      const member = ajo.members.find(entry => entry.id === subject?.memberId);
      if (!member?.numberDeadline) return;
      const target = ajo.numberMethod === 'ORGANIZER_ASSIGNS' ? ajo.organizerId : member.person.userId;
      if (target) recipients = [target];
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
    const timer = type === 'AJO_NUMBER_NEEDED' ? {
      memberId: subject?.memberId,
      deadline: ajo.members.find(entry => entry.id === subject?.memberId)?.numberDeadline?.toISOString(),
    } : {};
    for (const userId of new Set(recipients)) {
      await tx.notification.create({ data: { userId, type, dedupeKey: eventId + ':' + userId, data: { ajoId, action, ...timer }, deliverAfter: this.deliveryTime(new Date(), type === 'AJO_NUMBER_NEEDED') } });
    }
  }

  async list(userId: string) {
    return this.db.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, type: true, data: true, createdAt: true, readAt: true } });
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

  async registerDevice(userId: string, sessionId: string, token: string, platform: 'ANDROID' | 'IOS') {
    return this.db.$transaction(async tx => {
      // A refresh or logout must wait for registration, or finish before this check.
      const valid = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Session"
        WHERE id = ${sessionId} AND "userId" = ${userId} AND "revokedAt" IS NULL
          AND "rotatedAt" IS NULL AND "expiresAt" > NOW() AND "absoluteExpiryAt" > NOW()
        FOR UPDATE`;
      if (!valid.length) throw new UnauthorizedException({ code: 'AUTH_SESSION_REVOKED' });
      await tx.pushDevice.updateMany({
        where: { sessionId, token: { not: token }, disabledAt: null },
        data: { disabledAt: new Date() },
      });
      return tx.pushDevice.upsert({
        where: { token }, create: { userId, sessionId, token, platform },
        update: { userId, sessionId, platform, disabledAt: null },
        select: { id: true, platform: true },
      });
    });
  }

  async removeDevice(userId: string, sessionId: string, token: string) {
    await this.db.pushDevice.deleteMany({ where: { userId, sessionId, token } });
    return { removed: true };
  }

  async scheduleAjoReminders(now = new Date()) {
    const local = new Date(now.getTime() + 3_600_000);
    const today = local.toISOString().slice(0, 10);
    const cycles = await this.db.ajoCycle.findMany({
      where: {
        openedAt: { not: null }, ajo: { status: 'ACTIVE' },
        dueOn: { lte: new Date(new Date(today).getTime() + 86_400_000) },
      },
      select: {
        id: true, ajoId: true, number: true, dueOn: true, ajo: { select: { frequency: true } },
        contributions: {
          where: { member: { status: 'JOINED' }, payments: { none: { state: { in: ['PENDING', 'CONFIRMED'] } } } },
          select: { member: { select: { person: { select: { userId: true } } } } },
        },
      },
    });
    for (const cycle of cycles) {
      if (!cycle.dueOn) continue;
      const due = cycle.dueOn.toISOString().slice(0, 10);
      const previous = new Date(cycle.dueOn.getTime() - 86_400_000).toISOString().slice(0, 10);
      const daily = cycle.ajo.frequency === 'DAILY';
      let type: NotificationType | null = null;
      if (today > due) type = 'AJO_LATE';
      else if (daily && today === due && local.getUTCHours() >= 16) type = 'AJO_DUE_SOON';
      else if (!daily && today === previous) type = 'AJO_DUE_SOON';
      if (!type) continue;
      for (const contribution of cycle.contributions) {
        const userId = contribution.member.person.userId;
        if (!userId) continue;
        await this.db.notification.createMany({ data: [{ userId, type, dedupeKey: 'ajo:reminder:' + cycle.id + ':' + type + ':' + userId, data: { ajoId: cycle.ajoId, cycleNumber: cycle.number }, deliverAfter: this.deliveryTime(now) }], skipDuplicates: true });
      }
    }
  }

  private async relevant(item: Pick<Notification, 'data' | 'userId' | 'type'>, now: Date) {
    const data = item.data as { ajoId?: string; memberId?: string; deadline?: string; cycleNumber?: number };
    if (item.type === 'AJO_NUMBER_NEEDED') {
      if (!data.memberId || !data.ajoId || !data.deadline) return false;
      return !!await this.db.ajoMember.findFirst({
        where: {
          id: data.memberId, ajoId: data.ajoId, status: 'JOINED', numberDeadline: { gt: now, equals: new Date(data.deadline) },
          ajo: { status: 'SETUP' },
          OR: [
            { ajo: { numberMethod: 'ORGANIZER_ASSIGNS', organizerId: item.userId } },
            { ajo: { numberMethod: 'MEMBERS_PICK' }, person: { userId: item.userId } },
          ],
        },
        select: { id: true },
      });
    }
    if (item.type !== 'AJO_DUE_SOON' && item.type !== 'AJO_LATE') return true;
    if (!data.ajoId || !data.cycleNumber) return false;
    const today = new Date(watDayAt(now));
    return !!await this.db.ajoContribution.findFirst({
      where: {
        cycle: {
          ajoId: data.ajoId, number: data.cycleNumber, ajo: { status: 'ACTIVE' },
          dueOn: item.type === 'AJO_LATE' ? { lt: today } : { gte: today },
        },
        member: { status: 'JOINED', person: { userId: item.userId } },
        payments: { none: { state: { in: ['PENDING', 'CONFIRMED'] } } },
      },
      select: { id: true },
    });
  }

  private async send(item: Notification, device: PushDevice, now: Date) {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: device.token, ...pushText[item.type], data: item.data,
        channelId: device.platform === 'ANDROID' ? 'ajo' : undefined,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return false;
    type Ticket = { id?: string; status?: string; details?: { error?: string } };
    const result = await response.json() as { data?: Ticket | Ticket[] };
    const ticket = Array.isArray(result.data) ? result.data[0] : result.data;
    if (ticket?.details?.error === 'DeviceNotRegistered') {
      await this.db.pushDevice.updateMany({
        where: { id: device.id, updatedAt: device.updatedAt }, data: { disabledAt: now },
      });
      return true;
    }
    if (ticket?.status !== 'ok' || !ticket.id) return false;
    await this.db.pushDelivery.create({
      data: {
        notificationId: item.id, deviceId: device.id, ticketId: ticket.id, acceptedAt: now,
        checkAfter: new Date(now.getTime() + 15 * 60_000),
      },
    });
    return true;
  }

  async checkReceipts(now = new Date()) {
    const tickets = await this.db.pushDelivery.findMany({
      where: { checkAfter: { lte: now } }, orderBy: { checkAfter: 'asc' }, take: 100,
    });
    if (!tickets.length) return;
    const response = await fetch('https://exp.host/--/api/v2/push/getReceipts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: tickets.map(t => t.ticketId) }), signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return;
    type Receipt = { status: 'ok' | 'error'; details?: { error?: string } };
    const { data } = await response.json() as { data?: Record<string, Receipt> };
    for (const ticket of tickets) {
      const receipt = data?.[ticket.ticketId];
      const expired = now.getTime() - ticket.acceptedAt.getTime() >= 86_400_000;
      const retry = !receipt && !expired;
      const error = receipt?.status === 'error' ? receipt.details?.error ?? 'Delivery failed'
        : !receipt && expired ? 'Receipt expired' : null;
      if (error === 'DeviceNotRegistered') {
        // An old receipt must not disable a token that has since changed hands.
        await this.db.pushDevice.updateMany({
          where: { id: ticket.deviceId, updatedAt: { lte: ticket.acceptedAt } }, data: { disabledAt: now },
        });
      }
      await this.db.pushDelivery.updateMany({
        where: { notificationId: ticket.notificationId, deviceId: ticket.deviceId, ticketId: ticket.ticketId },
        data: { error, checkAfter: retry ? new Date(now.getTime() + 15 * 60_000) : null },
      });
    }
  }

  async dispatch(clock?: Date) {
    const started = clock ?? new Date();
    const pending = await this.db.notification.findMany({
      where: { sentAt: null, deliverAfter: { lte: started }, attempts: { lt: 5 } },
      orderBy: { deliverAfter: 'asc' }, take: 100, include: { user: { select: { mutedTypes: true } } },
    });
    for (const item of pending) {
      const now = clock ?? new Date();
      // Claim before network I/O. A crashed worker leaves a recoverable lease.
      const lease = new Date(now.getTime() + 120_000);
      const claimed = await this.db.notification.updateMany({
        where: { id: item.id, sentAt: null, attempts: item.attempts, deliverAfter: item.deliverAfter },
        data: { deliverAfter: lease },
      });
      if (!claimed.count) continue;
      const where = { id: item.id, deliverAfter: lease, sentAt: null };
      const muted = item.type !== 'ACCOUNT_CHANGED' && item.user.mutedTypes.includes(item.type);
      if (muted || !await this.relevant(item, now)) {
        await this.db.notification.updateMany({ where, data: { sentAt: now, lastError: null } });
        continue;
      }
      const release = this.deliveryTime(now, item.type === 'AJO_NUMBER_NEEDED');
      if (release > now) {
        await this.db.notification.updateMany({ where, data: { deliverAfter: release } });
        continue;
      }
      const devices = await this.db.pushDevice.findMany({
        where: {
          userId: item.userId, disabledAt: null,
          session: { userId: item.userId, revokedAt: null, rotatedAt: null, expiresAt: { gt: now }, absoluteExpiryAt: { gt: now } },
          deliveries: { none: { notificationId: item.id } },
        },
      });
      const results = await Promise.allSettled(devices.map(device => this.send(item, device, now)));
      const failed = results.some(result => result.status === 'rejected' || !result.value);
      const retry = new Date(now.getTime() + 300_000);
      await this.db.notification.updateMany({
        where,
        data: failed ? {
          attempts: { increment: 1 }, lastError: 'Delivery failed',
          deliverAfter: this.deliveryTime(retry, item.type === 'AJO_NUMBER_NEEDED'),
        } : { sentAt: now, lastError: null },
      });
    }
  }
}
