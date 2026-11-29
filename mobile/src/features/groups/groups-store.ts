import { useSyncExternalStore } from 'react';

import { upsertPersonInStore, type Person } from '@/features/expenses/expenses-store';

export type GroupSplit = 'equal' | 'shares';
export type MemberStatus = 'accepted' | 'invited';

export type GroupMember = {
  personId: string;
  /** Weight for the shares split. Equal split ignores it. */
  weight: number;
  status: MemberStatus;
};

export type Group = {
  id: string;
  name: string;
  emoji?: string;
  color?: string;
  endsAt?: Date;
  splitType: GroupSplit;
  /** True means only the owner adds expenses. */
  ownerOnly: boolean;
  /** Simplify payments, on by default. */
  simplify: boolean;
  ownerId: string;
  members: GroupMember[];
  createdAt: Date;
};

export const GROUP_NAME_MAX = 60;
export const GROUP_MIN_PEOPLE = 2;
export const GROUP_MAX_PEOPLE = 50;

export type CreateGroupInput = {
  name: string;
  emoji?: string;
  color?: string;
  endsAt?: Date;
  splitType?: GroupSplit;
  ownerOnly?: boolean;
  simplify?: boolean;
  invitees: Person[];
};

export type GroupFormErrors = {
  name?: string;
  people?: string;
  endsAt?: string;
};

type GroupsState = {
  groups: Group[];
};

const OWNER_ID = 'you';

let state: GroupsState = { groups: [] };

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

export function getGroupsState(): GroupsState {
  return state;
}

export function useGroupsStore(): GroupsState {
  return useSyncExternalStore(subscribeGroupsStore, getGroupsState, getGroupsState);
}

/** Checks the form against docs/bills-spec.md section 12. Empty object means valid. */
export function validateGroupInput(input: CreateGroupInput): GroupFormErrors {
  const errors: GroupFormErrors = {};
  const name = input.name.trim();

  if (name.length < 1) {
    errors.name = 'Enter a group name.';
  } else if (name.length > GROUP_NAME_MAX) {
    errors.name = `Use ${GROUP_NAME_MAX} characters or fewer.`;
  }

  const uniqueInvitees = new Set(input.invitees.map((p) => p.id));
  const total = uniqueInvitees.size + 1; // plus the owner
  if (total < GROUP_MIN_PEOPLE) {
    errors.people = 'Add at least one person to the group.';
  } else if (total > GROUP_MAX_PEOPLE) {
    errors.people = `A group holds up to ${GROUP_MAX_PEOPLE} people, including you.`;
  }

  if (input.endsAt) {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    if (input.endsAt.getTime() < startOfToday.getTime()) {
      errors.endsAt = 'Pick today or a later date.';
    }
  }

  return errors;
}

export function createGroup(input: CreateGroupInput): Group {
  const members: GroupMember[] = [{ personId: OWNER_ID, weight: 1, status: 'accepted' }];

  for (const invitee of input.invitees) {
    const person = upsertPersonInStore(invitee);
    if (members.some((m) => m.personId === person.id)) continue;
    members.push({ personId: person.id, weight: 1, status: 'invited' });
  }

  const group: Group = {
    id: `grp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: input.name.trim(),
    emoji: input.emoji,
    color: input.color,
    endsAt: input.endsAt,
    splitType: input.splitType ?? 'equal',
    ownerOnly: input.ownerOnly ?? false,
    simplify: input.simplify ?? true,
    ownerId: OWNER_ID,
    members,
    createdAt: new Date(),
  };

  state = { groups: [group, ...state.groups] };
  emit();
  return group;
}