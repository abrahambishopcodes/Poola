export type AjoStatus = 'SETUP' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type AjoFrequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
export type AjoMethod = 'RANDOM' | 'JOIN_ORDER' | 'ORGANIZER_ASSIGNS' | 'MEMBERS_PICK';
export type AjoSummary = { id: string; name: string; status: AjoStatus; startsOn: string; slots: number; amountKobo: number; frequency: AjoFrequency; numberMethod: AjoMethod };
export type AjoMember = { id: string; personId?: string; displayName: string; hands: number; status: string; numberDeadline: string | null };
export type AjoCycle = { id: string; number: number; recipientId: string | null; opensOn: string | null; dueOn: string | null; openedAt: string | null; assignedVia: string | null };
export type AjoDetail = AjoSummary & { invited?: boolean; organizerId?: string; members?: AjoMember[]; cycles?: AjoCycle[]; terms?: Record<string, string | number | number[] | null> };
export type AjoPayment = { id: string; state: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'REVERSED'; amountKobo: number; rejectReason?: string | null };
export type AjoContribution = { id: string; memberId: string; amountKobo: number; member: Pick<AjoMember, 'id' | 'displayName' | 'hands'>; payments: AjoPayment[] };
export type AjoPayout = { id: string; amountKobo: number; state: AjoPayment['state']; rejectReason?: string | null };
export type CycleDetail = AjoCycle & { recipient?: { id: string; displayName: string }; contributions: AjoContribution[]; payouts: AjoPayout[] };
export type Me = { id: string; personId: string | null; firstName: string | null; payoutAccount: unknown };
export type SchedulePreview = { potKobo: number; totalPerHandKobo: number; cycles: { number: number; opensOn: string; dueOn: string }[] };

export function newRequestKey() { return String(Date.now()) + ':' + String(Math.random()).slice(2); }
export function naira(kobo: number) { return '₦' + (kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 0 }); }
