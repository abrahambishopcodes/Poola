import { useSyncExternalStore } from 'react';

export type GroupMember = { id: string; name: string; email?: string; phone?: string };
export type GroupRecord = { id: string; name: string; description: string; type: 'expenses' | 'contributions'; targetKobo: number; perPersonKobo: number; dueDate?: string; memberLimit: number; members: GroupMember[]; inviteCode: string };
let groups: GroupRecord[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
export function addGroup(input: Omit<GroupRecord, 'id' | 'inviteCode'>) {
  const group = { ...input, id: `grp_${Date.now().toString(36)}`, inviteCode: Math.random().toString(36).slice(2, 10) };
  groups = [group, ...groups]; emit(); return group;
}
export function addGroupMember(groupId: string, member: GroupMember) {
  groups = groups.map((group) => group.id === groupId && !group.members.some((item) => item.name.toLowerCase() === member.name.toLowerCase()) ? { ...group, members: [...group.members, member] } : group); emit();
}
export function getGroup(id: string) { return groups.find((group) => group.id === id); }
export function useGroupsStore() { return useSyncExternalStore((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, () => groups, () => groups); }
