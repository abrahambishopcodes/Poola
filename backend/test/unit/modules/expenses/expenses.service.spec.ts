import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../../../src/modules/prisma/prisma.service.js';
import { ExpensesService } from '../../../../src/modules/expenses/expenses.service.js';
import { calculateShares } from '../../../../src/modules/expenses/expenses.service.js';
import { SplitType } from '../../../../src/generated/prisma/client.js';

const personId = '019a9c2e-0000-7000-8000-000000000001';
const otherPersonId = '019a9c2e-0000-7000-8000-000000000002';

function makePrisma(overrides: Record<string, unknown> = {}) {
  const base = {
    user: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'user-1',
        firstName: 'Ada',
        lastName: null,
        person: {
          id: personId,
          userId: 'user-1',
          phoneE164: null,
        },
      }),
    },
    person: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: personId }),
    },
    contact: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'contact-1', person: {} }),
      update: vi.fn().mockResolvedValue({ id: 'contact-1' }),
    },
    expense: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({
        id: 'exp-1',
        authorId: personId,
        payerId: personId,
      }),
      update: vi.fn().mockResolvedValue({ id: 'exp-1' }),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    expenseShare: {
      create: vi.fn().mockResolvedValue({}),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    ledgerLine: {
      create: vi.fn().mockResolvedValue({}),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    activityEvent: {
      create: vi.fn().mockResolvedValue({}),
    },
    $transaction: vi.fn((callback: (tx: typeof base) => unknown) =>
      callback(base),
    ),
  };
  return { ...base, ...overrides } as unknown as PrismaService;
}

describe('ExpensesService split calculation', () => {
  function calculate(
    totalKobo: number,
    splitType: SplitType,
    payerId: string,
    people: Array<{ personId: string; shareKobo?: number; splitValue?: number }>,
  ) {
    return calculateShares(totalKobo, splitType, payerId, people);
  }

  it('splits equally among 3 people with leftover going to payer', () => {
    const shares = calculate(
      10000, // ₦100.00
      SplitType.EQUAL,
      personId,
      [
        { personId: personId },
        { personId: otherPersonId },
        { personId: '019a9c2e-0000-7000-8000-000000000003' },
      ],
    );
    expect(shares.length).toBe(3);
    const sum = shares.reduce((acc, s) => acc + s.shareKobo, 0);
    expect(sum).toBe(10000);
    // Payer gets the leftover (10000 / 3 = 3333 each, leftover 1 goes to payer)
    const payerShare = shares.find((s) => s.personId === personId);
    expect(payerShare?.shareKobo).toBe(3334);
  });

  it('splits equally when payer is not first in list', () => {
    // 10000 / 3 = 3333 each, leftover 1 goes to the payer (at index 1)
    const shares = calculate(
      10000,
      SplitType.EQUAL,
      otherPersonId,
      [
        { personId: personId },
        { personId: otherPersonId },
        { personId: '019a9c2e-0000-7000-8000-000000000003' },
      ],
    );
    const sum = shares.reduce((acc, s) => acc + s.shareKobo, 0);
    expect(sum).toBe(10000);
    const payerShare = shares.find((s) => s.personId === otherPersonId);
    expect(payerShare?.shareKobo).toBe(3333 + 1); // leftover goes to payer
    const nonPayerShare = shares.find((s) => s.personId === personId);
    expect(nonPayerShare?.shareKobo).toBe(3333);
  });

  it('handles FULL split - payer has zero share, others split equally', () => {
    const shares = calculate(
      10000,
      SplitType.FULL,
      personId,
      [
        { personId: personId },
        { personId: otherPersonId },
        { personId: '019a9c2e-0000-7000-8000-000000000003' },
      ],
    );
    const payerShare = shares.find((s) => s.personId === personId);
    expect(payerShare?.shareKobo).toBe(0);
    const others = shares.filter((s) => s.personId !== personId);
    expect(others.every((s) => s.shareKobo === 5000)).toBe(true);
    const sum = shares.reduce((acc, s) => acc + s.shareKobo, 0);
    expect(sum).toBe(10000);
  });

  it('handles EXACT split with provided shares', () => {
    const shares = calculate(
      10000,
      SplitType.EXACT,
      personId,
      [
        { personId: personId, shareKobo: 5000 },
        { personId: otherPersonId, shareKobo: 3000 },
        { personId: '019a9c2e-0000-7000-8000-000000000003', shareKobo: 2000 },
      ],
    );
    expect(shares.length).toBe(3);
    const sum = shares.reduce((acc, s) => acc + s.shareKobo, 0);
    expect(sum).toBe(10000);
  });

  it('rejects EXACT split when shares do not match total', () => {
    expect(() =>
      calculate(
        10000,
        SplitType.EXACT,
        personId,
        [
          { personId: personId, shareKobo: 4000 },
          { personId: otherPersonId, shareKobo: 4000 },
        ],
      ),
    ).toThrow(BadRequestException);
  });

  it('handles PERCENTAGE split', () => {
    const shares = calculate(
      10000,
      SplitType.PERCENTAGE,
      personId,
      [
        { personId: personId, splitValue: 5000 }, // 50%
        { personId: otherPersonId, splitValue: 3000 }, // 30%
        { personId: '019a9c2e-0000-7000-8000-000000000003', splitValue: 2000 }, // 20%
      ],
    );
    const sum = shares.reduce((acc, s) => acc + s.shareKobo, 0);
    expect(sum).toBe(10000);
    expect(shares.find((s) => s.personId === personId)?.shareKobo).toBe(5000);
  });

  it('handles SHARES split with leftover to payer', () => {
    const shares = calculate(
      10000,
      SplitType.SHARES,
      personId,
      [
        { personId: personId, splitValue: 1 },
        { personId: otherPersonId, splitValue: 2 },
        { personId: '019a9c2e-0000-7000-8000-000000000003', splitValue: 2 },
      ],
    );
    const sum = shares.reduce((acc, s) => acc + s.shareKobo, 0);
    expect(sum).toBe(10000);
    // 10000/5 = 2000 each unit. Payer: 2000, others: 4000 each. Total = 10000 exactly, no leftover.
    expect(shares.find((s) => s.personId === personId)?.shareKobo).toBe(2000);
  });
});

describe('ExpensesService validation', () => {
  it('createExpense rejects when creator is neither payer nor has a share', async () => {
    const prisma = makePrisma({
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'user-1',
          firstName: 'Ada',
          person: { id: personId },
        }),
      },
    });
    const service = new ExpensesService(prisma as unknown as PrismaService);

    await expect(
      service.createExpense('user-1', {
        name: 'Lunch',
        totalKobo: 5000,
        splitType: SplitType.EQUAL,
        payerId: otherPersonId,
        shares: [
          { personId: otherPersonId, shareKobo: 5000 },
          { personId: '019a9c2e-0000-7000-8000-000000000003', shareKobo: 0 },
        ],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('getExpense throws NotFound when expense does not exist', async () => {
    const prisma = makePrisma({
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'user-1',
          person: { id: personId },
        }),
      },
      expense: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    });
    const service = new ExpensesService(prisma as unknown as PrismaService);

    await expect(service.getExpense('exp-missing', 'user-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updateExpense throws when user is not the creator', async () => {
    const prisma = makePrisma({
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'user-1',
          person: { id: personId },
        }),
      },
      expense: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'exp-1',
          authorId: 'other-person-id',
          deletedAt: null,
        }),
      },
    });
    const service = new ExpensesService(prisma as unknown as PrismaService);

    await expect(
      service.updateExpense('exp-1', 'user-1', { name: 'New Name' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('deleteExpense soft-deletes the expense', async () => {
    const prisma = makePrisma({
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'user-1',
          person: { id: personId },
        }),
      },
      expense: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'exp-1',
          authorId: personId,
          deletedAt: null,
        }),
        update: vi.fn().mockResolvedValue({ id: 'exp-1', deletedAt: new Date() }),
      },
    });
    const service = new ExpensesService(prisma as unknown as PrismaService);

    const result = await service.deleteExpense('exp-1', 'user-1');
    const updateCalls = prisma.expense.update.mock.calls;
    expect(updateCalls[0][0]).toEqual({
      where: { id: 'exp-1' },
      data: { deletedAt: expect.any(Date) },
    });
    expect(result.deletedAt).toBeDefined();
  });
});
