import { sealAccountNumber } from '../../src/modules/ajo/bank-account-number.js';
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

  const bankKey = Buffer.alloc(32, 7).toString('base64');
  beforeAll(async () => {
    vi.stubEnv('BANK_ACCOUNT_ENCRYPTION_KEY', bankKey);
    await db.$connect();
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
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
    await db.payoutAccount.create({ data: { userId: user.id, bankCode: '000', bankName: 'Test Bank', accountNumberEnc: sealAccountNumber('0123451234', bankKey), accountLast4: '1234', accountName: 'TEST USER', verifiedAt: new Date() } });
    return user;
  }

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
    const invitation = await service.detail(first.id, ajoId);
    expect(invitation).toHaveProperty('terms');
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
    const attempt = await service.claimPayment(first.id, contribution.id, { method: 'TRANSFER', reference: 'private-transfer' }, randomUUID());
    await expect(service.payInAccount(first.id, ajoId, 1)).rejects.toThrow(NotFoundException);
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
    const payoutKey = randomUUID();
    const payout = await service.recordPayout(organizer.id, ajoId, 1, { amountKobo: 10_000, method: 'TRANSFER' }, payoutKey);
    expect(payout.state).toBe('CONFIRMED');
    expect((await service.recordPayout(organizer.id, ajoId, 1, { amountKobo: 10_000, method: 'TRANSFER' }, payoutKey)).id).toBe(payout.id);
    await expect(service.payoutAccount(organizer.id, ajoId, 2)).rejects.toThrow(NotFoundException);
    await service.sweep(new Date(Date.now() + 7 * 86_400_000));
    expect((await service.payoutAccount(organizer.id, ajoId, 2)).accountNumber).toBe('0123451234');
    await expect(service.payoutAccount(first.id, ajoId, 2)).rejects.toThrow(NotFoundException);
    await service.recordPayout(organizer.id, ajoId, 2, { amountKobo: 30_000, method: 'TRANSFER', reference: 'private-payout' }, randomUUID());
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
