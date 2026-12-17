import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Person } from '../../generated/prisma/client.js';
import { SplitType } from '../../generated/prisma/client.js';
import type {
  CreateExpenseRequest,
  UpdateExpenseRequest,
  ContactRequest,
} from './expenses.schemas.js';

const MIN_PEOPLE = 2;
const MAX_PEOPLE = 50;

/**
 * Server-side split calculation, authoritative per docs/bills-spec.md §7:
 * 1. Round each share down to a whole kobo.
 * 2. Give all leftover kobo to the payer if they have a share, otherwise to the first person in saved order.
 * 3. The shares must equal the total.
 * 4. Only the payer can have a zero share.
 */
export function calculateShares(
  totalKobo: number,
  splitType: SplitType,
  payerId: string,
  people: Array<{ personId: string; shareKobo?: number; splitValue?: number }>,
): Array<{ personId: string; shareKobo: number }> {
  const count = people.length;
  if (count === 0 || totalKobo <= 0) return [];

  // EXACT: client provides exact shareKobo for each person
  if (splitType === SplitType.EXACT) {
    const shares = people.map((p) => ({
      personId: p.personId,
      shareKobo: p.shareKobo ?? 0,
    }));
    const sum = shares.reduce((acc, s) => acc + s.shareKobo, 0);
    if (sum !== totalKobo) {
      throw new BadRequestException('Exact shares must add up to the total amount');
    }
    return shares;
  }

  // FULL: payer has zero share, everyone else splits the total equally among themselves
  if (splitType === SplitType.FULL) {
    const nonPayers = people.filter((p) => p.personId !== payerId);
    if (nonPayers.length === 0) {
      return people.map((p) => ({ personId: p.personId, shareKobo: 0 }));
    }
    const base = Math.floor(totalKobo / nonPayers.length);
    const shares = people.map((p) => {
      if (p.personId === payerId) return { personId: p.personId, shareKobo: 0 };
      return { personId: p.personId, shareKobo: base };
    });
    const allocated = shares.reduce((acc, s) => acc + s.shareKobo, 0);
    const leftover = totalKobo - allocated;
    if (leftover > 0) {
      const firstNonPayerIdx = shares.findIndex((s) => s.personId !== payerId);
      if (firstNonPayerIdx >= 0) {
        shares[firstNonPayerIdx].shareKobo += leftover;
      }
    }
    return shares;
  }

  // EQUAL, PERCENTAGE, SHARES: calculate proportionally
  let rawValues: number[];
  if (splitType === SplitType.EQUAL) {
    rawValues = people.map(() => 1);
  } else if (splitType === SplitType.PERCENTAGE) {
    rawValues = people.map((p) => p.splitValue ?? 0);
  } else {
    // SHARES
    rawValues = people.map((p) => p.splitValue ?? 1);
  }

  const totalUnits = rawValues.reduce((acc, v) => acc + v, 0);
  if (totalUnits <= 0) {
    return people.map((p) => ({ personId: p.personId, shareKobo: 0 }));
  }

  const shares = people.map((p, idx) => ({
    personId: p.personId,
    shareKobo: Math.floor((totalKobo * rawValues[idx]) / totalUnits),
  }));

  const allocated = shares.reduce((acc, s) => acc + s.shareKobo, 0);
  const leftover = totalKobo - allocated;
  if (leftover > 0) {
    // Give leftover to the payer if they have a non-zero share (or equally), otherwise first person
    const payerIdx = shares.findIndex(
      (_s, _i) => _s.personId === payerId && (_s.shareKobo > 0 || splitType === SplitType.EQUAL),
    );
    const fallbackIdx = shares.findIndex(
      (_, i) => shares[i].shareKobo > 0 || splitType === SplitType.EQUAL,
    );
    const targetIdx =
      payerIdx >= 0 ? payerIdx : fallbackIdx >= 0 ? fallbackIdx : 0;
    shares[targetIdx].shareKobo += leftover;
  }

  return shares;
}

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async getCurrentUserPerson(userId: string): Promise<Person> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { person: true },
    });
    if (!user || !user.person) {
      throw new NotFoundException({
        code: 'EXPENSE_PERSON_NOT_FOUND',
        message: 'No person record found for this user. Complete onboarding first.',
      });
    }
    return user.person;
  }

  async createContact(userId: string, input: ContactRequest) {
    // Look up or create a Person by phone if provided
    let person: Person | null = null;
    if (input.phoneE164) {
      person = await this.prisma.person.findUnique({
        where: { phoneE164: input.phoneE164 },
      });
    }

    if (!person) {
      person = await this.prisma.person.create({
        data: {},
      });
    }

    // Create or update the contact for this user
    const existingContact = await this.prisma.contact.findFirst({
      where: { ownerId: userId, personId: person.id },
    });

    if (existingContact) {
      await this.prisma.contact.update({
        where: { id: existingContact.id },
        data: { displayName: input.displayName },
      });
      return existingContact;
    }

    return this.prisma.contact.create({
      data: {
        ownerId: userId,
        personId: person.id,
        displayName: input.displayName,
        phoneE164: input.phoneE164 ?? null,
      },
      include: { person: true },
    });
  }

  async listContacts(userId: string, limit: number, cursor?: string) {
    return this.prisma.contact.findMany({
      where: { ownerId: userId },
      include: { person: true },
      take: limit + 1,
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  async createExpense(userId: string, input: CreateExpenseRequest) {
    const creator = await this.getCurrentUserPerson(userId);

    // Validate people count
    if (input.shares.length < MIN_PEOPLE || input.shares.length > MAX_PEOPLE) {
      throw new BadRequestException({
        code: 'EXPENSE_INVALID_PEOPLE_COUNT',
        message: `An expense needs between ${MIN_PEOPLE} and ${MAX_PEOPLE} people.`,
      });
    }

    // Deduplicate people
    const personIds = input.shares.map((s) => s.personId);
    const uniqueIds = new Set(personIds);
    if (uniqueIds.size !== personIds.length) {
      throw new BadRequestException({
        code: 'EXPENSE_DUPLICATE_PERSON',
        message: 'Each person can only appear once on an expense.',
      });
    }

    // Validate payer
    const payerId = input.payerId ?? creator.id;
    const payerInShares = input.shares.some((s) => s.personId === payerId);
    if (!payerInShares) {
      throw new BadRequestException({
        code: 'EXPENSE_PAYER_NOT_IN_PEOPLE',
        message: 'The payer must be one of the people on the expense.',
      });
    }

    // Creator must be the payer or have a share
    const creatorHasShare = input.shares.some((s) => s.personId === creator.id);
    if (payerId !== creator.id && !creatorHasShare) {
      throw new BadRequestException({
        code: 'EXPENSE_CREATOR_NOT_INVOLVED',
        message: 'You must be the payer or have a share on this expense.',
      });
    }

    // Calculate shares server-side (authoritative)
    const calculated = calculateShares(
      input.totalKobo,
      input.splitType,
      payerId,
      input.shares.map((s) => ({
        personId: s.personId,
        shareKobo: s.shareKobo,
        splitValue: s.splitValue,
      })),
    );

    // Only the payer can have a zero share
    for (const share of calculated) {
      if (share.shareKobo === 0 && share.personId !== payerId) {
        throw new BadRequestException({
          code: 'EXPENSE_INVALID_ZERO_SHARE',
          message: 'Only the payer can have a zero share.',
        });
      }
    }

    // Verify shares sum to total
    const sum = calculated.reduce((acc, s) => acc + BigInt(s.shareKobo), 0n);
    if (sum !== BigInt(input.totalKobo)) {
      throw new BadRequestException({
        code: 'EXPENSE_SHARES_DO_NOT_MATCH_TOTAL',
        message: 'Shares must add up to the total amount.',
      });
    }

    return await this.prisma.$transaction(async (tx) => {
      const occurredAt =
        input.occurredAt && new Date(input.occurredAt) <= new Date()
          ? new Date(input.occurredAt)
          : new Date();

      const expense = await tx.expense.create({
        data: {
          authorId: creator.id,
          payerId,
          totalKobo: BigInt(input.totalKobo),
          splitType: input.splitType,
          name: input.name,
          category: input.category,
          occurredAt,
        },
      });

      // Create shares and collect ledger entries
      const batchId = crypto.randomUUID();
      const ledgerLines: Array<{
        personId: string;
        counterpartyId: string;
        amountKobo: bigint;
        expenseId: string;
      }> = [];

      for (let i = 0; i < calculated.length; i++) {
        const share = calculated[i];
        const inputShare = input.shares.find((s) => s.personId === share.personId);

        await tx.expenseShare.create({
          data: {
            expenseId: expense.id,
            personId: share.personId,
            displayName:
              inputShare?.displayName ??
              (share.personId === creator.id ? 'You' : 'Person'),
            position: i,
            shareKobo: BigInt(share.shareKobo),
            splitValue: inputShare?.splitValue ?? null,
          },
        });

        // Ledger: non-payers owe the payer their share. Payer's own share needs no lines.
        if (share.personId !== payerId && share.shareKobo > 0) {
          ledgerLines.push({
            personId: share.personId,
            counterpartyId: payerId,
            amountKobo: -BigInt(share.shareKobo), // owes
            expenseId: expense.id,
          });
          ledgerLines.push({
            personId: payerId,
            counterpartyId: share.personId,
            amountKobo: BigInt(share.shareKobo), // is owed
            expenseId: expense.id,
          });
        }
      }

      // Create ledger lines
      for (const line of ledgerLines) {
        await tx.ledgerLine.create({
          data: {
            batchId,
            personId: line.personId,
            counterpartyId: line.counterpartyId,
            amountKobo: line.amountKobo,
            expenseId: line.expenseId,
          },
        });
      }

      // Activity event
      await tx.activityEvent.create({
        data: {
          expenseId: expense.id,
          actorId: creator.id,
          action: 'EXPENSE_CREATED',
          after: JSON.stringify({
            expenseId: expense.id,
            name: expense.name,
            totalKobo: expense.totalKobo,
          }),
        },
      });

      return tx.expense.findUnique({
        where: { id: expense.id },
        include: {
          shares: { include: { person: true }, orderBy: { position: 'asc' } },
          payer: true,
          author: true,
        },
      });
    });
  }

  async getExpense(expenseId: string, userId: string) {
    const creator = await this.getCurrentUserPerson(userId);

    const expense = await this.prisma.expense.findUnique({
      where: { id: expenseId },
      include: {
        shares: { include: { person: true }, orderBy: { position: 'asc' } },
        payer: true,
        author: true,
        group: true,
      },
    });

    if (!expense || expense.deletedAt !== null) {
      throw new NotFoundException({
        code: 'EXPENSE_NOT_FOUND',
        message: 'Expense not found.',
      });
    }

    // Access check: user must be on the expense (author, payer, or share holder)
    const isInvolved =
      expense.authorId === creator.id ||
      expense.payerId === creator.id ||
      expense.shares.some((s) => s.personId === creator.id);

    if (!isInvolved) {
      throw new NotFoundException({
        code: 'EXPENSE_NOT_FOUND',
        message: 'Expense not found.',
      });
    }

    return expense;
  }

  async updateExpense(expenseId: string, userId: string, input: UpdateExpenseRequest) {
    const creator = await this.getCurrentUserPerson(userId);

    const existing = await this.prisma.expense.findUnique({
      where: { id: expenseId },
      include: { shares: true },
    });

    if (!existing || existing.deletedAt !== null) {
      throw new NotFoundException({
        code: 'EXPENSE_NOT_FOUND',
        message: 'Expense not found.',
      });
    }

    // Only the creator can edit
    if (existing.authorId !== creator.id) {
      throw new BadRequestException({
        code: 'EXPENSE_NOT_CREATOR',
        message: 'Only the creator can edit this expense.',
      });
    }

    return await this.prisma.$transaction(async (tx) => {
      const updateData: Record<string, unknown> = {};
      if (input.name !== undefined) updateData.name = input.name;
      if (input.totalKobo !== undefined)
        updateData.totalKobo = BigInt(input.totalKobo);
      if (input.category !== undefined) updateData.category = input.category;
      if (input.occurredAt !== undefined)
        updateData.occurredAt = new Date(input.occurredAt);
      if (input.payerId !== undefined) updateData.payerId = input.payerId;
      if (input.splitType !== undefined) updateData.splitType = input.splitType;

      const expense = await tx.expense.update({
        where: { id: expenseId },
        data: updateData,
      });

      // If shares are being updated, replace them
      if (input.shares !== undefined) {
        if (input.shares.length < MIN_PEOPLE || input.shares.length > MAX_PEOPLE) {
          throw new BadRequestException({
            code: 'EXPENSE_INVALID_PEOPLE_COUNT',
            message: `An expense needs between ${MIN_PEOPLE} and ${MAX_PEOPLE} people.`,
          });
        }

        const personIds = input.shares.map((s) => s.personId);
        const uniqueIds = new Set(personIds);
        if (uniqueIds.size !== personIds.length) {
          throw new BadRequestException({
            code: 'EXPENSE_DUPLICATE_PERSON',
            message: 'Each person can only appear once on an expense.',
          });
        }

        const payerId = input.payerId ?? existing.payerId;
        const payerInShares = input.shares.some((s) => s.personId === payerId);
        if (!payerInShares) {
          throw new BadRequestException({
            code: 'EXPENSE_PAYER_NOT_IN_PEOPLE',
            message: 'The payer must be one of the people on the expense.',
          });
        }

        const creatorHasShare = input.shares.some((s) => s.personId === creator.id);
        if (payerId !== creator.id && !creatorHasShare) {
          throw new BadRequestException({
            code: 'EXPENSE_CREATOR_NOT_INVOLVED',
            message: 'You must be the payer or have a share on this expense.',
          });
        }

        const calculated = calculateShares(
          Number(updateData.totalKobo ?? existing.totalKobo),
          input.splitType ?? existing.splitType,
          payerId,
          input.shares.map((s) => ({
            personId: s.personId,
            shareKobo: s.shareKobo,
            splitValue: s.splitValue,
          })),
        );

        for (const share of calculated) {
          if (share.shareKobo === 0 && share.personId !== payerId) {
            throw new BadRequestException({
              code: 'EXPENSE_INVALID_ZERO_SHARE',
              message: 'Only the payer can have a zero share.',
            });
          }
        }

        const sum = calculated.reduce((acc, s) => acc + BigInt(s.shareKobo), 0n);
        if (sum !== BigInt(Number(updateData.totalKobo ?? existing.totalKobo))) {
          throw new BadRequestException({
            code: 'EXPENSE_SHARES_DO_NOT_MATCH_TOTAL',
            message: 'Shares must add up to the total amount.',
          });
        }

        // Delete old shares and ledger lines
        await tx.expenseShare.deleteMany({ where: { expenseId } });
        await tx.ledgerLine.deleteMany({ where: { expenseId } });

        // Create new shares and ledger lines
        const batchId = crypto.randomUUID();
        const ledgerLines: Array<{
          personId: string;
          counterpartyId: string;
          amountKobo: bigint;
        }> = [];

        for (let i = 0; i < calculated.length; i++) {
          const share = calculated[i];
          const inputShare = input.shares.find((s) => s.personId === share.personId);

          await tx.expenseShare.create({
            data: {
              expenseId,
              personId: share.personId,
              displayName: inputShare?.displayName ?? 'Person',
              position: i,
              shareKobo: BigInt(share.shareKobo),
              splitValue: inputShare?.splitValue ?? null,
            },
          });

          if (share.personId !== payerId && share.shareKobo > 0) {
            ledgerLines.push({
              personId: share.personId,
              counterpartyId: payerId,
              amountKobo: -BigInt(share.shareKobo),
            });
            ledgerLines.push({
              personId: payerId,
              counterpartyId: share.personId,
              amountKobo: BigInt(share.shareKobo),
            });
          }
        }

        for (const line of ledgerLines) {
          await tx.ledgerLine.create({
            data: {
              batchId,
              personId: line.personId,
              counterpartyId: line.counterpartyId,
              amountKobo: line.amountKobo,
              expenseId,
            },
          });
        }
      }

      // Activity event
      await tx.activityEvent.create({
        data: {
          expenseId,
          actorId: creator.id,
          action: 'EXPENSE_EDITED',
          after: JSON.stringify({
            expenseId,
            name: expense.name,
            totalKobo: expense.totalKobo,
          }),
        },
      });

      return tx.expense.findUnique({
        where: { id: expenseId },
        include: {
          shares: { include: { person: true }, orderBy: { position: 'asc' } },
          payer: true,
          author: true,
        },
      });
    });
  }

  async deleteExpense(expenseId: string, userId: string) {
    const creator = await this.getCurrentUserPerson(userId);

    const existing = await this.prisma.expense.findUnique({
      where: { id: expenseId },
    });

    if (!existing || existing.deletedAt !== null) {
      throw new NotFoundException({
        code: 'EXPENSE_NOT_FOUND',
        message: 'Expense not found.',
      });
    }

    if (existing.authorId !== creator.id) {
      throw new BadRequestException({
        code: 'EXPENSE_NOT_CREATOR',
        message: 'Only the creator can delete this expense.',
      });
    }

    return this.prisma.expense.update({
      where: { id: expenseId },
      data: { deletedAt: new Date() },
    });
  }

  async getExpenseHistory(expenseId: string, userId: string) {
    const creator = await this.getCurrentUserPerson(userId);

    const expense = await this.prisma.expense.findUnique({
      where: { id: expenseId },
    });

    if (!expense || expense.deletedAt !== null) {
      throw new NotFoundException({
        code: 'EXPENSE_NOT_FOUND',
        message: 'Expense not found.',
      });
    }

    const isInvolved =
      expense.authorId === creator.id ||
      expense.payerId === creator.id ||
      (await this.prisma.expenseShare.findFirst({
        where: { expenseId, personId: creator.id },
      })) !== null;

    if (!isInvolved) {
      throw new NotFoundException({
        code: 'EXPENSE_NOT_FOUND',
        message: 'Expense not found.',
      });
    }

    return this.prisma.activityEvent.findMany({
      where: { expenseId },
      include: { actor: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
