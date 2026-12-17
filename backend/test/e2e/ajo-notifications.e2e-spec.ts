import { UnauthorizedException } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { randomUUID, randomInt } from 'node:crypto';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { AuthService } from '../../src/modules/auth/auth.service.js';
import { NotificationsService } from '../../src/modules/notifications/notifications.service.js';
import type { PrismaService } from '../../src/modules/prisma/prisma.service.js';

const databaseUrl = process.env.AJO_TEST_DATABASE_URL;
const run = databaseUrl ? describe : describe.skip;

run('Session-bound Ajo pushes', () => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
  const prisma = db as unknown as PrismaService;
  const notifications = new NotificationsService(prisma);
  const auth = new AuthService(prisma, {} as never, {} as never, {} as never, { set: vi.fn() } as never);
  const userIds: string[] = [];
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const at = (utc: string) => new Date(tomorrow + 'T' + utc + ':00Z');
  const send = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', send.mockReset());
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    await db.authAuditLog.deleteMany({ where: { userId: { in: userIds } } });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    userIds.length = 0;
  });
  afterAll(async () => { await db.$disconnect(); });

  async function user() {
    const row = await db.user.create({ data: { status: 'ACTIVE', firstName: 'Push', lastName: 'Test', phoneE164: '+234805' + randomInt(1000000, 9999999), phoneVerifiedAt: new Date() } });
    userIds.push(row.id);
    return row.id;
  }

  function session(userId: string, tokenFamilyId: string = randomUUID()) {
    const end = new Date(Date.now() + 7 * 86_400_000);
    return db.session.create({ data: {
      userId, tokenFamilyId, refreshTokenHash: randomUUID(), expiresAt: end, absoluteExpiryAt: end,
    } });
  }

  function notice(userId: string, deliverAfter: Date) {
    return db.notification.create({ data: {
      userId, type: 'AJO_CHANGED', dedupeKey: randomUUID(), data: { action: 'AJO_CHANGED' }, deliverAfter,
    } });
  }

  it('follows token rotation, rejects stale registrations and scopes revocation to the correct owner', async () => {
    const first = await user();
    const second = await user();
    const phone = await session(first);
    const tablet = await session(first);
    const other = await session(second);
    const token = randomUUID();
    const device = await notifications.registerDevice(first, phone.id, token, 'IOS');
    const read = () => db.pushDevice.findUniqueOrThrow({ where: { id: device.id } });
    await notifications.registerDevice(first, tablet.id, randomUUID(), 'ANDROID');
    await expect(notifications.registerDevice(second, phone.id, token, 'IOS')).rejects.toThrow(UnauthorizedException);
    const rotated = await session(first, phone.tokenFamilyId);
    await db.session.update({ where: { id: phone.id }, data: { rotatedAt: new Date(), replacedById: rotated.id } });
    expect(await read()).toMatchObject({ sessionId: rotated.id, disabledAt: null });
    await auth.logout(first, phone.id);
    expect((await read()).disabledAt).not.toBeNull();
    await expect(notifications.registerDevice(first, rotated.id, token, 'IOS')).rejects.toThrow(UnauthorizedException);
    expect(await db.pushDevice.count({ where: { userId: first, disabledAt: null } })).toBe(1);
    await notifications.registerDevice(second, other.id, token, 'IOS');
    await notifications.removeDevice(first, phone.id, token);
    await auth.revokeSession(first, tablet.id);
    expect(await db.pushDevice.count({ where: { userId: first, disabledAt: null } })).toBe(0);
    expect(await read()).toMatchObject({ userId: second, sessionId: other.id, disabledAt: null });
    await auth.logoutAll(second);
    expect((await read()).disabledAt).not.toBeNull();
  }, 30_000);

  it('claims once, retries only failed devices at 8am WAT, then handles invalid receipts', async () => {
    const owner = await user();
    const good = randomUUID();
    const flaky = randomUUID();
    await notifications.registerDevice(owner, (await session(owner)).id, good, 'IOS');
    await notifications.registerDevice(owner, (await session(owner)).id, flaky, 'ANDROID');
    const item = await notice(owner, at('19:59'));
    const targets: string[] = [];
    send.mockImplementation(async (_, options) => {
      if (typeof options?.body !== 'string') throw new Error('Expected JSON payload');
      const body = JSON.parse(options.body) as { to: string };
      targets.push(body.to);
      if (body.to === flaky && targets.filter(t => t === flaky).length === 1) return new Response(null, { status: 503 });
      return Response.json({ data: { status: 'ok', id: body.to } });
    });
    await Promise.all([notifications.dispatch(at('19:59')), notifications.dispatch(at('19:59'))]);
    expect(targets).toHaveLength(2);
    const release = new Date(at('07:00').getTime() + 86_400_000);
    const read = () => db.notification.findUniqueOrThrow({ where: { id: item.id } });
    expect(await read()).toMatchObject({ attempts: 1, deliverAfter: release, sentAt: null });
    await notifications.dispatch(new Date(release.getTime() - 1));
    expect(targets).toHaveLength(2);
    await notifications.dispatch(release);
    expect(targets.filter(t => t === good)).toHaveLength(1);
    expect(targets.filter(t => t === flaky)).toHaveLength(2);
    expect((await read()).sentAt).toEqual(release);
    send.mockResolvedValue(Response.json({ data: {
      [good]: { status: 'ok' }, [flaky]: { status: 'error', details: { error: 'DeviceNotRegistered' } },
    } }));
    await notifications.checkReceipts(new Date(release.getTime() + 900_000));
    expect((await db.pushDevice.findUniqueOrThrow({ where: { token: flaky } })).disabledAt).not.toBeNull();
    expect(await db.pushDevice.count({ where: { userId: owner, disabledAt: null } })).toBe(1);
  }, 30_000);

  it('keeps muted notices in the inbox and stops retries after five failures', async () => {
    const owner = await user();
    await notifications.registerDevice(owner, (await session(owner)).id, randomUUID(), 'IOS');
    await expect(notifications.updateSettings(owner, ['ACCOUNT_CHANGED'])).rejects.toThrow();
    await notifications.updateSettings(owner, ['AJO_CHANGED']);
    await notice(owner, at('07:00'));
    await notifications.dispatch(at('07:00'));
    expect(send).not.toHaveBeenCalled();
    expect(await notifications.list(owner)).toHaveLength(1);
    await notifications.updateSettings(owner, []);
    const item = await notice(owner, at('07:00'));
    send.mockRejectedValue(new Error('offline'));
    for (let i = 0; i < 6; i++) {
      await notifications.dispatch(new Date(at('07:00').getTime() + i * 300_000));
    }
    expect(send).toHaveBeenCalledTimes(5);
    expect((await db.notification.findUniqueOrThrow({ where: { id: item.id } })).attempts).toBe(5);
  }, 30_000);
});
