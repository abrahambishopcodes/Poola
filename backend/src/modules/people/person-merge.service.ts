import { ConflictException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';

@Injectable()
export class PersonMergeService {
  /** Attach a phone-owned person to a user, merging records if both exist. */
  async attachPhonePerson(
    tx: Prisma.TransactionClient,
    userId: string,
    phone: string,
    pendingUserId = userId,
  ) {
    const [phonePerson, userPerson, pendingPerson] = await Promise.all([
      tx.person.findUnique({ where: { phoneE164: phone } }),
      tx.person.findUnique({ where: { userId } }),
      tx.person.findUnique({ where: { userId: pendingUserId } }),
    ]);

    if (phonePerson?.userId && phonePerson.userId !== userId) {
      throw new ConflictException({ code: 'USER_PHONE_PERSON_CONFLICT' });
    }

    const canonical = userPerson ?? phonePerson ?? pendingPerson;
    if (!canonical) {
      await tx.person.create({ data: { userId } });
      return;
    }

    const candidates = new Map(
      [pendingPerson, phonePerson]
        .filter((person) => person !== null)
        .map((person) => [person.id, person]),
    );
    for (const candidate of candidates.values()) {
      if (candidate && candidate.id !== canonical.id) {
        await this.merge(tx, candidate.id, canonical.id);
      }
    }
    await tx.person.update({
      where: { id: canonical.id },
      data: { userId, phoneE164: null },
    });
  }

  /** Move all source history to the canonical target without changing amounts. */
  private async merge(
    tx: Prisma.TransactionClient,
    sourceId: string,
    targetId: string,
  ) {
    await this.assertNoUniqueCollisions(tx, sourceId, targetId);
    await this.mergeContacts(tx, sourceId, targetId);

    await Promise.all([
      tx.expenseShare.updateMany({
        where: { personId: sourceId },
        data: { personId: targetId },
      }),
      tx.participant.updateMany({
        where: { personId: sourceId },
        data: { personId: targetId },
      }),
      tx.accessLink.updateMany({
        where: { personId: sourceId },
        data: { personId: targetId },
      }),
      tx.expense.updateMany({
        where: { authorId: sourceId },
        data: { authorId: targetId },
      }),
      tx.expense.updateMany({
        where: { payerId: sourceId },
        data: { payerId: targetId },
      }),
      tx.payment.updateMany({
        where: { fromId: sourceId },
        data: { fromId: targetId },
      }),
      tx.payment.updateMany({
        where: { toId: sourceId },
        data: { toId: targetId },
      }),
      tx.payment.updateMany({
        where: { recordedById: sourceId },
        data: { recordedById: targetId },
      }),
      tx.payment.updateMany({
        where: { decidedById: sourceId },
        data: { decidedById: targetId },
      }),
      tx.ledgerLine.updateMany({
        where: { personId: sourceId },
        data: { personId: targetId },
      }),
      tx.ledgerLine.updateMany({
        where: { counterpartyId: sourceId },
        data: { counterpartyId: targetId },
      }),
      tx.settleUp.updateMany({
        where: { createdById: sourceId },
        data: { createdById: targetId },
      }),
      tx.transfer.updateMany({
        where: { fromId: sourceId },
        data: { fromId: targetId },
      }),
      tx.transfer.updateMany({
        where: { toId: sourceId },
        data: { toId: targetId },
      }),
      tx.activityEvent.updateMany({
        where: { actorId: sourceId },
        data: { actorId: targetId },
      }),
      tx.ajoMember.updateMany({
        where: { personId: sourceId },
        data: { personId: targetId },
      }),
      tx.ajoPayment.updateMany({
        where: { recordedById: sourceId },
        data: { recordedById: targetId },
      }),
    ]);

    await tx.person.delete({ where: { id: sourceId } });
  }

  private async assertNoUniqueCollisions(
    tx: Prisma.TransactionClient,
    sourceId: string,
    targetId: string,
  ) {
    const [shares, participants, ajoMembers, transfers] = await Promise.all([
      tx.expenseShare.findMany({
        where: { personId: sourceId },
        select: { expenseId: true },
      }),
      tx.participant.findMany({
        where: { personId: sourceId },
        select: { groupId: true },
      }),
      tx.ajoMember.findMany({
        where: { personId: sourceId },
        select: { ajoId: true },
      }),
      tx.transfer.findMany({
        where: { OR: [{ fromId: sourceId }, { toId: sourceId }] },
        select: { settleUpId: true, fromId: true, toId: true },
      }),
    ]);

    for (const share of shares) {
      if (
        await tx.expenseShare.findUnique({
          where: {
            expenseId_personId: {
              expenseId: share.expenseId,
              personId: targetId,
            },
          },
          select: { id: true },
        })
      ) {
        throw this.collision('USER_PERSON_EXPENSE_COLLISION');
      }
    }
    for (const participant of participants) {
      if (
        await tx.participant.findUnique({
          where: {
            groupId_personId: {
              groupId: participant.groupId,
              personId: targetId,
            },
          },
          select: { id: true },
        })
      ) {
        throw this.collision('USER_PERSON_GROUP_COLLISION');
      }
    }
    for (const member of ajoMembers) {
      if (
        await tx.ajoMember.findUnique({
          where: {
            ajoId_personId: { ajoId: member.ajoId, personId: targetId },
          },
          select: { id: true },
        })
      ) {
        throw this.collision('USER_PERSON_AJO_COLLISION');
      }
    }
    const normalizedTransfers = new Set<string>();
    for (const transfer of transfers) {
      const fromId = transfer.fromId === sourceId ? targetId : transfer.fromId;
      const toId = transfer.toId === sourceId ? targetId : transfer.toId;
      const normalizedKey = `${transfer.settleUpId}:${fromId}:${toId}`;
      if (
        normalizedTransfers.has(normalizedKey) ||
        fromId === toId ||
        (await tx.transfer.findUnique({
          where: {
            settleUpId_fromId_toId: {
              settleUpId: transfer.settleUpId,
              fromId,
              toId,
            },
          },
          select: { settleUpId: true },
        }))
      ) {
        throw this.collision('USER_PERSON_TRANSFER_COLLISION');
      }
      normalizedTransfers.add(normalizedKey);
    }
  }

  private async mergeContacts(
    tx: Prisma.TransactionClient,
    sourceId: string,
    targetId: string,
  ) {
    const sourceContacts = await tx.contact.findMany({
      where: { personId: sourceId },
    });
    for (const contact of sourceContacts) {
      const duplicate = await tx.contact.findUnique({
        where: {
          ownerId_personId: { ownerId: contact.ownerId, personId: targetId },
        },
      });
      if (duplicate) {
        await tx.contact.update({
          where: { id: duplicate.id },
          data: {
            sharesBank: duplicate.sharesBank || contact.sharesBank,
            lastUsedAt:
              duplicate.lastUsedAt > contact.lastUsedAt
                ? duplicate.lastUsedAt
                : contact.lastUsedAt,
          },
        });
        await tx.contact.delete({ where: { id: contact.id } });
        continue;
      }
      if (contact.phoneE164) {
        const phoneCollision = await tx.contact.findUnique({
          where: {
            ownerId_phoneE164: {
              ownerId: contact.ownerId,
              phoneE164: contact.phoneE164,
            },
          },
          select: { personId: true },
        });
        if (phoneCollision && phoneCollision.personId !== sourceId) {
          throw this.collision('USER_PERSON_CONTACT_COLLISION');
        }
      }
      await tx.contact.update({
        where: { id: contact.id },
        data: { personId: targetId },
      });
    }
  }

  private collision(code: string) {
    return new ConflictException({
      code,
      message:
        'These account histories cannot be merged without a data conflict',
    });
  }
}
