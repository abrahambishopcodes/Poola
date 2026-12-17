import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomInt } from 'node:crypto';
import { Prisma, type Ajo, type AjoMember } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { normalizeNigerianPhone } from '../otp/phone.util.js';
import { scheduleAjo, watDayAt, watStartOfDay } from './ajo-schedule.js';
import { ajoTermsSchema, type AjoCreateInput, type AjoTermsInput } from './ajo.schemas.js';
import { revealAccountNumber } from './bank-account-number.js';
import { NotificationsService } from '../notifications/notifications.service.js';

type Tx = Prisma.TransactionClient;
type MemberInput = { name: string; phone: string; hands: number };

const cycleFields = {
  id: true, number: true, recipientId: true, assignedVia: true,
  assignedAt: true, opensOn: true, dueOn: true, openedAt: true,
} as const;
const participant = { select: { id: true, displayName: true } } as const;
const transferFields = {
  id: true, state: true, amountKobo: true, createdAt: true, decidedAt: true,
  method: true, reference: true, rejectReason: true,
} as const;

function visibleTransfer(transfer: Prisma.AjoPaymentGetPayload<{ select: typeof transferFields }>, involved: boolean) {
  const { id, state, amountKobo, createdAt, decidedAt } = transfer;
  return involved ? transfer : { id, state, amountKobo, createdAt, decidedAt };
}

@Injectable()
export class AjoService {
  constructor(private readonly db: PrismaService, private readonly notifications: NotificationsService) {}

  preview(input: AjoTermsInput) {
    const cycles = scheduleAjo(input);
    return { potKobo: input.amountKobo * input.slots, totalPerHandKobo: input.amountKobo * input.slots, cycles };
  }

  private async person(userId: string, tx: Tx = this.db) {
    const person = await tx.person.findUnique({ where: { userId } });
    if (!person) throw new ForbiddenException({ code: 'AJO_PERSON_REQUIRED' });
    return person;
  }

  private async verifiedAccount(userId: string, tx: Tx = this.db) {
    const account = await tx.payoutAccount.findFirst({ where: { userId, replacedAt: null }, orderBy: { createdAt: 'desc' } });
    if (!account) throw new ForbiddenException({ code: 'AJO_VERIFIED_ACCOUNT_REQUIRED' });
    return account;
  }

  private async lock(tx: Tx, ajoId: string) {
    await tx.$queryRaw`SELECT "id" FROM "Ajo" WHERE "id" = ${ajoId} FOR UPDATE`;
  }

  private async event(tx: Tx, ajoId: string, actorId: string | null, action: string, after?: Prisma.InputJsonValue) {
    const event = await tx.activityEvent.create({ data: { ajoId, actorId, action, ...(after === undefined ? {} : { after }) } });
    await this.notifications.enqueueAjoEvent(tx, event.id, ajoId, action, after as { memberId?: string; paymentId?: string; payoutId?: string } | undefined);
    return event;
  }

  private async performOnce<T extends { id: string }>(userId: string, key: string | undefined, route: string, payload: object, write: (tx: Tx) => Promise<T>, read: (id: string) => Promise<T | null>): Promise<T> {
    if (!key || key.length > 160) throw new BadRequestException({ code: 'IDEMPOTENCY_KEY_REQUIRED' });
    const requestHash = createHash('sha256').update(JSON.stringify({ route, payload })).digest('hex');
    const replay = async () => {
      const prior = await this.db.idempotencyKey.findUnique({ where: { principal_key: { principal: userId, key } } });
      if (!prior) return null;
      if (prior.requestHash !== requestHash) throw new ConflictException({ code: 'IDEMPOTENCY_BODY_MISMATCH' });
      const id = (prior.response as { id?: string } | null)?.id;
      if (!id) throw new ConflictException({ code: 'IDEMPOTENCY_IN_PROGRESS' });
      const result = await read(id);
      if (!result) throw new ConflictException({ code: 'IDEMPOTENCY_RESULT_MISSING' });
      return result;
    };
    const previous = await replay();
    if (previous) return previous;
    try {
      return await this.db.$transaction(async (tx) => {
        await tx.idempotencyKey.create({ data: { principal: userId, key, route, requestHash, expiresAt: new Date(Date.now() + 86_400_000) } });
        const result = await write(tx);
        await tx.idempotencyKey.update({ where: { principal_key: { principal: userId, key } }, data: { statusCode: 201, response: { id: result.id } } });
        return result;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const result = await replay();
        if (result) return result;
      }
      throw error;
    }
  }

  private async inviteInTx(tx: Tx, ajo: Ajo, actorId: string, input: MemberInput) {
    const phoneE164 = normalizeNigerianPhone(input.phone);
    const user = await tx.user.findUnique({ where: { phoneE164 }, select: { id: true } });
    const person = user
      ? await tx.person.findUnique({ where: { userId: user.id } })
      : await tx.person.findUnique({ where: { phoneE164 } });
    const target = person ?? await tx.person.create({ data: { phoneE164, createdById: ajo.organizerId } });
    const existing = await tx.ajoMember.findUnique({ where: { ajoId_personId: { ajoId: ajo.id, personId: target.id } } });
    if (existing && existing.status !== 'DECLINED' && existing.status !== 'LEFT') throw new ConflictException({ code: 'AJO_ALREADY_INVITED' });
    const pending = await tx.ajoMember.count({ where: { ajoId: ajo.id, status: 'INVITED' } });
    if (pending >= ajo.slots + 5) throw new ConflictException({ code: 'AJO_INVITATION_LIMIT' });
    const member = existing
      ? await tx.ajoMember.update({ where: { id: existing.id }, data: { status: 'INVITED', hands: input.hands, displayName: input.name, invitedById: actorId, leftAt: null } })
      : await tx.ajoMember.create({ data: { ajoId: ajo.id, personId: target.id, displayName: input.name, invitedById: actorId, hands: input.hands } });
    await this.event(tx, ajo.id, actorId, 'AJO_INVITED', { memberId: member.id });
    return { id: member.id, displayName: member.displayName, hands: member.hands, status: member.status };
  }

  async create(userId: string, input: AjoCreateInput, key?: string) {
    if (!key || key.length > 160) throw new BadRequestException({ code: 'IDEMPOTENCY_KEY_REQUIRED' });
    await this.verifiedAccount(userId);
    const organizerUser = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { ajoRestrictedAt: true } });
    if (organizerUser.ajoRestrictedAt) throw new ForbiddenException({ code: 'AJO_ORGANIZER_RESTRICTED' });
    const self = await this.person(userId);
    if (input.organizerHands > input.slots - 2) throw new BadRequestException({ code: 'AJO_THREE_MEMBERS_REQUIRED' });
    if (input.startsOn < watDayAt(new Date())) throw new BadRequestException({ code: 'AJO_START_DATE_PAST' });
    const schedule = scheduleAjo(input);
    const uniquePhones = new Set(input.members.map((member) => normalizeNigerianPhone(member.phone)));
    if (uniquePhones.size !== input.members.length) throw new BadRequestException({ code: 'AJO_DUPLICATE_INVITEE' });
    const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const existing = await this.db.idempotencyKey.findUnique({ where: { principal_key: { principal: userId, key } } });
    if (existing) {
      if (existing.requestHash !== requestHash) throw new ConflictException({ code: 'IDEMPOTENCY_BODY_MISMATCH' });
      const priorAjoId = (existing.response as { ajoId?: string } | null)?.ajoId;
      if (priorAjoId) return this.detail(userId, priorAjoId);
      throw new ConflictException({ code: 'IDEMPOTENCY_IN_PROGRESS' });
    }
    try {
    return await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const owner = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { ajoRestrictedAt: true, deletedAt: true } });
      if (owner.ajoRestrictedAt || owner.deletedAt) throw new ForbiddenException({ code: 'AJO_ORGANIZER_RESTRICTED' });
      await tx.idempotencyKey.create({ data: { principal: userId, key, route: 'POST /v1/ajo', requestHash, expiresAt: new Date(Date.now() + 86_400_000) } });
      const ajo = await tx.ajo.create({ data: {
        name: input.name, organizerId: userId, amountKobo: BigInt(input.amountKobo), slots: input.slots,
        frequency: input.frequency, startsOn: this.dbDay(input.startsOn),
        weekdays: input.weekdays, daysToPay: input.frequency === 'DAILY' ? null : input.daysToPay ?? 3,
        numberMethod: input.numberMethod, cancelAfter: watStartOfDay(this.plusDays(input.startsOn, 14)),
        cycles: { create: schedule.map((cycle) => ({ number: cycle.number, opensOn: this.dbDay(cycle.opensOn), dueOn: this.dbDay(cycle.dueOn) })) },
      } });
      const organizer = await tx.ajoMember.create({ data: { ajoId: ajo.id, personId: self.id, displayName: input.name, invitedById: self.id, hands: input.organizerHands, joinPosition: 1, status: 'JOINED', joinedAt: new Date(), termsAcceptedAt: new Date(), termsSnapshot: this.terms(ajo) } });
      if (ajo.numberMethod === 'JOIN_ORDER') await this.assignNumbers(tx, ajo, organizer, Array.from({ length: input.organizerHands }, (_, index) => index + 1), 'JOIN_ORDER', self.id);
      else if (ajo.numberMethod === 'ORGANIZER_ASSIGNS' || ajo.numberMethod === 'MEMBERS_PICK') await tx.ajoMember.update({ where: { id: organizer.id }, data: { numberDeadline: new Date(Date.now() + 3_600_000) } });
      if (ajo.numberMethod === 'ORGANIZER_ASSIGNS' || ajo.numberMethod === 'MEMBERS_PICK') {
        await this.event(tx, ajo.id, self.id, 'AJO_NUMBER_NEEDED', { memberId: organizer.id });
      }
      for (const member of input.members) await this.inviteInTx(tx, ajo, self.id, member);
      await this.event(tx, ajo.id, self.id, 'AJO_CREATED', { slots: ajo.slots, amountKobo: input.amountKobo });
      await tx.idempotencyKey.update({ where: { principal_key: { principal: userId, key } }, data: { statusCode: 201, response: { ajoId: ajo.id } } });
      return this.detail(userId, ajo.id, tx);
    });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const prior = await this.db.idempotencyKey.findUnique({ where: { principal_key: { principal: userId, key } } });
        if (prior?.requestHash !== requestHash) throw new ConflictException({ code: 'IDEMPOTENCY_BODY_MISMATCH' });
        const priorAjoId = (prior?.response as { ajoId?: string } | null)?.ajoId;
        if (priorAjoId) return this.detail(userId, priorAjoId);
      }
      throw error;
    }
  }

  private terms(ajo: Ajo): Prisma.InputJsonValue {
    return { version: 1, amountKobo: Number(ajo.amountKobo), slots: ajo.slots, frequency: ajo.frequency, weekdays: ajo.weekdays, daysToPay: ajo.daysToPay, numberMethod: ajo.numberMethod, startsOn: watDayAt(ajo.startsOn) };
  }

  private plusDays(day: string, count: number) {
    return new Date(this.dbDay(day).getTime() + count * 86_400_000).toISOString().slice(0, 10);
  }

  private dbDay(day: string) {
    return new Date(day + 'T00:00:00.000Z');
  }

  async home(userId: string) {
    const groups = await this.db.ajo.findMany({
      where: { status: 'ACTIVE', members: { some: { status: 'JOINED', person: { userId } } } },
      select: {
        id: true, name: true, organizerId: true,
        members: { where: { person: { userId } }, select: { id: true } },
        cycles: {
          orderBy: { number: 'asc' },
          select: {
            number: true, recipientId: true, openedAt: true, opensOn: true, dueOn: true,
            contributions: { select: {
              memberId: true, amountKobo: true,
              payments: { where: { state: { in: ['PENDING', 'CONFIRMED'] } }, select: { state: true } },
            } },
            payouts: { where: { state: { in: ['PENDING', 'CONFIRMED'] } }, select: { state: true, amountKobo: true } },
          },
        },
      },
    });
    const today = watDayAt(new Date());
    const ajo = groups.map(group => {
      const mine = group.members[0].id;
      const organizer = group.organizerId === userId;
      const base = { id: group.id, name: group.name };
      const open = group.cycles.filter(c => c.openedAt);
      // Prioritize decisions, then outstanding transfers, oldest cycle first.
      for (const c of open) {
        if (c.recipientId === mine && c.payouts.some(p => p.state === 'PENDING')) {
          return { ...base, action: 'REVIEW_PAYOUT', number: c.number };
        }
        const count = c.contributions.filter(item => item.payments.some(p => p.state === 'PENDING')).length;
        if (organizer && count) return { ...base, action: 'REVIEW_PAYMENTS', count, number: c.number };
      }
      for (const c of open) {
        const own = c.contributions.find(item => item.memberId === mine);
        if (own && !own.payments.length && !organizer) {
          const date = c.dueOn && watDayAt(c.dueOn);
          return { ...base, action: 'PAY', number: c.number, amountKobo: own.amountKobo, date, late: !!date && date < today };
        }
        if (organizer) {
          const received = c.contributions.reduce((sum, item) =>
            item.payments.some(p => p.state === 'CONFIRMED') ? sum + item.amountKobo : sum, 0n);
          const sent = c.payouts.reduce((sum, p) => sum + p.amountKobo, 0n);
          if (received > sent) return { ...base, action: 'PAYOUT', number: c.number, amountKobo: received - sent };
        }
      }
      const next = group.cycles.find(c => !c.openedAt && c.recipientId === mine);
      if (next?.opensOn) return { ...base, action: 'COLLECT', number: next.number, date: watDayAt(next.opensOn) };
      return { ...base, action: 'VIEW', number: open.at(-1)?.number };
    });
    return { ajo };
  }

  async list(userId: string) {
    const self = await this.person(userId);
    return this.db.ajo.findMany({ where: { OR: [{ organizerId: userId }, { members: { some: { personId: self.id, status: { in: ['INVITED', 'JOINED'] } } } }] }, orderBy: { createdAt: 'desc' }, select: { id: true, name: true, status: true, startsOn: true, slots: true, amountKobo: true, frequency: true, numberMethod: true } });
  }

  async detail(userId: string, ajoId: string, tx: Tx = this.db) {
    const self = await this.person(userId, tx);
    const ajo = await tx.ajo.findUnique({ where: { id: ajoId }, include: { members: { select: { id: true, personId: true, displayName: true, hands: true, status: true, numberDeadline: true, joinedAt: true } }, cycles: { orderBy: { number: 'asc' }, select: { id: true, number: true, recipientId: true, assignedVia: true, assignedAt: true, opensOn: true, dueOn: true, openedAt: true } } } });
    const viewer = ajo?.members.find(member => member.personId === self.id);
    if (!ajo || !viewer || !['JOINED', 'INVITED'].includes(viewer.status)) throw new NotFoundException();
    if (viewer.status === 'INVITED') {
      return { id: ajo.id, name: ajo.name, terms: this.terms(ajo), status: ajo.status, invited: true, invitedHands: viewer.hands, slots: ajo.slots, amountKobo: ajo.amountKobo, frequency: ajo.frequency, numberMethod: ajo.numberMethod, startsOn: ajo.startsOn };
    }
    const organizer = ajo.organizerId === userId;
    const members = ajo.members
      .filter(member => member.status === 'JOINED' || (organizer && member.status === 'INVITED'))
      .map(({ personId, ...member }) => personId === self.id ? { ...member, personId } : member);
    return { ...ajo, members };
  }

  async invite(userId: string, ajoId: string, input: MemberInput) {
    const self = await this.person(userId);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      if (!ajo || ajo.organizerId !== userId) throw new NotFoundException();
      if (ajo.status !== 'SETUP') throw new ConflictException({ code: 'AJO_ALREADY_STARTED' });
      return this.inviteInTx(tx, ajo, self.id, input);
    });
  }

  async edit(userId: string, ajoId: string, input: Partial<AjoTermsInput>) {
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      if (!ajo || ajo.organizerId !== userId) throw new NotFoundException();
      if (ajo.status === 'CANCELLED') throw new ConflictException({ code: 'AJO_ALREADY_CLOSED' });
      if (ajo.status !== 'SETUP' && Object.keys(input).some((key) => key !== 'name')) throw new ConflictException({ code: 'AJO_ALREADY_STARTED' });
      if (input.startsOn && input.startsOn < watDayAt(new Date())) throw new BadRequestException({ code: 'AJO_START_DATE_PAST' });
      const changesTerms = Object.keys(input).some((key) => !['name', 'startsOn'].includes(key));
      if (changesTerms && ajo.termsLockedAt) throw new ConflictException({ code: 'AJO_TERMS_LOCKED' });
      const merged = {
        name: input.name ?? ajo.name, amountKobo: input.amountKobo ?? Number(ajo.amountKobo), slots: input.slots ?? ajo.slots,
        frequency: input.frequency ?? ajo.frequency, startsOn: input.startsOn ?? ajo.startsOn.toISOString().slice(0, 10),
        weekdays: input.weekdays ?? ajo.weekdays, daysToPay: input.daysToPay === undefined ? ajo.daysToPay : input.daysToPay,
        numberMethod: input.numberMethod ?? ajo.numberMethod,
      };
      const validated = input.name && !changesTerms && !input.startsOn ? merged : ajoTermsSchema.parse(merged);
      const schedule = ajo.status === 'SETUP' && (input.startsOn || changesTerms) ? scheduleAjo(validated) : null;
      if (input.slots && input.slots !== ajo.slots) {
        const owner = await tx.ajoMember.findFirstOrThrow({ where: { ajoId, person: { userId } } });
        if (owner.hands > input.slots - 2) throw new BadRequestException({ code: 'AJO_THREE_MEMBERS_REQUIRED' });
        const occupied = await tx.ajoMember.aggregate({ where: { ajoId, status: 'JOINED' }, _sum: { hands: true } });
        if ((occupied._sum.hands ?? 0) > input.slots) throw new ConflictException({ code: 'AJO_SLOTS_OCCUPIED' });
        if (input.slots > ajo.slots) {
          for (let number = ajo.slots + 1; number <= input.slots; number++) await tx.ajoCycle.create({ data: { ajoId, number } });
        } else {
          const removable = await tx.ajoCycle.findMany({ where: { ajoId, number: { gt: input.slots } } });
          if ((!input.numberMethod || input.numberMethod === ajo.numberMethod) && removable.some((cycle) => cycle.recipientId)) throw new ConflictException({ code: 'AJO_NUMBERS_OCCUPIED' });
          await tx.ajoCycle.deleteMany({ where: { ajoId, number: { gt: input.slots } } });
        }
      }
      await tx.ajo.update({ where: { id: ajoId }, data: { name: validated.name, amountKobo: BigInt(validated.amountKobo), slots: validated.slots, frequency: validated.frequency, weekdays: validated.weekdays, daysToPay: validated.frequency === 'DAILY' ? null : validated.daysToPay ?? 3, numberMethod: validated.numberMethod, startsOn: this.dbDay(validated.startsOn), cancelAfter: input.startsOn ? watStartOfDay(this.plusDays(validated.startsOn, 14)) : undefined } });
      if (input.numberMethod && input.numberMethod !== ajo.numberMethod) {
        await tx.ajoCycle.updateMany({ where: { ajoId }, data: { recipientId: null, assignedVia: null, assignedAt: null, assignedById: null } });
        const organizer = await tx.ajoMember.findUniqueOrThrow({ where: { ajoId_personId: { ajoId, personId: (await this.person(userId, tx)).id } } });
        if (input.numberMethod === 'JOIN_ORDER') await this.assignNumbers(tx, { ...ajo, numberMethod: input.numberMethod }, organizer, Array.from({ length: organizer.hands }, (_, index) => index + 1), 'JOIN_ORDER', organizer.personId);
        else {
          const timed = input.numberMethod === 'ORGANIZER_ASSIGNS' || input.numberMethod === 'MEMBERS_PICK';
          await tx.ajoMember.update({ where: { id: organizer.id }, data: { numberDeadline: timed ? new Date(Date.now() + 3_600_000) : null } });
          if (timed) await this.event(tx, ajoId, organizer.personId, 'AJO_NUMBER_NEEDED', { memberId: organizer.id });
        }
      }
      if (schedule) {
        for (const cycle of schedule) await tx.ajoCycle.update({ where: { ajoId_number: { ajoId, number: cycle.number } }, data: { opensOn: this.dbDay(cycle.opensOn), dueOn: this.dbDay(cycle.dueOn) } });
      }
      await this.event(tx, ajoId, (await this.person(userId, tx)).id, 'AJO_CHANGED', { name: input.name ?? ajo.name, startsOn: input.startsOn ?? watDayAt(ajo.startsOn) });
      if (input.startsOn) await this.maybeStart(tx, ajoId);
      return this.detail(userId, ajoId, tx);
    });
  }

  async join(userId: string, ajoId: string) {
    await this.verifiedAccount(userId);
    const self = await this.person(userId);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId }, include: { members: true, cycles: true } });
      const member = ajo?.members.find((entry) => entry.personId === self.id);
      if (!ajo || !member) throw new NotFoundException();
      if (ajo.status !== 'SETUP' || member.status !== 'INVITED') throw new ConflictException({ code: 'AJO_CANNOT_JOIN' });
      const joined = ajo.members.filter((entry) => entry.status === 'JOINED');
      const occupied = joined.reduce((count, entry) => count + entry.hands, 0);
      if (joined.length < 2 && occupied + member.hands === ajo.slots) throw new ConflictException({ code: 'AJO_NEEDS_THIRD_MEMBER' });
      if (occupied + member.hands > ajo.slots) throw new ConflictException({ code: 'AJO_SLOTS_FULL' });
      const now = new Date();
      const updated = await tx.ajoMember.update({ where: { id: member.id }, data: { status: 'JOINED', joinedAt: now, termsAcceptedAt: now, termsSnapshot: this.terms(ajo), joinPosition: occupied + 1, numberDeadline: ['ORGANIZER_ASSIGNS', 'MEMBERS_PICK'].includes(ajo.numberMethod) ? new Date(now.getTime() + 3_600_000) : null } });
      if (!ajo.termsLockedAt) await tx.ajo.update({ where: { id: ajoId }, data: { termsLockedAt: now } });
      if (ajo.numberMethod === 'JOIN_ORDER') {
        const free = ajo.cycles.filter((cycle) => !cycle.recipientId).map((cycle) => cycle.number).sort((a, b) => a - b);
        await this.assignNumbers(tx, ajo, updated, free.slice(0, member.hands), 'JOIN_ORDER', self.id);
      }
      await this.event(tx, ajoId, self.id, 'AJO_JOINED', { memberId: member.id, hands: member.hands });
      if (occupied + member.hands === ajo.slots && ajo.numberMethod === 'RANDOM') await this.draw(tx, ajoId);
      await this.maybeStart(tx, ajoId);
      return this.detail(userId, ajoId, tx);
    });
  }

  private async assignNumbers(tx: Tx, ajo: Ajo, member: AjoMember, numbers: number[], source: 'JOIN_ORDER' | 'ASSIGNED' | 'PICKED' | 'TIMEOUT' | 'DRAW', actorId: string | null) {
    const held = await tx.ajoCycle.count({ where: { ajoId: ajo.id, recipientId: member.id } });
    if (!numbers.length || held + numbers.length > member.hands || new Set(numbers).size !== numbers.length) throw new BadRequestException({ code: 'AJO_HAND_COUNT_MISMATCH' });
    for (const number of numbers) {
      const cycle = await tx.ajoCycle.findUnique({ where: { ajoId_number: { ajoId: ajo.id, number } } });
      if (!cycle || cycle.recipientId) throw new ConflictException({ code: 'AJO_NUMBER_UNAVAILABLE' });
      await tx.ajoCycle.update({ where: { id: cycle.id }, data: { recipientId: member.id, assignedVia: source, assignedAt: new Date(), assignedById: actorId } });
    }
    if (held + numbers.length === member.hands) await tx.ajoMember.update({ where: { id: member.id }, data: { numberDeadline: null } });
    await this.event(tx, ajo.id, actorId, 'AJO_NUMBER_GIVEN', { memberId: member.id, numbers, source });
  }

  private async draw(tx: Tx, ajoId: string) {
    const ajo = await tx.ajo.findUnique({ where: { id: ajoId }, include: { members: true, cycles: true } });
    if (!ajo) return;
    const members = ajo.members.filter((member) => member.status === 'JOINED');
    if (members.reduce((count, member) => count + member.hands, 0) !== ajo.slots) return;
    // A pre-start departure releases only that member's numbers. Preserve the original draw.
    const available = ajo.cycles.filter(cycle => !cycle.recipientId).map(cycle => cycle.number);
    for (const member of members) {
      const chosen: number[] = [];
      const held = ajo.cycles.filter(cycle => cycle.recipientId === member.id).length;
      if (held === member.hands) continue;
      for (let hand = held; hand < member.hands; hand++) chosen.push(available.splice(randomInt(available.length), 1)[0]);
      await this.assignNumbers(tx, ajo, member, chosen, 'DRAW', null);
    }
    if (!ajo.drawnAt) await tx.ajo.update({ where: { id: ajoId }, data: { drawnAt: new Date() } });
  }

  async chooseNumbers(userId: string, ajoId: string, memberId: string, numbers: number[]) {
    const self = await this.person(userId);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      const member = await tx.ajoMember.findUnique({ where: { id: memberId } });
      if (!ajo || !member || member.ajoId !== ajoId) throw new NotFoundException();
      const organizerAssigns = ajo.numberMethod === 'ORGANIZER_ASSIGNS' && ajo.organizerId === userId;
      const memberPicks = ajo.numberMethod === 'MEMBERS_PICK' && member.personId === self.id;
      if (!organizerAssigns && !memberPicks) throw new NotFoundException();
      if (ajo.status !== 'SETUP' || member.status !== 'JOINED') throw new ConflictException({ code: 'AJO_NUMBER_CLOSED' });
      if (member.numberDeadline && member.numberDeadline <= new Date()) {
        throw new ConflictException({ code: 'AJO_NUMBER_CLOSED' });
      }
      await this.assignNumbers(tx, ajo, member, numbers, organizerAssigns ? 'ASSIGNED' : 'PICKED', self.id);
      await this.maybeStart(tx, ajoId);
      return this.detail(userId, ajoId, tx);
    });
  }

  async decline(userId: string, ajoId: string) {
    const self = await this.person(userId);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const member = await tx.ajoMember.findUnique({ where: { ajoId_personId: { ajoId, personId: self.id } } });
      if (!member || member.status !== 'INVITED' || !await tx.ajo.findFirst({ where: { id: ajoId, status: 'SETUP' } })) throw new NotFoundException();
      await tx.ajoMember.update({ where: { id: member.id }, data: { status: 'DECLINED' } });
      await this.event(tx, ajoId, self.id, 'AJO_DECLINED');
      return { declined: true };
    });
  }

  async leave(userId: string, ajoId: string) {
    const self = await this.person(userId);
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      const member = await tx.ajoMember.findUnique({ where: { ajoId_personId: { ajoId, personId: self.id } } });
      if (!ajo || !member || member.status !== 'JOINED' || ajo.organizerId === userId) throw new NotFoundException();
      if (ajo.status !== 'SETUP') throw new ConflictException({ code: 'AJO_ALREADY_STARTED' });
      await tx.ajoCycle.updateMany({ where: { ajoId, recipientId: member.id }, data: { recipientId: null, assignedVia: null, assignedAt: null, assignedById: null } });
      await tx.ajoMember.update({ where: { id: member.id }, data: { status: 'LEFT', leftAt: new Date(), numberDeadline: null } });
      await this.event(tx, ajoId, self.id, 'AJO_LEFT');
      return { left: true };
    });
  }

  async remove(userId: string, ajoId: string, memberId: string) {
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      const member = await tx.ajoMember.findUnique({ where: { id: memberId } });
      if (!ajo || ajo.organizerId !== userId || !member || member.ajoId !== ajoId) throw new NotFoundException();
      if (ajo.status !== 'SETUP' || member.personId === (await this.person(userId, tx)).id) throw new ConflictException({ code: 'AJO_CANNOT_REMOVE' });
      await tx.ajoCycle.updateMany({ where: { ajoId, recipientId: member.id }, data: { recipientId: null, assignedVia: null, assignedAt: null, assignedById: null } });
      await tx.ajoMember.update({ where: { id: memberId }, data: { status: 'LEFT', leftAt: new Date(), numberDeadline: null } });
      await this.event(tx, ajoId, (await this.person(userId, tx)).id, 'AJO_MEMBER_REMOVED', { memberId });
      return { removed: true };
    });
  }

  async cancel(userId: string, ajoId: string) {
    return this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      if (!ajo || ajo.organizerId !== userId) throw new NotFoundException();
      if (ajo.status !== 'SETUP') throw new ConflictException({ code: 'AJO_ALREADY_STARTED' });
      await tx.ajo.update({ where: { id: ajoId }, data: { status: 'CANCELLED', endedAt: new Date() } });
      await this.event(tx, ajoId, (await this.person(userId, tx)).id, 'AJO_CANCELLED');
      return { cancelled: true };
    });
  }

  private async maybeStart(tx: Tx, ajoId: string, now = new Date()) {
    const ajo = await tx.ajo.findUnique({ where: { id: ajoId }, include: { members: true, cycles: true } });
    if (!ajo || ajo.status !== 'SETUP') return;
    const joined = ajo.members.filter((member) => member.status === 'JOINED');
    if (joined.length < 3 || joined.reduce((count, member) => count + member.hands, 0) !== ajo.slots || ajo.cycles.some((cycle) => !cycle.recipientId)) return;
    const startDay = watDayAt(ajo.startsOn);
    if (now < watStartOfDay(startDay)) return;
    // A delayed worker can catch up, but late setup requires a new start date.
    if (ajo.cycles.some(cycle => !cycle.assignedAt || watDayAt(cycle.assignedAt) > startDay)) return;
    await tx.ajo.update({ where: { id: ajoId }, data: { status: 'ACTIVE', startedAt: now } });
    await tx.ajoMember.updateMany({ where: { ajoId }, data: { numberDeadline: null } });
    await this.event(tx, ajoId, null, 'AJO_STARTED');
  }

  private async joinedMember(userId: string, ajoId: string) {
    const member = await this.db.ajoMember.findFirst({
      where: { ajoId, status: 'JOINED', person: { userId } },
      select: { id: true, ajo: { select: { organizerId: true } } },
    });
    if (!member) throw new NotFoundException();
    return member;
  }

  async cycles(userId: string, ajoId: string) {
    await this.joinedMember(userId, ajoId);
    return this.db.ajoCycle.findMany({
      where: { ajoId }, orderBy: { number: 'asc' },
      select: {
        ...cycleFields, recipient: participant,
        payouts: { select: { id: true, amountKobo: true, state: true, createdAt: true } },
      },
    });
  }

  async cycle(userId: string, ajoId: string, number: number) {
    const viewer = await this.joinedMember(userId, ajoId);
    const organizer = viewer.ajo.organizerId === userId;
    const cycle = await this.db.ajoCycle.findUnique({
      where: { ajoId_number: { ajoId, number } },
      select: {
        ...cycleFields, recipient: participant,
        contributions: { select: {
          id: true, memberId: true, amountKobo: true,
          member: { select: { id: true, displayName: true, hands: true } },
          payments: { orderBy: { createdAt: 'desc' }, select: transferFields },
        } },
        payouts: { orderBy: { createdAt: 'desc' }, select: transferFields },
      },
    });
    if (!cycle) throw new NotFoundException();
    return {
      ...cycle,
      contributions: cycle.contributions.map(entry => ({
        ...entry,
        payments: entry.payments.map(payment => visibleTransfer(payment, organizer || entry.memberId === viewer.id)),
      })),
      payouts: cycle.payouts.map(payout => visibleTransfer(payout, organizer || cycle.recipientId === viewer.id)),
    };
  }

  async payInAccount(userId: string, ajoId: string, number: number) {
    const self = await this.person(userId);
    const cycle = await this.db.ajoCycle.findUnique({ where: { ajoId_number: { ajoId, number } }, include: { ajo: true, contributions: true } });
    if (!cycle || !cycle.openedAt || !['ACTIVE', 'COMPLETED'].includes(cycle.ajo.status)) throw new NotFoundException();
    const membership = await this.db.ajoMember.findUnique({ where: { ajoId_personId: { ajoId, personId: self.id } } });
    const contribution = cycle.contributions.find((entry) => entry.memberId === membership?.id);
    if (!membership || membership.status !== 'JOINED' || !contribution || cycle.ajo.organizerId === userId) throw new NotFoundException();
    if (await this.db.ajoPayment.count({ where: { contributionId: contribution.id, state: { in: ['PENDING', 'CONFIRMED'] } } })) throw new NotFoundException();
    const account = await this.verifiedAccount(cycle.ajo.organizerId);
    return { bankCode: account.bankCode, bankName: account.bankName, accountName: account.accountName, accountNumber: revealAccountNumber(account.accountNumberEnc, process.env.BANK_ACCOUNT_ENCRYPTION_KEY), amountKobo: contribution.amountKobo, changedAt: account.createdAt };
  }

  async claimPayment(userId: string, contributionId: string, input: { method: 'TRANSFER' | 'CASH' | 'OTHER'; reference?: string }, key?: string) {
    const self = await this.person(userId);
    return this.performOnce(userId, key, 'POST /v1/ajo/contributions/:cid/payments', { contributionId, ...input }, async (tx) => {
      await tx.$queryRaw`SELECT a.id FROM "Ajo" a JOIN "AjoCycle" c ON c."ajoId" = a.id JOIN "AjoContribution" x ON x."cycleId" = c.id WHERE x.id = ${contributionId} FOR SHARE OF a`;
      await tx.$queryRaw`SELECT "id" FROM "AjoContribution" WHERE "id" = ${contributionId} FOR UPDATE`;
      const contribution = await tx.ajoContribution.findUnique({ where: { id: contributionId }, include: { member: true, cycle: { include: { ajo: true } }, payments: true } });
      if (!contribution || !contribution.cycle.openedAt || contribution.cycle.ajo.status === 'CANCELLED') throw new NotFoundException();
      const organizer = contribution.cycle.ajo.organizerId === userId;
      if (!organizer && contribution.member.personId !== self.id) throw new NotFoundException();
      if (contribution.payments.some((payment) => payment.state === 'PENDING' || payment.state === 'CONFIRMED')) throw new ConflictException({ code: 'AJO_PAYMENT_ALREADY_ACTIVE' });
      const payment = await tx.ajoPayment.create({ data: { contributionId, amountKobo: contribution.amountKobo, method: input.method, reference: input.reference, recordedById: self.id, state: organizer ? 'CONFIRMED' : 'PENDING', decidedById: organizer ? self.id : null, decidedAt: organizer ? new Date() : null } });
      await this.event(tx, contribution.cycle.ajoId, self.id, organizer ? 'AJO_PAYMENT_RECORDED' : 'AJO_PAYMENT_CLAIMED', { paymentId: payment.id });
      return payment;
    }, (id) => this.db.ajoPayment.findUnique({ where: { id } }));
  }

  async decidePayment(userId: string, paymentId: string, action: 'confirm' | 'reject' | 'reverse', reason?: string) {
    const self = await this.person(userId);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT a.id FROM "Ajo" a JOIN "AjoCycle" c ON c."ajoId" = a.id JOIN "AjoContribution" x ON x."cycleId" = c.id JOIN "AjoPayment" p ON p."contributionId" = x.id WHERE p.id = ${paymentId} FOR SHARE OF a`;
      const current = await tx.ajoPayment.findUnique({ where: { id: paymentId }, include: { contribution: { include: { cycle: { include: { ajo: true } } } } } });
      if (!current || current.contribution.cycle.ajo.organizerId !== userId || current.contribution.cycle.ajo.status === 'CANCELLED') throw new NotFoundException();
      await tx.$queryRaw`SELECT "id" FROM "AjoContribution" WHERE "id" = ${current.contributionId} FOR UPDATE`;
      const payment = await tx.ajoPayment.findUniqueOrThrow({ where: { id: paymentId } });
      if (action === 'reverse' ? payment.state !== 'CONFIRMED' : payment.state !== 'PENDING') throw new ConflictException({ code: 'AJO_PAYMENT_STATE_CHANGED' });
      if (action === 'reject' && !reason?.trim()) throw new BadRequestException({ code: 'AJO_REJECTION_REASON_REQUIRED' });
      const updated = await tx.ajoPayment.update({ where: { id: paymentId }, data: { state: action === 'confirm' ? 'CONFIRMED' : action === 'reject' ? 'REJECTED' : 'REVERSED', decidedById: self.id, decidedAt: new Date(), rejectReason: reason } });
      await this.event(tx, current.contribution.cycle.ajoId, self.id, 'AJO_PAYMENT_' + action.toUpperCase(), { paymentId, reason: reason ?? null });
      return updated;
    });
  }

  async payoutAccount(userId: string, ajoId: string, number: number) {
    const cycle = await this.db.ajoCycle.findUnique({ where: { ajoId_number: { ajoId, number } }, include: { ajo: true, recipient: { include: { person: true } } } });
    if (!cycle || !cycle.openedAt || cycle.ajo.status !== 'ACTIVE' || cycle.ajo.organizerId !== userId || !cycle.recipient?.person.userId) throw new NotFoundException();
    const committed = await this.db.ajoPayout.aggregate({
      where: { cycleId: cycle.id, state: { in: ['PENDING', 'CONFIRMED'] } },
      _sum: { amountKobo: true },
    });
    if ((committed._sum.amountKobo ?? 0n) >= cycle.ajo.amountKobo * BigInt(cycle.ajo.slots)) throw new NotFoundException();
    const account = await this.verifiedAccount(cycle.recipient.person.userId);
    return { bankCode: account.bankCode, bankName: account.bankName, accountName: account.accountName, accountNumber: revealAccountNumber(account.accountNumberEnc, process.env.BANK_ACCOUNT_ENCRYPTION_KEY), changedAt: account.createdAt };
  }

  async recordPayout(userId: string, ajoId: string, number: number, input: { amountKobo: number; method: 'TRANSFER' | 'CASH' | 'OTHER'; reference?: string }, key?: string) {
    const self = await this.person(userId);
    return this.performOnce(userId, key, 'POST /v1/ajo/:id/cycles/:number/payouts', { ajoId, number, ...input }, async (tx) => {
      await this.lock(tx, ajoId);
      await tx.$queryRaw`SELECT "id" FROM "AjoCycle" WHERE "ajoId" = ${ajoId} AND "number" = ${number} FOR UPDATE`;
      const cycle = await tx.ajoCycle.findUnique({ where: { ajoId_number: { ajoId, number } }, include: { ajo: true } });
      if (!cycle || cycle.ajo.organizerId !== userId) throw new NotFoundException();
      if (!cycle.openedAt || cycle.ajo.status !== 'ACTIVE') throw new ConflictException({ code: 'AJO_CYCLE_NOT_OPEN' });
      const payouts = await tx.ajoPayout.findMany({ where: { cycleId: cycle.id, state: { in: ['PENDING', 'CONFIRMED'] } } });
      const committed = payouts.reduce((sum, payout) => sum + payout.amountKobo, 0n);
      const pot = cycle.ajo.amountKobo * BigInt(cycle.ajo.slots);
      if (committed + BigInt(input.amountKobo) > pot) throw new ConflictException({ code: 'AJO_PAYOUT_EXCEEDS_POT' });
      const recipient = await tx.ajoMember.findUnique({ where: { id: cycle.recipientId ?? '' } });
      const selfRecipient = recipient?.personId === self.id;
      const payout = await tx.ajoPayout.create({ data: { cycleId: cycle.id, amountKobo: BigInt(input.amountKobo), method: input.method, reference: input.reference, recordedById: self.id, state: selfRecipient ? 'CONFIRMED' : 'PENDING', decidedById: selfRecipient ? self.id : null, decidedAt: selfRecipient ? new Date() : null } });
      await this.event(tx, ajoId, self.id, 'AJO_PAYOUT_RECORDED', { payoutId: payout.id, amountKobo: input.amountKobo });
      if (selfRecipient) await this.maybeComplete(tx, ajoId, cycle.id);
      return payout;
    }, (id) => this.db.ajoPayout.findUnique({ where: { id } }));
  }

  async decidePayout(userId: string, payoutId: string, action: 'confirm' | 'reject', reason?: string) {
    const self = await this.person(userId);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT a.id FROM "Ajo" a JOIN "AjoCycle" c ON c."ajoId" = a.id JOIN "AjoPayout" p ON p."cycleId" = c.id WHERE p.id = ${payoutId} FOR UPDATE OF a`;
      const current = await tx.ajoPayout.findUnique({ where: { id: payoutId }, include: { cycle: { include: { ajo: true, recipient: true } } } });
      if (!current || current.cycle.ajo.status === 'CANCELLED' || current.cycle.recipient?.personId !== self.id) throw new NotFoundException();
      await tx.$queryRaw`SELECT "id" FROM "AjoCycle" WHERE "id" = ${current.cycleId} FOR UPDATE`;
      const payout = await tx.ajoPayout.findUniqueOrThrow({ where: { id: payoutId } });
      if (payout.state !== 'PENDING') throw new ConflictException({ code: 'AJO_PAYOUT_STATE_CHANGED' });
      const updated = await tx.ajoPayout.update({ where: { id: payoutId }, data: { state: action === 'confirm' ? 'CONFIRMED' : 'REJECTED', decidedById: self.id, decidedAt: new Date(), rejectReason: reason } });
      await this.event(tx, current.cycle.ajoId, self.id, 'AJO_PAYOUT_' + action.toUpperCase(), { payoutId, reason: reason ?? null });
      if (action === 'confirm') await this.maybeComplete(tx, current.cycle.ajoId, current.cycleId);
      return updated;
    });
  }

  private async maybeComplete(tx: Tx, ajoId: string, cycleId: string) {
    const cycle = await tx.ajoCycle.findUnique({ where: { id: cycleId }, include: { ajo: true, payouts: true } });
    if (!cycle || cycle.number !== cycle.ajo.slots || cycle.ajo.status !== 'ACTIVE') return;
    const confirmed = cycle.payouts.filter((payout) => payout.state === 'CONFIRMED').reduce((sum, payout) => sum + payout.amountKobo, 0n);
    if (confirmed !== cycle.ajo.amountKobo * BigInt(cycle.ajo.slots)) return;
    await tx.ajo.update({ where: { id: ajoId }, data: { status: 'COMPLETED', endedAt: new Date() } });
    await this.event(tx, ajoId, null, 'AJO_COMPLETED');
  }

  async activity(userId: string, ajoId: string) {
    await this.joinedMember(userId, ajoId);
    return this.db.activityEvent.findMany({
      where: { ajoId, action: { not: 'AJO_DECLINED' } },
      orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, action: true, createdAt: true },
    });
  }

  async report(userId: string, ajoId: string, reason: 'NO_PAYOUT' | 'PAYMENT_REJECTED' | 'SUSPECTED_SCAM' | 'HARASSMENT' | 'OTHER', details?: string) {
    await this.detail(userId, ajoId);
    const ajo = await this.db.ajo.findUniqueOrThrow({ where: { id: ajoId } });
    if (ajo.organizerId === userId) throw new ForbiddenException({ code: 'AJO_ORGANIZER_CANNOT_REPORT' });
    return this.db.report.upsert({ where: { ajoId_reporterId: { ajoId, reporterId: userId } }, create: { ajoId, reporterId: userId, reason, details }, update: { reason, details, reviewedAt: null } });
  }

  async sweep(now = new Date()) {
    const today = watDayAt(now);
    const dueMembers = await this.db.ajoMember.findMany({ where: { numberDeadline: { lte: now }, status: 'JOINED', ajo: { status: 'SETUP' } }, select: { id: true, ajoId: true } });
    for (const member of dueMembers) await this.expireNumber(member.ajoId, member.id, now);
    // Recover ready groups before expiring incomplete setups after a worker outage.
    const startable = await this.db.ajo.findMany({ where: { status: 'SETUP', startsOn: { lte: this.dbDay(today) } }, select: { id: true } });
    for (const ajo of startable) await this.db.$transaction(async (tx) => { await this.lock(tx, ajo.id); await this.maybeStart(tx, ajo.id, now); });
    const cancellable = await this.db.ajo.findMany({ where: { status: 'SETUP', cancelAfter: { lte: now } }, select: { id: true } });
    for (const ajo of cancellable) await this.cancelExpired(ajo.id, now);
    const opening = await this.db.ajoCycle.findMany({ where: { opensOn: { lte: this.dbDay(today) }, openedAt: null, ajo: { status: 'ACTIVE' } }, select: { id: true } });
    for (const cycle of opening) await this.openCycle(cycle.id, now);
  }

  private async expireNumber(ajoId: string, memberId: string, now: Date) {
    await this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId }, include: { cycles: true } });
      const member = await tx.ajoMember.findUnique({ where: { id: memberId } });
      if (!ajo || ajo.status !== 'SETUP' || !member || member.status !== 'JOINED' || member.ajoId !== ajoId || !member.numberDeadline || member.numberDeadline > now) return;
      const held = ajo.cycles.filter((cycle) => cycle.recipientId === member.id).length;
      const available = ajo.cycles.filter((cycle) => !cycle.recipientId).map((cycle) => cycle.number);
      const missing = member.hands - held;
      if (missing <= 0) { await tx.ajoMember.update({ where: { id: member.id }, data: { numberDeadline: null } }); return; }
      if (available.length < missing) throw new ConflictException({ code: 'AJO_NUMBER_CAPACITY' });
      const chosen: number[] = [];
      if (ajo.numberMethod === 'ORGANIZER_ASSIGNS' && member.joinPosition && available.includes(member.joinPosition)) {
        chosen.push(member.joinPosition);
        available.splice(available.indexOf(member.joinPosition), 1);
      }
      while (chosen.length < missing) chosen.push(available.splice(randomInt(available.length), 1)[0]);
      for (const number of chosen) {
        await tx.ajoCycle.update({ where: { ajoId_number: { ajoId, number } }, data: { recipientId: member.id, assignedVia: 'TIMEOUT', assignedAt: now } });
      }
      await tx.ajoMember.update({ where: { id: member.id }, data: { numberDeadline: null } });
      await this.event(tx, ajoId, null, 'AJO_NUMBER_TIMEOUT', { memberId, numbers: chosen });
      await this.maybeStart(tx, ajoId, now);
    });
  }

  private async cancelExpired(ajoId: string, now: Date) {
    await this.db.$transaction(async (tx) => {
      await this.lock(tx, ajoId);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      if (!ajo || ajo.status !== 'SETUP' || !ajo.cancelAfter || ajo.cancelAfter > now) return;
      await tx.ajo.update({ where: { id: ajoId }, data: { status: 'CANCELLED', endedAt: now } });
      await this.event(tx, ajoId, null, 'AJO_CANCELLED_EXPIRED');
    });
  }

  private async openCycle(cycleId: string, now: Date) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT a.id FROM "Ajo" a JOIN "AjoCycle" c ON c."ajoId" = a.id WHERE c.id = ${cycleId} FOR SHARE OF a`;
      await tx.$queryRaw`SELECT "id" FROM "AjoCycle" WHERE "id" = ${cycleId} FOR UPDATE`;
      const cycle = await tx.ajoCycle.findUnique({ where: { id: cycleId }, include: { ajo: { include: { members: true } } } });
      if (!cycle || cycle.openedAt || cycle.ajo.status !== 'ACTIVE' || !cycle.opensOn || cycle.opensOn > this.dbDay(watDayAt(now))) return;
      await tx.ajoCycle.update({ where: { id: cycleId }, data: { openedAt: now } });
      for (const member of cycle.ajo.members.filter((entry) => entry.status === 'JOINED')) {
        const amountKobo = cycle.ajo.amountKobo * BigInt(member.hands);
        const contribution = await tx.ajoContribution.create({ data: { cycleId, memberId: member.id, amountKobo } });
        if (member.personId === (await this.person(cycle.ajo.organizerId, tx)).id) {
          await tx.ajoPayment.create({ data: { contributionId: contribution.id, method: 'TRANSFER', state: 'CONFIRMED', amountKobo, recordedById: member.personId, decidedById: member.personId, decidedAt: now } });
        }
      }
      await this.event(tx, cycle.ajoId, null, 'AJO_CYCLE_OPEN', { number: cycle.number });
    });
  }
}
