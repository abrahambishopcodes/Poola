import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AjoStaffService {
  constructor(private readonly db: PrismaService) {}

  private async assertStaff(userId: string) {
    const user = await this.db.user.findUnique({ where: { id: userId }, select: { isStaff: true } });
    if (!user?.isStaff) throw new ForbiddenException({ code: 'STAFF_REQUIRED' });
  }

  async reports(userId: string) {
    await this.assertStaff(userId);
    return this.db.report.findMany({ where: { ajoId: { not: null }, reviewedAt: null }, orderBy: { createdAt: 'asc' }, take: 100 });
  }

  async close(userId: string, ajoId: string, note: string) {
    await this.assertStaff(userId);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Ajo" WHERE "id" = ${ajoId} FOR UPDATE`;
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      if (!ajo) throw new NotFoundException();
      if (ajo.status !== 'CANCELLED' && ajo.status !== 'COMPLETED') await tx.ajo.update({ where: { id: ajoId }, data: { status: 'CANCELLED', endedAt: new Date(), closedByStaffAt: new Date() } });
      await tx.ajoStaffAction.create({ data: { ajoId, staffUserId: userId, action: 'CLOSE', note } });
      await tx.report.updateMany({ where: { ajoId, reviewedAt: null }, data: { reviewedAt: new Date() } });
      return { closed: true };
    });
  }

  async restrict(userId: string, ajoId: string, note: string) {
    await this.assertStaff(userId);
    return this.db.$transaction(async (tx) => {
      const ajo = await tx.ajo.findUnique({ where: { id: ajoId } });
      if (!ajo) throw new NotFoundException();
      await tx.user.update({ where: { id: ajo.organizerId }, data: { ajoRestrictedAt: new Date() } });
      await tx.ajoStaffAction.create({ data: { ajoId, staffUserId: userId, action: 'RESTRICT_ORGANIZER', note } });
      return { restricted: true };
    });
  }

  async addNote(userId: string, ajoId: string, note: string) {
    await this.assertStaff(userId);
    if (!await this.db.ajo.findUnique({ where: { id: ajoId }, select: { id: true } })) throw new NotFoundException();
    return this.db.ajoStaffAction.create({ data: { ajoId, staffUserId: userId, action: 'NOTE', note } });
  }
}
