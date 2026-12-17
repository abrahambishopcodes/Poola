import { useSyncExternalStore } from 'react';

import { type ExpenseRecord } from '@/features/expenses/expenses-store';

export type GroupType = 'contributions' | 'expenses';

export type ContributionMode = 'fixed_target' | 'fixed_amount';

export type PaymentMethod = 'transfer' | 'cash' | 'other';

export type ContributionPaymentState = 'confirmed' | 'pending';

export type ReminderTone = 'friendly' | 'neutral' | 'firm' | 'pidgin';

export type GroupMember = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  joinedAt: Date;
};

export type ContributionPayment = {
  id: string;
  memberId: string;
  amountKobo: number;
  method: PaymentMethod;
  state: ContributionPaymentState;
  recordedBy: 'owner' | 'member';
  note?: string;
  createdAt: Date;
};

export type GroupSettlement = {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amountKobo: number;
  method: PaymentMethod;
  createdAt: Date;
};

export type GroupRecord = {
  id: string;
  name: string;
  description: string;
  type: GroupType;
  /** Contribution group mode ('fixed_target' or 'fixed_amount'). */
  contributionMode: ContributionMode;
  /** Total target in kobo (used when contributionMode === 'fixed_target', or optional budget for expenses). */
  targetKobo: number;
  /** Fixed per-person contribution in kobo (used when contributionMode === 'fixed_amount'). */
  fixedAmountKobo: number;
  /** Whether the owner contributes their own part (counts as paid automatically per PRD §18). */
  ownerContributes: boolean;
  /** For fixed_target contribution groups: owner locks member list before collecting (§19). */
  locked: boolean;
  /** Per-person amount fixed when a fixed-target list is locked. */
  lockedPartKobo?: number;
  /** Explicit owner-triggered contribution targets after redistributing a shortfall. */
  memberTargetKobo?: Record<string, number>;
  shortfallSharedKobo?: number;
  /** Whether the group/pool is closed. */
  closed: boolean;
  /** For expense groups: whether Simplify payments is turned on (§16). */
  simplifyPayments: boolean;
  dueDate?: string;
  /** Planned total seats, including the owner. */
  intendedMemberCount?: number;
  members: GroupMember[];
  payments: ContributionPayment[];
  settlements: GroupSettlement[];
  inviteCode: string;
  createdAt: Date;
};

export type MemberContributionStatus = {
  member: GroupMember;
  isOwner: boolean;
  contributes: boolean;
  partKobo: number;
  paidKobo: number;
  pendingKobo: number;
  remainingKobo: number;
  /** Maps directly to StatusPill status ('paid' | 'part' | 'pending' | 'owes'). */
  pillStatus: 'paid' | 'part' | 'pending' | 'owes';
};

export type ContributionPoolSummary = {
  contributorCount: number;
  perPersonKobo: number;
  expectedPoolKobo: number;
  /** Extra kobo above target due to rounding each part up to whole naira (§17). */
  extraAboveTargetKobo: number;
  raisedKobo: number;
  pendingTotalKobo: number;
  targetShortfallKobo: number;
  outstandingKobo: number;
  progressPercent: number;
  paidCount: number;
  partCount: number;
  pendingCount: number;
  unpaidCount: number;
  canUnlockOrEditMembers: boolean;
  collectingOpen: boolean;
  memberStatuses: MemberContributionStatus[];
};

export type GroupTransfer = {
  fromMemberId: string;
  toMemberId: string;
  amountKobo: number;
};

export type ExpenseGroupSummary = {
  totalSpendKobo: number;
  expenseCount: number;
  /** Member ID -> net balance in kobo (+ means owed to member, - means member owes). */
  netByMember: Record<string, number>;
  yourNetKobo: number;
  directTransfers: GroupTransfer[];
  simplifiedTransfers: GroupTransfer[];
  recommendedTransfers: GroupTransfer[];
  usedSimplified: boolean;
};

let groups: GroupRecord[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeGroupsStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getGroupsSnapshot(): GroupRecord[] {
  return groups;
}

/**
 * Per PRD §17 (Contribution rounding):
 * For fixed_target, each contributor's part is Target ÷ contributors,
 * rounded UP to the next whole Naira (100 kobo), minimum ₦1 (100 kobo).
 */
export function computePerPersonContributionKobo(params: {
  contributionMode: ContributionMode;
  targetKobo: number;
  fixedAmountKobo: number;
  contributorCount: number;
}): number {
  const { contributionMode, targetKobo, fixedAmountKobo, contributorCount } = params;
  if (contributorCount <= 0) return 0;
  if (contributionMode === 'fixed_amount') {
    return Math.max(0, Math.round(fixedAmountKobo));
  }
  if (targetKobo <= 0) return 0;
  const exactKoboPerPerson = targetKobo / contributorCount;
  const roundedUpNaira = Math.max(1, Math.ceil(exactKoboPerPerson / 100));
  return roundedUpNaira * 100;
}

export function computeContributionSummary(group: GroupRecord): ContributionPoolSummary {
  const contributorCount = Math.max(
    group.members.filter((m) => m.id !== 'you' || group.ownerContributes).length,
    Math.max(0, (group.intendedMemberCount ?? group.members.length) - (group.ownerContributes ? 0 : 1)),
  );

  const computedPerPersonKobo = computePerPersonContributionKobo({
    contributionMode: group.contributionMode,
    targetKobo: group.targetKobo,
    fixedAmountKobo: group.fixedAmountKobo,
    contributorCount,
  });
  const perPersonKobo =
    group.locked && group.lockedPartKobo ? group.lockedPartKobo : computedPerPersonKobo;

  let expectedPoolKobo = perPersonKobo * contributorCount;

  const hasNonOwnerPayment = group.payments.some(
    (p) => p.state === 'confirmed' || p.state === 'pending',
  );

  const collectingOpen =
    !group.closed &&
    (group.contributionMode === 'fixed_amount' || group.locked);

  const memberStatuses: MemberContributionStatus[] = group.members.map((member) => {
    const isOwner = member.id === 'you';
    const contributes = !isOwner || group.ownerContributes;
    const partKobo = contributes
      ? (group.memberTargetKobo?.[member.id] ?? perPersonKobo)
      : 0;

    const confirmedSum = group.payments
      .filter((p) => p.memberId === member.id && p.state === 'confirmed')
      .reduce((sum, p) => sum + p.amountKobo, 0);

    const pendingSum = group.payments
      .filter((p) => p.memberId === member.id && p.state === 'pending')
      .reduce((sum, p) => sum + p.amountKobo, 0);

    // Owner holds the pool, so their part counts as paid automatically when ownerContributes is true (§18).
    const paidKobo = Math.min(partKobo, confirmedSum);

    const remainingKobo = Math.max(0, partKobo - paidKobo);

    let pillStatus: 'paid' | 'part' | 'pending' | 'owes' = 'owes';
    if (!contributes || (partKobo > 0 && remainingKobo === 0)) {
      pillStatus = 'paid';
    } else if (pendingSum > 0 && paidKobo === 0) {
      pillStatus = 'pending';
    } else if (paidKobo > 0 && remainingKobo > 0) {
      pillStatus = 'part';
    } else {
      pillStatus = 'owes';
    }

    return {
      member,
      isOwner,
      contributes,
      partKobo,
      paidKobo,
      pendingKobo: pendingSum,
      remainingKobo,
      pillStatus,
    };
  });

  if (group.memberTargetKobo) {
    expectedPoolKobo = memberStatuses.reduce(
      (sum, status) => sum + (status.contributes ? status.partKobo : 0),
      0,
    );
  }
  const extraAboveTargetKobo =
    group.contributionMode === 'fixed_target' && group.targetKobo > 0
      ? Math.max(0, expectedPoolKobo - group.targetKobo)
      : 0;

  let raisedKobo = 0;
  let pendingTotalKobo = 0;
  let paidCount = 0;
  let partCount = 0;
  let pendingCount = 0;
  let unpaidCount = 0;

  for (const status of memberStatuses) {
    if (!status.contributes) continue;
    raisedKobo += status.paidKobo;
    pendingTotalKobo += status.pendingKobo;
    if (status.pillStatus === 'paid') {
      paidCount += 1;
    } else if (status.pillStatus === 'part') {
      partCount += 1;
      unpaidCount += 1;
    } else if (status.pillStatus === 'pending') {
      pendingCount += 1;
      unpaidCount += 1;
    } else {
      unpaidCount += 1;
    }
  }

  const outstandingKobo = Math.max(0, expectedPoolKobo - raisedKobo);
  const targetShortfallKobo = Math.max(0, group.targetKobo - raisedKobo - pendingTotalKobo);
  const progressPercent =
    expectedPoolKobo > 0
      ? Math.min(100, Math.round((raisedKobo / expectedPoolKobo) * 100))
      : 0;

  return {
    contributorCount,
    perPersonKobo,
    expectedPoolKobo,
    extraAboveTargetKobo,
    raisedKobo,
    pendingTotalKobo,
    targetShortfallKobo,
    outstandingKobo,
    progressPercent,
    paidCount,
    partCount,
    pendingCount,
    unpaidCount,
    canUnlockOrEditMembers: !hasNonOwnerPayment,
    collectingOpen,
    memberStatuses,
  };
}

/**
 * Computes group expense balances and both direct & simplified settle-up plans (§15–16).
 */
export function computeExpenseGroupSummary(
  group: GroupRecord,
  allExpenses: ExpenseRecord[],
): ExpenseGroupSummary {
  const groupExpenses = allExpenses.filter(
    (exp) =>
      exp.groupId === group.id ||
      (!!exp.groupName && exp.groupName.trim().toLowerCase() === group.name.trim().toLowerCase()),
  );

  const memberIds = new Set<string>(group.members.map((m) => m.id));
  for (const exp of groupExpenses) {
    for (const p of exp.payers) memberIds.add(p.personId);
    for (const s of exp.shares) memberIds.add(s.personId);
  }

  const orderedIds = [
    ...group.members.map((m) => m.id),
    ...[...memberIds].filter((id) => !group.members.some((m) => m.id === id)),
  ];

  const netByMember: Record<string, number> = {};
  for (const id of orderedIds) netByMember[id] = 0;

  // Pairwise ledger matrix: pairNet[a][b] > 0 means b owes a directly.
  const pairNet: Record<string, Record<string, number>> = {};
  for (const a of orderedIds) {
    pairNet[a] = {};
    for (const b of orderedIds) pairNet[a][b] = 0;
  }

  let totalSpendKobo = 0;

  for (const exp of groupExpenses) {
    totalSpendKobo += exp.totalKobo;

    const expNet = new Map<string, number>();
    for (const id of orderedIds) expNet.set(id, 0);

    for (const p of exp.payers) {
      expNet.set(p.personId, (expNet.get(p.personId) ?? 0) + p.amountKobo);
      netByMember[p.personId] = (netByMember[p.personId] ?? 0) + p.amountKobo;
    }
    for (const s of exp.shares) {
      expNet.set(s.personId, (expNet.get(s.personId) ?? 0) - s.amountKobo);
      netByMember[s.personId] = (netByMember[s.personId] ?? 0) - s.amountKobo;
    }

    let totalCredit = 0;
    for (const val of expNet.values()) {
      if (val > 0) totalCredit += val;
    }
    if (totalCredit > 0) {
      for (const creditor of orderedIds) {
        const cNet = expNet.get(creditor) ?? 0;
        if (cNet <= 0) continue;
        for (const debtor of orderedIds) {
          const dNet = expNet.get(debtor) ?? 0;
          if (dNet >= 0) continue;
          const amount = Math.round(((-dNet) * cNet) / totalCredit);
          if (amount > 0) {
            pairNet[creditor][debtor] = (pairNet[creditor][debtor] ?? 0) + amount;
            pairNet[debtor][creditor] = (pairNet[debtor][creditor] ?? 0) - amount;
          }
        }
      }
    }
  }

  for (const settlement of group.settlements) {
    const { fromMemberId, toMemberId, amountKobo } = settlement;
    netByMember[fromMemberId] = (netByMember[fromMemberId] ?? 0) + amountKobo;
    netByMember[toMemberId] = (netByMember[toMemberId] ?? 0) - amountKobo;
    if (pairNet[toMemberId] && pairNet[fromMemberId]) {
      pairNet[toMemberId][fromMemberId] = (pairNet[toMemberId][fromMemberId] ?? 0) - amountKobo;
      pairNet[fromMemberId][toMemberId] = (pairNet[fromMemberId][toMemberId] ?? 0) + amountKobo;
    }
  }

  // 1. Direct debts (offsetting in both directions)
  const directTransfers: GroupTransfer[] = [];
  for (let i = 0; i < orderedIds.length; i += 1) {
    for (let j = i + 1; j < orderedIds.length; j += 1) {
      const a = orderedIds[i];
      const b = orderedIds[j];
      const ab = pairNet[a]?.[b] ?? 0;
      if (ab > 0) {
        directTransfers.push({ fromMemberId: b, toMemberId: a, amountKobo: ab });
      } else if (ab < 0) {
        directTransfers.push({ fromMemberId: a, toMemberId: b, amountKobo: -ab });
      }
    }
  }

  // 2. Greedy simplified plan (§16: match person owed most with person who owes most; ties go to lowest position)
  const creditors = orderedIds
    .map((id, order) => ({ id, order, amount: netByMember[id] ?? 0 }))
    .filter((c) => c.amount > 0);
  const debtors = orderedIds
    .map((id, order) => ({ id, order, amount: -(netByMember[id] ?? 0) }))
    .filter((d) => d.amount > 0);

  const simplifiedTransfers: GroupTransfer[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => (b.amount !== a.amount ? b.amount - a.amount : a.order - b.order));
    debtors.sort((a, b) => (b.amount !== a.amount ? b.amount - a.amount : a.order - b.order));

    const topCreditor = creditors[0];
    const topDebtor = debtors[0];
    const payAmount = Math.min(topCreditor.amount, topDebtor.amount);

    if (payAmount > 0) {
      simplifiedTransfers.push({
        fromMemberId: topDebtor.id,
        toMemberId: topCreditor.id,
        amountKobo: payAmount,
      });
    }

    topCreditor.amount -= payAmount;
    topDebtor.amount -= payAmount;
    if (topCreditor.amount <= 0) creditors.shift();
    if (topDebtor.amount <= 0) debtors.shift();
  }

  // §16 Step 3: Use simplified plan ONLY if simplifyPayments is enabled AND it needs fewer payments than direct debts!
  const useSimplified =
    group.simplifyPayments &&
    simplifiedTransfers.length > 0 &&
    (directTransfers.length === 0 || simplifiedTransfers.length < directTransfers.length);

  const recommendedTransfers =
    useSimplified || directTransfers.length === 0 ? simplifiedTransfers : directTransfers;

  return {
    totalSpendKobo,
    expenseCount: groupExpenses.length,
    netByMember,
    yourNetKobo: netByMember.you ?? 0,
    directTransfers,
    simplifiedTransfers,
    recommendedTransfers,
    usedSimplified: useSimplified,
  };
}

export function addGroup(input: {
  name: string;
  description?: string;
  type: GroupType;
  contributionMode?: ContributionMode;
  targetKobo?: number;
  fixedAmountKobo?: number;
  ownerContributes?: boolean;
  locked?: boolean;
  lockedPartKobo?: number;
  simplifyPayments?: boolean;
  dueDate?: string;
  intendedMemberCount?: number;
  members: Omit<GroupMember, 'joinedAt'>[];
}): GroupRecord {
  const now = new Date();
  const contributionMode = input.contributionMode ?? 'fixed_target';
  const group: GroupRecord = {
    id: `grp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim(),
    description: (input.description ?? '').trim(),
    type: input.type,
    contributionMode,
    targetKobo: input.targetKobo ?? 0,
    fixedAmountKobo: input.fixedAmountKobo ?? 0,
    ownerContributes: input.ownerContributes ?? true,
    locked: input.type === 'contributions' && contributionMode === 'fixed_target'
      ? (input.locked ?? false)
      : true,
    lockedPartKobo: input.locked ? input.lockedPartKobo : undefined,
    closed: false,
    simplifyPayments: input.simplifyPayments ?? true,
    dueDate: input.dueDate,
    intendedMemberCount:
      input.intendedMemberCount ?? (input.type === 'contributions' ? input.members.length : undefined),
    members: input.members.map((m) => ({ ...m, joinedAt: now })),
    payments: [],
    settlements: [],
    inviteCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
    createdAt: now,
  };

  groups = [group, ...groups];
  emit();
  return group;
}

export function addGroupMember(
  groupId: string,
  member: Omit<GroupMember, 'joinedAt'>,
): { ok: boolean; error?: string } {
  return addGroupMemberInternal(groupId, member, false);
}

export function addGroupMemberManually(
  groupId: string,
  member: Omit<GroupMember, 'joinedAt'>,
): { ok: boolean; error?: string } {
  return addGroupMemberInternal(groupId, member, true);
}

function addGroupMemberInternal(
  groupId: string,
  member: Omit<GroupMember, 'joinedAt'>,
  ownerManual: boolean,
): { ok: boolean; error?: string } {
  const target = groups.find((g) => g.id === groupId);
  if (!target) return { ok: false, error: 'Group not found.' };
  if (target.closed) return { ok: false, error: 'Reopen the group before adding members.' };

  const lockedFixedTarget =
    target.type === 'contributions' && target.contributionMode === 'fixed_target' && target.locked;
  if (lockedFixedTarget && !ownerManual) {
    return { ok: false, error: 'This member list is locked. New members cannot join by invite.' };
  }
  if (lockedFixedTarget && ownerManual) {
    const summary = computeContributionSummary(target);
    if (summary.targetShortfallKobo <= 0) {
      return { ok: false, error: 'The target is already covered; no extra members are needed.' };
    }
  }

  if (
    target.type === 'contributions' &&
    !lockedFixedTarget &&
    target.intendedMemberCount &&
    target.members.length >= target.intendedMemberCount
  ) {
    return { ok: false, error: 'This group has reached its intended member count.' };
  }

  const maxLimit = target.type === 'contributions' ? 200 : 50;
  if (target.members.length >= maxLimit) {
    return { ok: false, error: `This group can have at most ${maxLimit} members.` };
  }

  const duplicate = target.members.some(
    (m) =>
      m.id === member.id ||
      (!!member.email && m.email?.toLowerCase() === member.email.toLowerCase()) ||
      (!!member.phone && m.phone === member.phone) ||
      m.name.trim().toLowerCase() === member.name.trim().toLowerCase(),
  );
  if (duplicate) {
    return { ok: false, error: `${member.name} is already in this group.` };
  }

  groups = groups.map((g) =>
    g.id === groupId
      ? {
          ...g,
          members: [...g.members, { ...member, joinedAt: new Date() }],
          memberTargetKobo: undefined,
          shortfallSharedKobo: undefined,
        }
      : g,
  );
  emit();
  return { ok: true };
}

export function removeGroupMember(
  groupId: string,
  memberId: string,
): { ok: boolean; error?: string } {
  if (memberId === 'you') return { ok: false, error: 'The group owner cannot be removed.' };
  const target = groups.find((g) => g.id === groupId);
  if (!target) return { ok: false, error: 'Group not found.' };

  if (target.type === 'contributions') {
    if (target.contributionMode === 'fixed_target' && target.locked) {
      return { ok: false, error: 'Unlock the member list before removing anyone.' };
    }
    const hasPayment = target.payments.some((p) => p.memberId === memberId);
    if (hasPayment) {
      return { ok: false, error: 'Cannot remove a member who already has a recorded payment.' };
    }
  }

  groups = groups.map((g) =>
    g.id === groupId
      ? { ...g, members: g.members.filter((m) => m.id !== memberId) }
      : g,
  );
  emit();
  return { ok: true };
}

export function toggleContributionGroupLock(groupId: string): { ok: boolean; error?: string } {
  const target = groups.find((g) => g.id === groupId);
  if (!target) return { ok: false, error: 'Group not found.' };
  if (target.type !== 'contributions' || target.contributionMode !== 'fixed_target') {
    return { ok: false, error: 'Only fixed-target pools lock their member list.' };
  }

  const summary = computeContributionSummary(target);
  if (!target.locked) {
    const joinedContributors = target.members.filter(
      (member) => member.id !== 'you' || target.ownerContributes,
    ).length;
    if (joinedContributors < 2) {
      return { ok: false, error: 'Add at least 2 contributors before locking the list.' };
    }
    groups = groups.map((g) =>
      g.id === groupId
        ? { ...g, locked: true, lockedPartKobo: summary.perPersonKobo }
        : g,
    );
    emit();
    return { ok: true };
  }

  if (!summary.canUnlockOrEditMembers) {
    return {
      ok: false,
      error: 'The member list is final once a payment has been recorded or is pending.',
    };
  }

  groups = groups.map((g) =>
    g.id === groupId
      ? {
          ...g,
          locked: false,
          lockedPartKobo: undefined,
          memberTargetKobo: undefined,
          shortfallSharedKobo: undefined,
        }
      : g,
  );
  emit();
  return { ok: true };
}

export function shareContributionShortfall(groupId: string): { ok: boolean; error?: string } {
  const target = groups.find((g) => g.id === groupId);
  if (!target) return { ok: false, error: 'Group not found.' };
  if (target.type !== 'contributions' || target.contributionMode !== 'fixed_target' || !target.locked) {
    return { ok: false, error: 'Lock the fixed target before sharing its shortfall.' };
  }

  const summary = computeContributionSummary(target);
  const shortfallKobo = summary.targetShortfallKobo;
  if (shortfallKobo <= 0) return { ok: false, error: 'There is no target shortfall to share.' };

  const recipients = target.members.filter((member) => member.id !== 'you');
  if (recipients.length === 0) {
    return { ok: false, error: 'Add at least one other member before sharing the shortfall.' };
  }

  const baseShare = Math.floor(shortfallKobo / recipients.length);
  let remainder = shortfallKobo - baseShare * recipients.length;
  const allocations = new Map<string, number>();
  for (const member of recipients) {
    allocations.set(member.id, baseShare + (remainder > 0 ? 1 : 0));
    if (remainder > 0) remainder -= 1;
  }

  const targets: Record<string, number> = {};
  for (const status of summary.memberStatuses) {
    const alreadyPaidOrPending = status.paidKobo + status.pendingKobo;
    targets[status.member.id] = status.contributes
      ? alreadyPaidOrPending + (allocations.get(status.member.id) ?? 0)
      : 0;
  }

  groups = groups.map((g) =>
    g.id === groupId
      ? { ...g, memberTargetKobo: targets, shortfallSharedKobo: shortfallKobo }
      : g,
  );
  emit();
  return { ok: true };
}

export function recordContributionPayment(params: {
  groupId: string;
  memberId: string;
  amountKobo: number;
  method?: PaymentMethod;
  state?: ContributionPaymentState;
  recordedBy?: 'owner' | 'member';
  note?: string;
}): { ok: boolean; error?: string } {
  const {
    groupId,
    memberId,
    amountKobo,
    method = 'transfer',
    state = 'confirmed',
    recordedBy = 'owner',
    note,
  } = params;

  const target = groups.find((g) => g.id === groupId);
  if (!target) return { ok: false, error: 'Group not found.' };
  if (target.closed) return { ok: false, error: 'This pool is closed.' };

  const summary = computeContributionSummary(target);
  if (!summary.collectingOpen) {
    return { ok: false, error: 'Lock the member list first to open payments.' };
  }

  const memberStatus = summary.memberStatuses.find((m) => m.member.id === memberId);
  if (!memberStatus) return { ok: false, error: 'Member not found.' };

  const maxAllowed = Math.max(0, memberStatus.remainingKobo - memberStatus.pendingKobo);
  if (amountKobo <= 0) return { ok: false, error: 'Enter an amount above ₦0.' };
  if (amountKobo > maxAllowed) {
    return {
      ok: false,
      error: 'Amount exceeds what this member has left to pay (less pending payments).',
    };
  }

  const payment: ContributionPayment = {
    id: `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    memberId,
    amountKobo,
    method,
    state,
    recordedBy,
    note,
    createdAt: new Date(),
  };

  groups = groups.map((g) =>
    g.id === groupId ? { ...g, payments: [payment, ...g.payments] } : g,
  );
  emit();
  return { ok: true };
}

export function confirmContributionPayment(groupId: string, paymentId: string) {
  groups = groups.map((g) =>
    g.id === groupId
      ? {
          ...g,
          payments: g.payments.map((p) =>
            p.id === paymentId ? { ...p, state: 'confirmed' as const } : p,
          ),
        }
      : g,
  );
  emit();
}

export function undoOrRejectContributionPayment(groupId: string, paymentId: string) {
  groups = groups.map((g) =>
    g.id === groupId
      ? { ...g, payments: g.payments.filter((p) => p.id !== paymentId) }
      : g,
  );
  emit();
}

export function toggleExpenseGroupSimplify(groupId: string) {
  groups = groups.map((g) =>
    g.id === groupId ? { ...g, simplifyPayments: !g.simplifyPayments } : g,
  );
  emit();
}

export function recordGroupSettlement(params: {
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amountKobo: number;
  method?: PaymentMethod;
}) {
  const settlement: GroupSettlement = {
    id: `set_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    fromMemberId: params.fromMemberId,
    toMemberId: params.toMemberId,
    amountKobo: params.amountKobo,
    method: params.method ?? 'transfer',
    createdAt: new Date(),
  };

  groups = groups.map((g) =>
    g.id === params.groupId
      ? { ...g, settlements: [settlement, ...g.settlements] }
      : g,
  );
  emit();
}

export function toggleGroupClosed(groupId: string): { ok: boolean; error?: string } {
  const target = groups.find((g) => g.id === groupId);
  if (!target) return { ok: false, error: 'Group not found.' };

  if (!target.closed && target.type === 'contributions') {
    const hasPending = target.payments.some((p) => p.state === 'pending');
    if (hasPending) {
      return { ok: false, error: 'Confirm or reject pending payments before closing this pool.' };
    }
  }

  groups = groups.map((g) => (g.id === groupId ? { ...g, closed: !g.closed } : g));
  emit();
  return { ok: true };
}

export function deleteGroupFromStore(groupId: string): { ok: boolean; error?: string } {
  const target = groups.find((g) => g.id === groupId);
  if (!target) return { ok: false, error: 'Group not found.' };
  if (target.payments.length > 0 || target.settlements.length > 0) {
    return { ok: false, error: 'Groups with recorded payments can only be closed, not deleted.' };
  }
  groups = groups.filter((g) => g.id !== groupId);
  emit();
  return { ok: true };
}

export function createMemberDraftFromInput(rawInput: string): Omit<GroupMember, 'joinedAt'> {
  const raw = rawInput.trim();
  const isEmail = /^\S+@\S+\.\S+$/.test(raw);
  const isPhone = /^[+\d][\d\s-]{6,}$/.test(raw);
  if (isEmail) {
    const email = raw.toLowerCase();
    const display = email
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return { id: `email:${email}`, name: display || email, email };
  }
  if (isPhone) {
    return { id: `phone:${raw.replace(/\s+/g, '')}`, name: raw, phone: raw };
  }
  const slug = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return { id: `person:${slug}-${Date.now().toString(36)}`, name: raw };
}

export function getGroup(id?: string): GroupRecord | undefined {
  if (!id) return undefined;
  return groups.find((group) => group.id === id);
}

export function getGroupByInviteCode(inviteCode?: string): GroupRecord | undefined {
  if (!inviteCode) return undefined;
  return groups.find((group) => group.inviteCode.toLowerCase() === inviteCode.toLowerCase());
}

export function joinGroupByInviteCode(
  inviteCode: string,
  member: Omit<GroupMember, 'joinedAt'>,
): { ok: boolean; error?: string; groupId?: string } {
  const target = getGroupByInviteCode(inviteCode);
  if (!target) return { ok: false, error: 'This invite link is invalid or the group is unavailable.' };
  const result = addGroupMember(target.id, member);
  return result.ok ? { ok: true, groupId: target.id } : result;
}

export function formatReminderPreview(params: {
  tone: ReminderTone;
  memberName: string;
  groupName: string;
  amountFormatted: string;
}): string {
  const { tone, memberName, groupName, amountFormatted } = params;
  const firstName = memberName.split(' ')[0] || memberName;
  switch (tone) {
    case 'friendly':
      return `Hey ${firstName}! Just a gentle nudge on your ${amountFormatted} contribution for ${groupName}. Let me know once you've sent it!`;
    case 'neutral':
      return `Hi ${firstName}, your contribution of ${amountFormatted} for ${groupName} is still outstanding. Please share an update when paid.`;
    case 'firm':
      return `Hello ${firstName}, please complete your ${amountFormatted} payment for ${groupName} so we can stay on schedule.`;
    case 'pidgin':
      return `How far ${firstName}! Abeg no forget your ${amountFormatted} own for ${groupName} make everything complete sharp sharp.`;
  }
}

export function useGroupsStore(): GroupRecord[] {
  return useSyncExternalStore(subscribeGroupsStore, getGroupsSnapshot, getGroupsSnapshot);
}
