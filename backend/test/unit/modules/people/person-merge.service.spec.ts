import { describe, expect, it, vi } from 'vitest';
import { PersonMergeService } from '../../../../src/modules/people/person-merge.service.js';

describe('PersonMergeService', () => {
  it('refuses to combine two people who both appear on one expense', async () => {
    const tx = {
      person: {
        findUnique: vi.fn(({ where }: { where: Record<string, string> }) => {
          if (where.userId === 'established-user') {
            return Promise.resolve({ id: 'established-person', userId: 'established-user' });
          }
          if (where.userId === 'pending-user') {
            return Promise.resolve({ id: 'pending-person', userId: 'pending-user' });
          }
          return Promise.resolve(null);
        }),
      },
      expenseShare: {
        findMany: vi.fn().mockResolvedValue([{ expenseId: 'expense-1' }]),
        findUnique: vi.fn().mockResolvedValue({ id: 'existing-share' }),
      },
      participant: { findMany: vi.fn().mockResolvedValue([]) },
      ajoMember: { findMany: vi.fn().mockResolvedValue([]) },
      transfer: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const merge = new PersonMergeService();

    await expect(
      merge.attachPhonePerson(
        tx as never,
        'established-user',
        '+2348012345678',
        'pending-user',
      ),
    ).rejects.toMatchObject({
      response: { code: 'USER_PERSON_EXPENSE_COLLISION' },
    });
    expect(tx.expenseShare.findUnique).toHaveBeenCalledOnce();
  });
});
