import { useSyncExternalStore } from 'react';

export type SplitMode = 'equally' | 'percentage' | 'shares' | 'unequally';

export type ExpenseCategory =
  | 'FOOD'
  | 'FUN'
  | 'TRANSPORT'
  | 'GROCERIES'
  | 'DATA'
  | 'RENT'
  | 'UTILITIES'
  | 'OTHER';

export const EXPENSE_CATEGORIES: readonly { value: ExpenseCategory; label: string }[] = [
  { value: 'FOOD', label: 'Food' },
  { value: 'FUN', label: 'Fun' },
  { value: 'TRANSPORT', label: 'Transport' },
  { value: 'GROCERIES', label: 'Groceries' },
  { value: 'DATA', label: 'Data' },
  { value: 'UTILITIES', label: 'Bills' },
  { value: 'RENT', label: 'Rent' },
  { value: 'OTHER', label: 'Others' },
] as const;

export type Person = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
};

export type ExpensePayer = {
  personId: string;
  amountKobo: number;
};

export type ExpenseShare = {
  personId: string;
  amountKobo: number;
};

export type ExpenseRecord = {
  id: string;
  description: string;
  category: ExpenseCategory;
  totalKobo: number;
  occurredAt: Date;
  splitMode: SplitMode;
  payers: ExpensePayer[];
  shares: ExpenseShare[];
  groupId?: string;
  groupName?: string;
  /** Person IDs whose share with 'you' on this expense has been marked settled/paid. */
  settledPersonIds: string[];
};

export type PersonExpenseEntry = {
  expense: ExpenseRecord;
  /**
   * Positive: this person owed you on this expense.
   * Negative: you owed this person on this expense.
   * Zero: both of you were on the expense, but no debt between you two.
   */
  deltaKobo: number;
  settled: boolean;
  payerSummary: string;
  splitSummary: string;
};

export type PersonBalanceSummary = {
  person: Person;
  /** Positive = person owes you; Negative = you owe person; 0 = settled. */
  netKobo: number;
  expenseCount: number;
  unpaidCount: number;
  lastActivityAt: Date;
  latestDescription: string;
  entries: PersonExpenseEntry[];
};

type StoreState = {
  people: Person[];
  expenses: ExpenseRecord[];
};

const INITIAL_PEOPLE: Person[] = [{ id: 'you', name: 'You' }];

let state: StoreState = {
  people: INITIAL_PEOPLE,
  expenses: [],
};

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeExpensesStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getExpensesState(): StoreState {
  return state;
}

/**
 * Deterministic kobo split calculator following docs/bills-spec.md §7:
 * 1. Round each share down to a whole kobo.
 * 2. Allocate any leftover kobo to the payer (if in participants) or the first participant.
 */
export function calculateSplitDistribution(params: {
  totalKobo: number;
  participants: string[];
  payers: string[];
  mode: SplitMode;
  rawValues: number[];
  exactKoboValues: number[];
}): number[] {
  const { totalKobo, participants, payers, mode, rawValues, exactKoboValues } = params;
  const count = participants.length;
  if (!count || totalKobo <= 0) return [];

  if (mode === 'unequally') {
    return exactKoboValues;
  }

  let shares: number[] = [];
  if (mode === 'equally') {
    const base = Math.floor(totalKobo / count);
    shares = participants.map(() => base);
  } else if (mode === 'percentage') {
    const totalPct = rawValues.reduce((sum, n) => sum + n, 0);
    if (totalPct <= 0) return participants.map(() => 0);
    shares = rawValues.map((pct) => Math.floor((totalKobo * pct) / 100));
  } else if (mode === 'shares') {
    const totalUnits = rawValues.reduce((sum, n) => sum + n, 0);
    if (totalUnits <= 0) return participants.map(() => 0);
    shares = rawValues.map((units) => Math.floor((totalKobo * units) / totalUnits));
  }

  const allocated = shares.reduce((sum, k) => sum + k, 0);
  const leftover = totalKobo - allocated;
  if (leftover > 0) {
    // Give leftover kobo to the primary payer if they are in the split with a non-zero share, else first non-zero participant.
    const payerIdx = participants.findIndex((id, i) => payers.includes(id) && (shares[i] > 0 || mode === 'equally'));
    const fallbackIdx = participants.findIndex((_, i) => shares[i] > 0 || mode === 'equally');
    const targetIdx = payerIdx >= 0 ? payerIdx : fallbackIdx >= 0 ? fallbackIdx : 0;
    shares[targetIdx] = (shares[targetIdx] ?? 0) + leftover;
  }

  return shares;
}

export function upsertPersonInStore(person: Person): Person {
  const existing = state.people.find(
    (p) =>
      p.id === person.id ||
      (!!person.email && p.email?.toLowerCase() === person.email.toLowerCase()) ||
      (!!person.phone && p.phone === person.phone) ||
      p.name.trim().toLowerCase() === person.name.trim().toLowerCase(),
  );
  if (existing) {
    const updated: Person = {
      ...existing,
      email: existing.email ?? person.email,
      phone: existing.phone ?? person.phone,
    };
    state = {
      ...state,
      people: state.people.map((p) => (p.id === existing.id ? updated : p)),
    };
    emit();
    return updated;
  }
  state = {
    ...state,
    people: [...state.people, person],
  };
  emit();
  return person;
}

export function addExpenseToStore(input: {
  description: string;
  category: ExpenseCategory;
  totalKobo: number;
  occurredAt?: Date;
  splitMode: SplitMode;
  payers: ExpensePayer[];
  shares: ExpenseShare[];
  people: Person[];
  groupId?: string;
  groupName?: string;
}): ExpenseRecord {
  // Ensure all referenced people exist in store
  const mergedPeople = [...state.people];
  for (const person of input.people) {
    if (!mergedPeople.some((p) => p.id === person.id)) {
      mergedPeople.push(person);
    }
  }

  const record: ExpenseRecord = {
    id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    description: input.description.trim(),
    category: input.category,
    totalKobo: input.totalKobo,
    occurredAt: input.occurredAt ?? new Date(),
    splitMode: input.splitMode,
    payers: input.payers,
    shares: input.shares,
    groupId: input.groupId,
    groupName: input.groupName,
    settledPersonIds: [],
  };

  state = {
    people: mergedPeople,
    expenses: [record, ...state.expenses],
  };
  emit();
  return record;
}

export function toggleExpensePersonSettled(expenseId: string, personId: string) {
  state = {
    ...state,
    expenses: state.expenses.map((exp) => {
      if (exp.id !== expenseId) return exp;
      const isSettled = exp.settledPersonIds.includes(personId);
      return {
        ...exp,
        settledPersonIds: isSettled
          ? exp.settledPersonIds.filter((id) => id !== personId)
          : [...exp.settledPersonIds, personId],
      };
    }),
  };
  emit();
}

export function settleAllWithPerson(personId: string) {
  state = {
    ...state,
    expenses: state.expenses.map((exp) => {
      if (exp.settledPersonIds.includes(personId)) return exp;
      const involvesPerson =
        exp.payers.some((p) => p.personId === personId) ||
        exp.shares.some((s) => s.personId === personId);
      if (!involvesPerson) return exp;
      return {
        ...exp,
        settledPersonIds: [...exp.settledPersonIds, personId],
      };
    }),
  };
  emit();
}

export function deleteExpenseFromStore(expenseId: string) {
  state = {
    ...state,
    expenses: state.expenses.filter((exp) => exp.id !== expenseId),
  };
  emit();
}

/**
 * Calculates how much `personId` owes `'you'` (+) or `'you'` owe `personId` (-)
 * on a single expense record using double-entry creditor/debtor attribution.
 */
export function computePairwiseDeltaKobo(expense: ExpenseRecord, personId: string): number {
  if (personId === 'you') return 0;

  const personIds = new Set<string>();
  for (const p of expense.payers) personIds.add(p.personId);
  for (const s of expense.shares) personIds.add(s.personId);

  if (!personIds.has('you') || !personIds.has(personId)) return 0;

  const netByPerson = new Map<string, number>();
  for (const id of personIds) {
    const paid = expense.payers
      .filter((p) => p.personId === id)
      .reduce((sum, p) => sum + p.amountKobo, 0);
    const share = expense.shares
      .filter((s) => s.personId === id)
      .reduce((sum, s) => sum + s.amountKobo, 0);
    netByPerson.set(id, paid - share);
  }

  const youNet = netByPerson.get('you') ?? 0;
  const themNet = netByPerson.get(personId) ?? 0;

  let totalCredit = 0;
  for (const net of netByPerson.values()) {
    if (net > 0) totalCredit += net;
  }
  if (totalCredit <= 0) return 0;

  // Case 1: You are a net creditor (paid more than your share) and they are a net debtor
  if (youNet > 0 && themNet < 0) {
    const theirDebt = -themNet;
    return Math.round((theirDebt * youNet) / totalCredit);
  }

  // Case 2: They are a net creditor and you are a net debtor
  if (themNet > 0 && youNet < 0) {
    const yourDebt = -youNet;
    return -Math.round((yourDebt * themNet) / totalCredit);
  }

  return 0;
}

function formatSplitModeSummary(mode: SplitMode): string {
  switch (mode) {
    case 'equally':
      return 'shared equally';
    case 'percentage':
      return 'split by %';
    case 'shares':
      return 'split by shares';
    case 'unequally':
      return 'split unequally';
  }
}

export function getPersonName(people: Person[], personId: string): string {
  if (personId === 'you') return 'You';
  return people.find((p) => p.id === personId)?.name ?? 'Friend';
}

export function selectBalancesSummary(current: StoreState = state): {
  totalOwedToYouKobo: number;
  totalYouOweKobo: number;
  netOverallKobo: number;
  peopleSummaries: PersonBalanceSummary[];
} {
  const { people, expenses } = current;
  const otherPeople = people.filter((p) => p.id !== 'you');

  const summaries: PersonBalanceSummary[] = [];

  for (const person of otherPeople) {
    const entries: PersonExpenseEntry[] = [];
    let netKobo = 0;
    let unpaidCount = 0;

    for (const expense of expenses) {
      // Group balances are kept separate from 1-on-1 personal balances (PRD §2 Decision 4).
      if (expense.groupId) continue;

      const involvesYou =
        expense.payers.some((p) => p.personId === 'you') ||
        expense.shares.some((s) => s.personId === 'you');
      const involvesThem =
        expense.payers.some((p) => p.personId === person.id) ||
        expense.shares.some((s) => s.personId === person.id);

      if (!involvesYou || !involvesThem) continue;

      const deltaKobo = computePairwiseDeltaKobo(expense, person.id);
      const settled = expense.settledPersonIds.includes(person.id) || deltaKobo === 0;

      if (!settled) {
        netKobo += deltaKobo;
        unpaidCount += 1;
      }

      const payerNames = expense.payers
        .filter((p) => p.amountKobo > 0)
        .map((p) => getPersonName(people, p.personId));
      const payerSummary =
        payerNames.length === 1
          ? `${payerNames[0]} paid`
          : `${payerNames.join(' & ')} paid`;

      entries.push({
        expense,
        deltaKobo,
        settled,
        payerSummary,
        splitSummary: formatSplitModeSummary(expense.splitMode),
      });
    }

    if (entries.length > 0) {
      summaries.push({
        person,
        netKobo,
        expenseCount: entries.length,
        unpaidCount,
        lastActivityAt: entries[0].expense.occurredAt,
        latestDescription: entries[0].expense.description,
        entries,
      });
    }
  }

  // Sort active non-zero balances first by latest activity, then settled people
  summaries.sort((a, b) => {
    const aActive = a.netKobo !== 0 ? 1 : 0;
    const bActive = b.netKobo !== 0 ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    return b.lastActivityAt.getTime() - a.lastActivityAt.getTime();
  });

  let totalOwedToYouKobo = 0;
  let totalYouOweKobo = 0;
  for (const s of summaries) {
    if (s.netKobo > 0) totalOwedToYouKobo += s.netKobo;
    if (s.netKobo < 0) totalYouOweKobo += Math.abs(s.netKobo);
  }

  return {
    totalOwedToYouKobo,
    totalYouOweKobo,
    netOverallKobo: totalOwedToYouKobo - totalYouOweKobo,
    peopleSummaries: summaries,
  };
}

export function useExpensesStore() {
  const snapshot = useSyncExternalStore(subscribeExpensesStore, getExpensesState, getExpensesState);
  return {
    ...snapshot,
    ...selectBalancesSummary(snapshot),
  };
}
