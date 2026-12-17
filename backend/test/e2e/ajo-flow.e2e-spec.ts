import { AjoStaffService } from '../../src/modules/ajo/ajo-staff.service.js';
import { AjoRetentionService } from '../../src/modules/ajo/ajo-retention.service.js';
import { AccountDeletionService } from '../../src/modules/payout-accounts/account-deletion.service.js';
import type { AjoCreateInput } from '../../src/modules/ajo/ajo.schemas.js';
import { sealAccountNumber } from '../../src/modules/ajo/bank-account-number.js';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { AjoService } from '../../src/modules/ajo/ajo.service.js';
import { NotificationsService } from '../../src/modules/notifications/notifications.service.js';
import { watDayAt, watStartOfDay } from '../../src/modules/ajo/ajo-schedule.js';

const databaseUrl = process.env.AJO_TEST_DATABASE_URL;
const run = databaseUrl ? describe : describe.skip;

run('Ajo database flow', () => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
  const notifications = new NotificationsService(db as unknown as PrismaService);
  const service = new AjoService(db as unknown as PrismaService, notifications);
  const suffix = randomInt(1_000_000, 9_999_999).toString();
  const users: string[] = [];
  let ajoId = '';

  const bankKey = Buffer.alloc(32, 7).toString('base64');
  beforeAll(async () => {
    vi.stubEnv('BANK_ACCOUNT_ENCRYPTION_KEY', bankKey);
    await db.$connect();
  });
  afterEach(async () => {
    const people = await db.ajoMember.findMany({ where: { ajoId }, select: { personId: true } });
    if (ajoId) {
      await db.ajoStaffAction.deleteMany({ where: { ajoId } });
      const cycles = await db.ajoCycle.findMany({ where: { ajoId }, select: { id: true } });
      const cycleIds = cycles.map((cycle) => cycle.id);
      const contributions = await db.ajoContribution.findMany({ where: { cycleId: { in: cycleIds } }, select: { id: true } });
      await db.ajoPayment.deleteMany({ where: { contributionId: { in: contributions.map((entry) => entry.id) } } });
      await db.ajoPayout.deleteMany({ where: { cycleId: { in: cycleIds } } });
      await db.ajoContribution.deleteMany({ where: { cycleId: { in: cycleIds } } });
      await db.activityEvent.deleteMany({ where: { ajoId } });
      await db.notification.deleteMany({ where: { userId: { in: users } } });
      await db.report.deleteMany({ where: { ajoId } });
      await db.ajoCycle.deleteMany({ where: { ajoId } });
      await db.ajoMember.deleteMany({ where: { ajoId } });
      await db.ajo.delete({ where: { id: ajoId } });
    }
    await db.idempotencyKey.deleteMany({ where: { principal: { in: users } } });
    await db.payoutAccount.deleteMany({ where: { userId: { in: users } } });
    await db.authAuditLog.deleteMany({ where: { userId: { in: users } } });
    await db.contact.deleteMany({ where: { ownerId: { in: users } } });
    await db.person.deleteMany({ where: { OR: [{ userId: { in: users } }, { id: { in: people.map(p => p.personId) } }] } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    users.length = 0;
    ajoId = '';
  }, 30_000);
  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.$disconnect();
  });

  async function createUser(phone: string) {
    const user = await db.user.create({ data: { firstName: 'Test', lastName: 'Member', phoneE164: phone, phoneVerifiedAt: new Date(), status: 'ACTIVE' } });
    users.push(user.id);
    await db.person.create({ data: { userId: user.id } });
    await db.payoutAccount.create({ data: { userId: user.id, bankCode: '000', bankName: 'Test Bank', accountNumberEnc: sealAccountNumber('0123451234', bankKey), accountLast4: '1234', accountName: 'TEST USER', verifiedAt: new Date() } });
    return user;
  }

  async function rotation(numberMethod: AjoCreateInput['numberMethod'], startsOn = watDayAt(new Date())) {
    const organizer = await createUser('+234801' + suffix);
    const first = await createUser('+234802' + suffix);
    const second = await createUser('+234803' + suffix);
    const created = await service.create(organizer.id, {
      name: 'Concurrent rotation', amountKobo: 10_000, slots: 4, frequency: 'WEEKLY',
      startsOn, weekdays: [], daysToPay: 3, numberMethod, organizerHands: 2,
      members: [
        { name: 'First', phone: first.phoneE164!, hands: 1 },
        { name: 'Second', phone: second.phoneE164!, hands: 1 },
      ],
    }, randomUUID());
    ajoId = created.id;
    await Promise.all([service.join(first.id, ajoId), service.join(second.id, ajoId)]);
    const members = await db.ajoMember.findMany({
      where: { ajoId }, include: { person: true }, orderBy: { joinPosition: 'asc' },
    });
    expect(members.map(member => member.joinPosition)).toEqual([1, 3, 4]);
    return { organizer, members };
  }

  async function oneWinner<T>(requests: Promise<T>[], code: string) {
    const results = await Promise.allSettled(requests);
    const successes = results.filter(result => result.status === 'fulfilled');
    expect(successes).toHaveLength(1);
    expect(results.find(result => result.status === 'rejected')).toMatchObject({
      reason: { response: { code } },
    });
    return successes[0].value;
  }

  async function slots() {
    return db.ajoCycle.findMany({ where: { ajoId }, orderBy: { number: 'asc' } });
  }

  const staff = new AjoStaffService(db as unknown as PrismaService, notifications);
  const redis = { set: vi.fn() };
  const deletion = new AccountDeletionService(db as unknown as PrismaService, notifications, redis as never);

  it('masks a deleted active member without losing history', async () => {
    const { members: [, first, second] } = await rotation('JOIN_ORDER');
    await service.sweep();
    const userId = first.person.userId!;
    const session = await db.session.create({ data: {
      userId, tokenFamilyId: randomUUID(), refreshTokenHash: randomUUID(),
      expiresAt: new Date(Date.now() + 86_400_000), absoluteExpiryAt: new Date(Date.now() + 86_400_000),
    } });
    await notifications.registerDevice(userId, session.id, randomUUID(), 'ANDROID');
    const contribution = await db.ajoContribution.findFirstOrThrow({ where: { memberId: first.id } });
    await service.claimPayment(userId, contribution.id, { method: 'TRANSFER' }, randomUUID());
    expect((await deletion.preview(userId)).ajos[0]).toMatchObject({ numbers: [3], unpaidKobo: 0, pendingKobo: 10_000 });
    expect((await deletion.preview(second.person.userId!)).ajos[0]).toMatchObject({ numbers: [4], unpaidKobo: 10_000 });
    await deletion.delete(userId, session.id);
    expect(await db.ajoMember.findUnique({ where: { id: first.id } })).toMatchObject({ displayName: 'Deleted user', status: 'JOINED' });
    expect((await slots())[2].recipientId).toBe(first.id);
    expect(await db.ajoPayment.count({ where: { contributionId: contribution.id, state: 'PENDING' } })).toBe(1);
    expect(await db.pushDevice.count({ where: { userId } })).toBe(0);
    expect(await db.payoutAccount.count({ where: { userId } })).toBe(0);
    expect((await db.session.findUniqueOrThrow({ where: { id: session.id } })).revokedAt).not.toBeNull();
    expect(redis.set).toHaveBeenCalledWith('auth:session:revoked:' + session.id, '1', { EX: 900 });
    expect(await db.person.findUnique({ where: { id: first.personId } })).toMatchObject({ userId: null, phoneE164: null });
  }, 60_000);

  it('frees hands before start and notifies remaining members when the organizer deletes', async () => {
    const { organizer, members: [, first, second] } = await rotation('JOIN_ORDER', watDayAt(new Date(Date.now() + 86_400_000)));
    await deletion.delete(first.person.userId!, randomUUID());
    expect((await slots())[2].recipientId).toBeNull();
    expect(await db.ajoMember.findUnique({ where: { id: first.id } })).toMatchObject({ status: 'LEFT', numberDeadline: null });
    expect((await deletion.preview(organizer.id)).ajos[0]).toMatchObject({ organizer: true, hands: 2, numbers: [1, 2] });
    await deletion.delete(organizer.id, randomUUID());
    expect((await service.detail(second.person.userId!, ajoId)).status).toBe('CANCELLED');
    const event = await db.activityEvent.findFirstOrThrow({ where: { ajoId, action: 'AJO_ORGANIZER_DELETED' } });
    expect(await db.notification.findUnique({ where: { dedupeKey: event.id + ':' + second.person.userId } })).not.toBeNull();
    expect(await db.notification.count({ where: { userId: organizer.id } })).toBe(0);
  }, 60_000);

  it('authorizes and audits staff, keeps reports separate and freezes closed Ajos', async () => {
    const { organizer, members: [, first, second] } = await rotation('JOIN_ORDER');
    await service.sweep();
    const reviewer = await createUser('+234804' + suffix);
    const report = await service.report(first.person.userId!, ajoId, 'PAYMENT_REJECTED', 'Private dispute');
    await service.report(second.person.userId!, ajoId, 'NO_PAYOUT');
    await expect(staff.reports(organizer.id)).rejects.toThrow(ForbiddenException);
    await expect(staff.close(reviewer.id, ajoId, 'unauthorized')).rejects.toThrow(ForbiddenException);
    await db.user.update({ where: { id: reviewer.id }, data: { isStaff: true } });
    expect((await staff.reports(reviewer.id)).filter(r => r.ajoId === ajoId)).toHaveLength(2);
    await staff.addNote(reviewer.id, ajoId, 'Private staff note');
    await staff.review(reviewer.id, report.id, 'Reviewed evidence');
    await expect(staff.review(reviewer.id, report.id, 'Duplicate')).rejects.toThrow(ConflictException);
    await staff.restrict(reviewer.id, ajoId, 'Creation restricted');
    await expect(service.create(organizer.id, {
      name: 'Restricted', amountKobo: 10_000, slots: 3, frequency: 'WEEKLY', startsOn: watDayAt(new Date()),
      weekdays: [], daysToPay: 3, numberMethod: 'JOIN_ORDER', organizerHands: 1, members: [],
    }, randomUUID())).rejects.toThrow(ForbiddenException);
    await staff.close(reviewer.id, ajoId, 'Private closure reason');
    await expect(staff.close(reviewer.id, ajoId, 'Duplicate')).rejects.toThrow(ConflictException);
    expect((await staff.reports(reviewer.id)).filter(r => r.ajoId === ajoId)).toHaveLength(1);
    expect(await db.ajoStaffAction.count({ where: { ajoId, staffUserId: reviewer.id } })).toBe(4);
    expect(JSON.stringify(await service.activity(organizer.id, ajoId))).not.toContain('Private');
    expect(await db.notification.count({ where: { userId: first.person.userId!, data: { path: ['action'], equals: 'AJO_CANCELLED' } } })).toBe(1);
    await expect(service.edit(organizer.id, ajoId, { name: 'Changed' })).rejects.toThrow(ConflictException);
    const item = await db.ajoContribution.findFirstOrThrow({ where: { memberId: first.id } });
    await expect(service.claimPayment(first.person.userId!, item.id, { method: 'TRANSFER' }, randomUUID())).rejects.toThrow(NotFoundException);
    await expect(service.recordPayout(organizer.id, ajoId, 1, { amountKobo: 100, method: 'CASH' }, randomUUID())).rejects.toThrow(ConflictException);
    await db.user.update({ where: { id: reviewer.id }, data: { status: 'SUSPENDED' } });
    await expect(staff.reports(reviewer.id)).rejects.toThrow(ForbiddenException);
  }, 60_000);

  it('defaults retention off and preserves linked people even after expiry', async () => {
    const { organizer } = await rotation('MEMBERS_PICK');
    const ids: string[] = [];
    for (const prefix of ['805', '806']) {
      const invite = await service.invite(organizer.id, ajoId, { name: 'Invitee', phone: '+234' + prefix + suffix, hands: 1 });
      ids.push((await db.ajoMember.findUniqueOrThrow({ where: { id: invite.id } })).personId);
    }
    await db.contact.create({ data: { ownerId: organizer.id, personId: ids[1], displayName: 'Keep this contact' } });
    const later = new Date(Date.now() + 40 * 86_400_000);
    const retention = (days?: number) => new AjoRetentionService(db as unknown as PrismaService, { get: () => days } as never);
    expect(await retention(30).run(later)).toBe(0);
    await service.cancel(organizer.id, ajoId);
    expect(await retention().run(later)).toBe(0);
    expect(await retention(30).run()).toBe(0);
    expect(await retention(30).run(later)).toBe(1);
    expect(await db.person.findUnique({ where: { id: ids[0] } })).toBeNull();
    expect(await db.person.findUnique({ where: { id: ids[1] } })).not.toBeNull();
    expect(await db.ajoMember.count({ where: { ajoId, status: 'JOINED' } })).toBe(3);
  }, 60_000);

  it('caps daily reminders at open, 4pm WAT and late, skipping pending and paid hands', async () => {
    const { organizer, members: [, a, b] } = await rotation('JOIN_ORDER');
    await service.sweep();
    const cycle = (await slots())[0];
    const today = watDayAt(new Date());
    await db.ajo.update({ where: { id: ajoId }, data: { frequency: 'DAILY', daysToPay: null, weekdays: [1,2,3,4,5,6,7] } });
    await db.ajoCycle.update({ where: { id: cycle.id }, data: { dueOn: new Date(today) } });
    const owing = await db.ajoContribution.findUniqueOrThrow({ where: { cycleId_memberId: { cycleId: cycle.id, memberId: b.id } } });
    await service.claimPayment(b.person.userId!, owing.id, { method: 'TRANSFER' }, randomUUID());
    const due = new Date(today + 'T15:00:00Z');
    const schedule = (time: Date) => notifications.scheduleAjoReminders(time);
    await schedule(new Date(due.getTime() - 1));
    expect(await db.notification.count({ where: { userId: a.person.userId!, type: 'AJO_DUE_SOON' } })).toBe(0);
    await Promise.all([schedule(due), schedule(due)]);
    expect(await db.notification.findFirst({ where: { userId: a.person.userId!, type: 'AJO_DUE_SOON' } })).toMatchObject({ deliverAfter: due });
    const midnight = new Date(today + 'T23:00:00Z');
    await schedule(midnight);
    await schedule(new Date(midnight.getTime() + 86_400_000));
    const reminders = await db.notification.findMany({
      where: { userId: a.person.userId!, type: { in: ['AJO_CYCLE_OPEN', 'AJO_DUE_SOON', 'AJO_LATE'] } },
    });
    expect(reminders).toHaveLength(3);
    expect(reminders.find(item => item.type === 'AJO_LATE')?.deliverAfter).toEqual(new Date(midnight.getTime() + 8 * 3_600_000));
    expect(await db.notification.count({ where: {
      userId: { in: [organizer.id, b.person.userId!] }, type: { in: ['AJO_DUE_SOON', 'AJO_LATE'] },
    } })).toBe(0);
    const event = await db.activityEvent.create({ data: { ajoId, action: 'AJO_BANK_ACCOUNT_CHANGED' } });
    await db.$transaction(tx => notifications.enqueueAccountChanged(tx, event.id, ajoId));
    expect(await db.notification.count({ where: { userId: { in: users }, type: 'ACCOUNT_CHANGED' } })).toBe(3);
  }, 60_000);

  it('only bypasses quiet hours for live number timers and targets the correct person', async () => {
    const { members: [, a] } = await rotation('MEMBERS_PICK');
    const userId = a.person.userId!;
    const night = new Date(watDayAt(new Date()) + 'T20:00:00Z');
    await db.ajoMember.update({ where: { id: a.id }, data: { numberDeadline: new Date(night.getTime() + 60_000) } });
    const timer = await db.notification.findFirstOrThrow({ where: { userId, type: 'AJO_NUMBER_NEEDED' } });
    expect(timer.data).toMatchObject({ memberId: a.id });
    await db.notification.update({ where: { id: timer.id }, data: { data: {
      ajoId, memberId: a.id, deadline: new Date(night.getTime() + 60_000).toISOString(),
    } } });
    await db.notification.updateMany({ where: { userId }, data: { deliverAfter: night } });
    const expiry = new Date(night.getTime() + 2 * 86_400_000);
    const session = await db.session.create({ data: {
      userId, tokenFamilyId: randomUUID(), refreshTokenHash: randomUUID(), expiresAt: expiry, absoluteExpiryAt: expiry,
    } });
    await notifications.registerDevice(userId, session.id, randomUUID(), 'ANDROID');
    const push = vi.fn().mockResolvedValue(Response.json({ data: { id: randomUUID(), status: 'ok' } }));
    vi.stubGlobal('fetch', push);
    try { await notifications.dispatch(night); } finally { vi.unstubAllGlobals(); }
    expect(push).toHaveBeenCalledTimes(1);
    expect(await db.pushDelivery.count({ where: { notificationId: timer.id } })).toBe(1);
    expect((await db.notification.findUniqueOrThrow({ where: { id: timer.id } })).sentAt).toEqual(night);
    const invitation = await db.notification.findFirstOrThrow({ where: { userId, type: 'AJO_INVITATION' } });
    expect(invitation.sentAt).toBeNull();
    expect(invitation.deliverAfter).toEqual(new Date(night.getTime() + 11 * 3_600_000));
  }, 60_000);

  it('previews edited setup, locks accepted terms and keeps name and date editable', async () => {
    const owner = await createUser('+234801' + suffix);
    const first = await createUser('+234802' + suffix);
    const startsOn = watDayAt(new Date(Date.now() + 86_400_000));
    const initial = {
      name: 'Edit setup', amountKobo: 10_000, slots: 4, frequency: 'WEEKLY',
      startsOn, weekdays: [], daysToPay: 3, numberMethod: 'JOIN_ORDER',
    } as const;
    ajoId = (await service.create(owner.id, { ...initial, weekdays: [], organizerHands: 2, members: [
      { name: 'First', phone: first.phoneE164!, hands: 1 },
    ] }, randomUUID())).id;
    const extra = await createUser('+234803' + suffix);
    await service.invite(owner.id, ajoId, { name: 'Two hands', phone: extra.phoneE164!, hands: 2 });
    expect(await service.detail(extra.id, ajoId)).toMatchObject({ invitedHands: 2 });
    await expect(service.join(extra.id, ajoId)).rejects.toMatchObject({ response: { code: 'AJO_NEEDS_THIRD_MEMBER' } });
    await expect(service.edit(owner.id, ajoId, { slots: 3 })).rejects.toMatchObject({ response: { code: 'AJO_THREE_MEMBERS_REQUIRED' } });
    const terms = { ...initial, slots: 5, amountKobo: 20_000, frequency: 'DAILY' as const,
      weekdays: [1, 3, 5], daysToPay: null, numberMethod: 'MEMBERS_PICK' as const };
    const preview = service.preview(terms);
    await service.edit(owner.id, ajoId, terms);
    expect((await slots()).map(c => c.opensOn?.toISOString().slice(0, 10))).toEqual(preview.cycles.map(c => c.opensOn));
    await service.join(first.id, ajoId);
    await expect(service.edit(owner.id, ajoId, { slots: 6 })).rejects.toMatchObject({ response: { code: 'AJO_TERMS_LOCKED' } });
    const updated = await service.edit(owner.id, ajoId, { name: 'New name', startsOn: watDayAt(new Date()) });
    expect(updated.name).toBe('New name');
  }, 60_000);

  it('serializes member picks and opens each cycle only once across workers', async () => {
    const { organizer, members: [owner, a, b] } = await rotation('MEMBERS_PICK');
    await service.chooseNumbers(organizer.id, ajoId, owner.id, [1, 2]);
    const choose = (member: typeof a, n: number) =>
      service.chooseNumbers(member.person.userId!, ajoId, member.id, [n]);
    await oneWinner([choose(a, 3), choose(b, 3)], 'AJO_NUMBER_UNAVAILABLE');
    const winner = (await slots())[2].recipientId;
    expect([a.id, b.id]).toContain(winner);
    await choose(winner === a.id ? b : a, 4);
    expect((await slots()).map(c => c.assignedVia)).toEqual(Array(4).fill('PICKED'));
    await Promise.all([service.sweep(), service.sweep()]);
    expect(await db.activityEvent.count({ where: { ajoId, action: 'AJO_STARTED' } })).toBe(1);
    expect(await db.activityEvent.count({ where: { ajoId, action: 'AJO_CYCLE_OPEN' } })).toBe(1);
    expect(await db.ajoContribution.count({ where: { cycleId: (await slots())[0].id } })).toBe(3);
  }, 60_000);

  it.each(['ORGANIZER_ASSIGNS', 'MEMBERS_PICK'] as const)(
    'honors the deadline once and preserves partial assignments for %s', async method => {
      const { organizer, members: [owner, a, b] } = await rotation(method);
      const target = method === 'ORGANIZER_ASSIGNS' ? organizer.id : a.person.userId!;
      await service.chooseNumbers(organizer.id, ajoId, owner.id, [2]);
      const deadline = new Date(Date.now() - 1000);
      await db.ajoMember.updateMany({ where: { ajoId }, data: { numberDeadline: deadline } });
      await expect(service.chooseNumbers(target, ajoId, a.id, [3])).rejects.toMatchObject({
        response: { code: 'AJO_NUMBER_CLOSED' },
      });
      await service.sweep(new Date(deadline.getTime() - 1));
      expect((await slots()).filter(c => c.recipientId)).toHaveLength(1);
      await Promise.all([service.sweep(deadline), service.sweep(deadline)]);
      const result = await slots();
      expect(result[1].assignedVia).toBe(method === 'ORGANIZER_ASSIGNS' ? 'ASSIGNED' : 'PICKED');
      expect(result.filter(c => c.assignedVia === 'TIMEOUT')).toHaveLength(3);
      const owners = result.map(c => c.recipientId);
      const expected = [owner.id, owner.id, a.id, b.id];
      if (method === 'ORGANIZER_ASSIGNS') expect(owners).toEqual(expected);
      else expect(owners).toEqual(expect.arrayContaining([owner.id, a.id, b.id]));
      expect(owners.filter(id => id === owner.id)).toHaveLength(2);
      expect(await db.ajoMember.count({ where: { ajoId, numberDeadline: { not: null } } })).toBe(0);
      expect(await db.activityEvent.count({ where: { ajoId, action: 'AJO_NUMBER_TIMEOUT' } })).toBe(3);
    }, 60_000,
  );

  it('preserves a random draw on replacement and starts at WAT midnight', async () => {
    const tomorrow = watDayAt(new Date(Date.now() + 86_400_000));
    const { organizer, members: [owner, a, b] } = await rotation('RANDOM', tomorrow);
    const original = await slots();
    expect(original.map(c => c.recipientId)).toEqual(expect.arrayContaining([owner.id, a.id, b.id]));
    expect(original.filter(c => c.recipientId === owner.id)).toHaveLength(2);
    expect(original.every(c => c.assignedVia === 'DRAW')).toBe(true);
    const drawn = await db.ajo.findUniqueOrThrow({ where: { id: ajoId } });
    expect(drawn.drawnAt).not.toBeNull();
    await service.leave(a.person.userId!, ajoId);
    const replacement = await createUser('+234804' + suffix);
    const invite = await service.invite(organizer.id, ajoId, { name: 'Replacement', phone: replacement.phoneE164!, hands: 1 });
    await service.join(replacement.id, ajoId);
    expect((await slots()).map(c => c.recipientId)).toEqual(original.map(c => c.recipientId === a.id ? invite.id : c.recipientId));
    const midnight = watStartOfDay(tomorrow);
    await service.sweep(new Date(midnight.getTime() - 1));
    expect((await db.ajo.findUniqueOrThrow({ where: { id: ajoId } })).status).toBe('SETUP');
    await service.sweep(midnight);
    expect(await db.ajo.findUniqueOrThrow({ where: { id: ajoId } })).toMatchObject({
      status: 'ACTIVE', startedAt: midnight, drawnAt: drawn.drawnAt,
    });
  }, 60_000);

  it('recovers a ready rotation even if the worker missed the setup expiry date', async () => {
    const tomorrow = watDayAt(new Date(Date.now() + 86_400_000));
    await rotation('JOIN_ORDER', tomorrow);
    const recovery = new Date(watStartOfDay(tomorrow).getTime() + 14 * 86_400_000);
    await service.sweep(recovery);
    expect((await db.ajo.findUniqueOrThrow({ where: { id: ajoId } })).status).toBe('ACTIVE');
    expect((await slots()).filter(c => c.openedAt)).toHaveLength(3);
  }, 60_000);

  it('requires a new date when setup finishes late, then starts on rescheduling', async () => {
    const { organizer, members } = await rotation('ORGANIZER_ASSIGNS');
    const yesterday = watDayAt(new Date(Date.now() - 86_400_000));
    await db.ajo.update({ where: { id: ajoId }, data: { startsOn: new Date(yesterday) } });
    for (const member of members) {
      const numbers = Array.from({ length: member.hands }, (_, i) => member.joinPosition! + i);
      await service.chooseNumbers(organizer.id, ajoId, member.id, numbers);
    }
    await service.sweep();
    expect((await db.ajo.findUniqueOrThrow({ where: { id: ajoId } })).status).toBe('SETUP');
    const updated = await service.edit(organizer.id, ajoId, { startsOn: watDayAt(new Date()) });
    expect(updated.status).toBe('ACTIVE');
  }, 60_000);

  it('serializes claims, decisions and partial payouts while replaying retries', async () => {
    const { organizer, members: [owner, a, b] } = await rotation('JOIN_ORDER');
    expect((await slots()).map(c => c.recipientId)).toEqual([owner.id, owner.id, a.id, b.id]);
    await service.sweep(new Date(Date.now() + 21 * 86_400_000));
    const cycle = (await slots())[3];
    const contribution = await db.ajoContribution.findUniqueOrThrow({
      where: { cycleId_memberId: { cycleId: cycle.id, memberId: a.id } },
    });
    const claim = () => service.claimPayment(a.person.userId!, contribution.id, { method: 'TRANSFER' }, randomUUID());
    const payment = await oneWinner([claim(), claim()], 'AJO_PAYMENT_ALREADY_ACTIVE');
    expect(await db.ajoPayment.count({ where: { contributionId: contribution.id } })).toBe(1);
    await oneWinner([
      service.decidePayment(organizer.id, payment.id, 'confirm'),
      service.decidePayment(organizer.id, payment.id, 'reject', 'Not received'),
    ], 'AJO_PAYMENT_STATE_CHANGED');

    const send = (amountKobo: number, key = randomUUID()) =>
      service.recordPayout(organizer.id, ajoId, 4, { method: 'TRANSFER', amountKobo }, key);
    const key = randomUUID();
    const [partial, replay] = await Promise.all([send(10_000, key), send(10_000, key)]);
    expect(partial.id).toBe(replay.id);
    await expect(send(20_000, key)).rejects.toMatchObject({ response: { code: 'IDEMPOTENCY_BODY_MISMATCH' } });
    const recipient = b.person.userId!;
    await expect(service.decidePayout(a.person.userId!, partial.id, 'confirm')).rejects.toThrow(NotFoundException);
    await service.decidePayout(recipient, partial.id, 'confirm');
    expect((await db.ajo.findUniqueOrThrow({ where: { id: ajoId } })).status).toBe('ACTIVE');
    const remainder = await oneWinner([send(30_000), send(30_000)], 'AJO_PAYOUT_EXCEEDS_POT');
    expect(await db.ajoPayout.count({ where: { cycleId: cycle.id } })).toBe(2);
    const confirm = () => service.decidePayout(recipient, remainder.id, 'confirm');
    await oneWinner([confirm(), confirm()], 'AJO_PAYOUT_STATE_CHANGED');
    expect((await db.ajo.findUniqueOrThrow({ where: { id: ajoId } })).status).toBe('COMPLETED');
    expect(await db.activityEvent.count({ where: { ajoId, action: 'AJO_COMPLETED' } })).toBe(1);
  }, 60_000);

  it('enforces role and account visibility across invitations, payments and payouts without ledger entries', async () => {
    const ledgerBefore = await db.ledgerLine.count();
    const organizer = await createUser('+234801' + suffix);
    const first = await createUser('+234802' + suffix);
    const second = await createUser('+234803' + suffix);
    const today = watDayAt(new Date());
    const created = await service.create(organizer.id, {
      name: 'Test rotation', amountKobo: 10_000, slots: 3, frequency: 'WEEKLY', startsOn: today,
      weekdays: [], daysToPay: 3, numberMethod: 'JOIN_ORDER', organizerHands: 1, members: [
        { name: 'First', phone: first.phoneE164!, hands: 1 },
        { name: 'Second', phone: second.phoneE164!, hands: 1 },
      ],
    }, randomUUID());
    ajoId = created.id;
    expect((await service.home(first.id)).ajo).toHaveLength(0);
    const invitation = await service.detail(first.id, ajoId);
    expect(invitation).toHaveProperty('terms');
    expect(invitation).toHaveProperty('invitedHands', 1);
    expect(invitation).not.toHaveProperty('members');
    expect(invitation).not.toHaveProperty('cycles');
    await expect(service.cycles(first.id, ajoId)).rejects.toThrow(NotFoundException);
    await expect(service.cycle(first.id, ajoId, 1)).rejects.toThrow(NotFoundException);
    await expect(service.activity(first.id, ajoId)).rejects.toThrow(NotFoundException);
    const setup = await service.detail(organizer.id, ajoId);
    if (!('members' in setup)) throw new Error('Organizer cannot see members');
    expect(setup.members.find(member => member.status === 'INVITED')).not.toHaveProperty('personId');
    await service.join(first.id, ajoId);
    const joined = await service.detail(first.id, ajoId);
    if (!('members' in joined)) throw new Error('Joined member cannot see roster');
    expect(joined.members).toHaveLength(2);
    await service.join(second.id, ajoId);
    const started = await db.ajo.findUniqueOrThrow({ where: { id: ajoId } });
    expect(started.status).toBe('ACTIVE');
    expect(await db.ajoCycle.count({ where: { ajoId, recipientId: { not: null } } })).toBe(3);
    await service.sweep();
    const cycle = await db.ajoCycle.findUniqueOrThrow({ where: { ajoId_number: { ajoId, number: 1 } }, include: { contributions: true } });
    expect(cycle.contributions).toHaveLength(3);
    const firstMember = await db.ajoMember.findUniqueOrThrow({ where: { ajoId_personId: { ajoId, personId: (await db.person.findUniqueOrThrow({ where: { userId: first.id } })).id } } });
    const contribution = cycle.contributions.find((entry) => entry.memberId === firstMember.id)!;
    const outsider = await createUser('+234804' + suffix);
    await expect(service.detail(outsider.id, ajoId)).rejects.toThrow(NotFoundException);
    await expect(service.cycle(outsider.id, ajoId, 1)).rejects.toThrow(NotFoundException);
    await expect(service.payInAccount(outsider.id, ajoId, 1)).rejects.toThrow(NotFoundException);
    await expect(service.payoutAccount(outsider.id, ajoId, 1)).rejects.toThrow(NotFoundException);
    expect((await service.payInAccount(first.id, ajoId, 1)).accountNumber).toBe('0123451234');
    expect((await service.home(first.id)).ajo).toContainEqual(expect.objectContaining({ id: ajoId, action: 'PAY', number: 1, amountKobo: 10_000n }));
    expect((await service.home(outsider.id)).ajo).toHaveLength(0);
    const attempt = await service.claimPayment(first.id, contribution.id, { method: 'TRANSFER', reference: 'private-transfer' }, randomUUID());
    await expect(service.payInAccount(first.id, ajoId, 1)).rejects.toThrow(NotFoundException);
    expect((await service.home(organizer.id)).ajo[0]).toMatchObject({ action: 'REVIEW_PAYMENTS', count: 1 });
    expect((await service.home(first.id)).ajo[0]).toMatchObject({ action: 'COLLECT', number: 2 });
    await service.decidePayment(organizer.id, attempt.id, 'reject', 'private-reason');
    for (const viewer of [first, organizer, second]) {
      const view = await service.cycle(viewer.id, ajoId, 1);
      const item = view.contributions.find(entry => entry.id === contribution.id)!;
      expect(item.member).not.toHaveProperty('personId');
      expect(item.payments[0]).toMatchObject({ state: 'REJECTED', amountKobo: 10_000n });
      if (viewer === second) {
        expect(item.payments[0]).not.toHaveProperty('reference');
        expect(item.payments[0]).not.toHaveProperty('rejectReason');
      } else {
        expect(item.payments[0]).toMatchObject({ reference: 'private-transfer', rejectReason: 'private-reason' });
      }
    }
    expect(JSON.stringify(await service.activity(second.id, ajoId))).not.toContain('private-reason');
    expect((await service.payInAccount(first.id, ajoId, 1)).accountNumber).toBe('0123451234');
    const paymentKey = randomUUID();
    const payment = await service.claimPayment(first.id, contribution.id, { method: 'TRANSFER' }, paymentKey);
    expect(payment.state).toBe('PENDING');
    expect((await service.claimPayment(first.id, contribution.id, { method: 'TRANSFER' }, paymentKey)).id).toBe(payment.id);
    expect((await service.decidePayment(organizer.id, payment.id, 'confirm')).state).toBe('CONFIRMED');
    await expect(service.payInAccount(first.id, ajoId, 1)).rejects.toThrow(NotFoundException);
    expect((await service.home(organizer.id)).ajo[0]).toMatchObject({ action: 'PAYOUT', amountKobo: 20_000n });
    const payoutKey = randomUUID();
    const payout = await service.recordPayout(organizer.id, ajoId, 1, { amountKobo: 10_000, method: 'TRANSFER' }, payoutKey);
    expect(payout.state).toBe('CONFIRMED');
    expect((await service.recordPayout(organizer.id, ajoId, 1, { amountKobo: 10_000, method: 'TRANSFER' }, payoutKey)).id).toBe(payout.id);
    await expect(service.payoutAccount(organizer.id, ajoId, 2)).rejects.toThrow(NotFoundException);
    await service.sweep(new Date(Date.now() + 7 * 86_400_000));
    expect((await service.payoutAccount(organizer.id, ajoId, 2)).accountNumber).toBe('0123451234');
    await expect(service.payoutAccount(first.id, ajoId, 2)).rejects.toThrow(NotFoundException);
    await service.recordPayout(organizer.id, ajoId, 2, { amountKobo: 30_000, method: 'TRANSFER', reference: 'private-payout' }, randomUUID());
    expect((await service.home(first.id)).ajo[0]).toMatchObject({ action: 'REVIEW_PAYOUT', number: 2 });
    await expect(service.payoutAccount(organizer.id, ajoId, 2)).rejects.toThrow(NotFoundException);
    for (const viewer of [first, organizer, second]) {
      const view = await service.cycle(viewer.id, ajoId, 2);
      expect(view.payouts[0].state).toBe('PENDING');
      if (viewer === second) expect(view.payouts[0]).not.toHaveProperty('reference');
      else expect(view.payouts[0]).toHaveProperty('reference', 'private-payout');
    }
    expect(await db.ledgerLine.count()).toBe(ledgerBefore);
  }, 60_000);
});
