import { NotFoundException } from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/modules/prisma/prisma.service.js';
import { AjoService } from '../../src/modules/ajo/ajo.service.js';
import { NotificationsService } from '../../src/modules/notifications/notifications.service.js';
import { watDayAt } from '../../src/modules/ajo/ajo-schedule.js';

const databaseUrl = process.env.AJO_TEST_DATABASE_URL;
const run = databaseUrl ? describe : describe.skip;

run('Ajo database flow', () => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
  const service = new AjoService(db as unknown as PrismaService, new NotificationsService(db as unknown as PrismaService));
  const suffix = randomInt(1_000_000, 9_999_999).toString();
  const users: string[] = [];
  let ajoId = '';

  beforeAll(async () => { await db.$connect(); });
  afterAll(async () => {
    if (ajoId) {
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
    await db.person.deleteMany({ where: { userId: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
  });

  async function createUser(phone: string) {
    const user = await db.user.create({ data: { firstName: 'Test', lastName: 'Member', phoneE164: phone, phoneVerifiedAt: new Date(), status: 'ACTIVE' } });
    users.push(user.id);
    await db.person.create({ data: { userId: user.id } });
    await db.payoutAccount.create({ data: { userId: user.id, bankCode: '000', bankName: 'Test Bank', accountNumberEnc: 'test-only', accountLast4: '1234', accountName: 'TEST USER', verifiedAt: new Date() } });
    return user;
  }

  it('creates, joins, opens, records and confirms a cycle without ledger entries', async () => {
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
    await service.join(first.id, ajoId);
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
    const paymentKey = randomUUID();
    const payment = await service.claimPayment(first.id, contribution.id, { method: 'TRANSFER' }, paymentKey);
    expect(payment.state).toBe('PENDING');
    expect((await service.claimPayment(first.id, contribution.id, { method: 'TRANSFER' }, paymentKey)).id).toBe(payment.id);
    expect((await service.decidePayment(organizer.id, payment.id, 'confirm')).state).toBe('CONFIRMED');
    const payoutKey = randomUUID();
    const payout = await service.recordPayout(organizer.id, ajoId, 1, { amountKobo: 10_000, method: 'TRANSFER' }, payoutKey);
    expect(payout.state).toBe('CONFIRMED');
    expect((await service.recordPayout(organizer.id, ajoId, 1, { amountKobo: 10_000, method: 'TRANSFER' }, payoutKey)).id).toBe(payout.id);
    expect(await db.ledgerLine.count()).toBe(ledgerBefore);
  });
});
