import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AjoStaffService {
  constructor(private readonly db: PrismaService, private readonly notifications: NotificationsService) {}

  private async assertStaff(userId: string, tx: Prisma.TransactionClient = this.db) {
    const user = await tx.user.findFirst({
      where: { id: userId, isStaff: true, status: 'ACTIVE', deletedAt: null },
      select: { id: true },
    });
    if (!user) throw new ForbiddenException({ code: 'STAFF_REQUIRED' });
  }

  async reports(userId: string) {
    await this.assertStaff(userId);
    return this.db.report.findMany({
      where: { ajoId: { not: null }, reviewedAt: null },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 100,
      select: { id: true, ajoId: true, reason: true, details: true, createdAt: true, ajo: { select: { status: true } } },
    });
  }

  async review(userId: string, reportId: string, note: string) {
    return this.db.$transaction(async tx => {
      await this.assertStaff(userId, tx);
      const report = await tx.report.findUnique({ where: { id: reportId }, select: { ajoId: true } });
      if (!report?.ajoId) throw new NotFoundException();
      const result = await tx.report.updateMany({
        where: { id: reportId, ajoId: report.ajoId, reviewedAt: null }, data: { reviewedAt: new Date() },
      });
      if (!result.count) throw new ConflictException({ code: 'REPORT_ALREADY_REVIEWED' });
      await tx.ajoStaffAction.create({ data: {
        ajoId: report.ajoId, staffUserId: userId, action: 'REVIEW_REPORT', note: reportId + ' ' + note,
      } });
      return { reviewed: true };
    });
  }

  async close(userId: string, ajoId: string, note: string) {
    return this.db.$transaction(async tx => {
      await this.assertStaff(userId, tx);
      await tx.$queryRaw`SELECT "id" FROM "Ajo" WHERE "id" = ${ajoId} FOR UPDATE`;
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      if (!ajo) throw new NotFoundException();
      if (!['SETUP', 'ACTIVE'].includes(ajo.status)) throw new ConflictException({ code: 'AJO_ALREADY_CLOSED' });
      const now = new Date();
      await tx.ajo.update({ where: { id: ajoId }, data: { status: 'CANCELLED', endedAt: now, closedByStaffAt: now } });
      await tx.ajoMember.updateMany({ where: { ajoId }, data: { numberDeadline: null } });
      await tx.ajoStaffAction.create({ data: { ajoId, staffUserId: userId, action: 'CLOSE', note } });
      const event = await tx.activityEvent.create({ data: {
        ajoId, action: 'AJO_CLOSED_BY_STAFF', before: { status: ajo.status }, after: { status: 'CANCELLED' },
      } });
      await this.notifications.enqueueAjoEvent(tx, event.id, ajoId, 'AJO_CANCELLED');
      return { closed: true };
    });
  }

  async restrict(userId: string, ajoId: string, note: string) {
    return this.db.$transaction(async tx => {
      await this.assertStaff(userId, tx);
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      if (!ajo) throw new NotFoundException();
      const result = await tx.user.updateMany({
        where: { id: ajo.organizerId, ajoRestrictedAt: null }, data: { ajoRestrictedAt: new Date() },
      });
      if (!result.count) throw new ConflictException({ code: 'AJO_ORGANIZER_RESTRICTED' });
      await tx.ajoStaffAction.create({ data: { ajoId, staffUserId: userId, action: 'RESTRICT_ORGANIZER', note } });
      return { restricted: true };
    });
  }

  async addNote(userId: string, ajoId: string, note: string) {
    return this.db.$transaction(async tx => {
      await this.assertStaff(userId, tx);
      if (!await tx.ajo.findUnique({ where: { id: ajoId }, select: { id: true } })) throw new NotFoundException();
      return tx.ajoStaffAction.create({ data: { ajoId, staffUserId: userId, action: 'NOTE', note } });
    });
  }
}
