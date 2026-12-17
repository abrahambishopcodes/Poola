import { useRef } from 'react';
import { api, ApiError } from '@/lib/api';

export type AjoStatus = 'SETUP' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type AjoFrequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
export type AjoMethod = 'RANDOM' | 'JOIN_ORDER' | 'ORGANIZER_ASSIGNS' | 'MEMBERS_PICK';
export type AjoSummary = { id: string; name: string; status: AjoStatus; startsOn: string; slots: number; amountKobo: number; frequency: AjoFrequency; numberMethod: AjoMethod };
export type AjoMember = { id: string; personId?: string; displayName: string; hands: number; status: string; numberDeadline: string | null };
export type AjoCycle = { id: string; number: number; recipientId: string | null; opensOn: string | null; dueOn: string | null; openedAt: string | null; assignedVia: string | null };
export type AjoDetail = AjoSummary & { weekdays?: number[]; daysToPay?: number | null; termsLockedAt?: string | null; invited?: boolean; invitedHands?: number; organizerId?: string; members?: AjoMember[]; cycles?: AjoCycle[]; terms?: Record<string, string | number | number[] | null> };
export type AjoPayment = { id: string; state: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'REVERSED'; amountKobo: number; rejectReason?: string | null };
export type AjoContribution = { id: string; memberId: string; amountKobo: number; member: Pick<AjoMember, 'id' | 'displayName' | 'hands'>; payments: AjoPayment[] };
export type AjoPayout = { id: string; amountKobo: number; state: AjoPayment['state']; rejectReason?: string | null };
export type CycleDetail = AjoCycle & { recipient?: { id: string; displayName: string }; contributions: AjoContribution[]; payouts: AjoPayout[] };
export type Me = { id: string; personId: string | null; firstName: string | null; payoutAccount: unknown };
export type SchedulePreview = { potKobo: number; totalPerHandKobo: number; cycles: { number: number; opensOn: string; dueOn: string }[] };

export function newRequestKey() { return String(Date.now()) + ':' + String(Math.random()).slice(2); }
export function naira(kobo: number) { return '₦' + (kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 }); }

export type AjoAction =
  | { id: string; number: number; action: 'PAY'; amountKobo: number; date: string; late: boolean }
  | { id: string; number: number; action: 'PAYOUT'; amountKobo: number }
  | { id: string; number: number; action: 'COLLECT'; date: string }
  | { id: string; number: number; action: 'REVIEW_PAYMENTS'; count: number }
  | { id: string; number: number; action: 'REVIEW_PAYOUT' }
  | { id: string; number?: number; action: 'VIEW' };

export function actionLabel(item: AjoAction) {
  switch (item.action) {
    case 'PAY': return 'Pay ' + naira(item.amountKobo) + (item.late ? ' (overdue since ' + item.date + ')' : ' by ' + item.date);
    case 'PAYOUT': return 'Record payout of up to ' + naira(item.amountKobo);
    case 'COLLECT': return 'You collect on ' + item.date;
    case 'REVIEW_PAYMENTS': return 'Review ' + item.count + (item.count === 1 ? ' payment' : ' payments');
    case 'REVIEW_PAYOUT': return 'Confirm your payout';
    case 'VIEW': return 'View cycle';
  }
}

export function watToday() {
  return new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);
}

const messages: Record<string, string> = {
  AUTH_PHONE_INVALID: 'Enter a valid Nigerian mobile number.',
  AJO_NEEDS_THIRD_MEMBER: 'At least three people must join. Ask the organizer to adjust the invitation.',
  AJO_VERIFIED_ACCOUNT_REQUIRED: 'Verify your bank account before joining or starting an Ajo.',
  AJO_ALREADY_INVITED: 'This person is already on the list. Check Members below.',
  AJO_INVITATION_LIMIT: 'Remove an outstanding invitation before sending another.',
  AJO_SLOTS_FULL: 'There are not enough free hands. Ask the organizer about availability.',
  AJO_CANNOT_JOIN: 'This invitation is no longer open. Refresh your Ajo list.',
  AJO_TERMS_LOCKED: 'A member has joined. You can now change only the name and start date.',
  AJO_NUMBERS_OCCUPIED: 'An assigned number is above the new slot count. Keep more slots.',
  AJO_NUMBER_UNAVAILABLE: 'Someone took this number. Refresh and select another.',
  AJO_NUMBER_CLOSED: 'Number selection has closed. Refresh to see the assignment.',
  AJO_PAYMENT_ALREADY_ACTIVE: 'This contribution is already pending or confirmed. Refresh before trying again.',
  AJO_PAYMENT_STATE_CHANGED: 'This payment was updated. Refresh the cycle.',
  AJO_PAYOUT_STATE_CHANGED: 'This payout was updated. Refresh the cycle.',
  AJO_PAYOUT_EXCEEDS_POT: 'That exceeds the remaining pot. Refresh to check earlier payouts.',
  AJO_CYCLE_NOT_OPEN: 'This cycle is no longer open for payouts.',
  AJO_START_DATE_PAST: 'Choose today or a later start date in Nigeria.',
  AJO_THREE_MEMBERS_REQUIRED: 'Leave at least two hands for other members.',
};

export function ajoError(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (messages[error.code]) return messages[error.code];
    if (error.status === 404) return 'This item is no longer available to you. Refresh your Ajo list.';
    if (error.status === 400) return 'Check the details you entered and try again.';
    if (error.status >= 500 || error.code === 'INVALID_RESPONSE') return fallback;
  }
  return error instanceof TypeError ? fallback : error instanceof Error ? error.message : fallback;
}

// Keep a key across transport failures, but allow another identical transfer after success.
export function useAjoSubmission() {
  const pending = useRef(new Map<string, string>());
  return async function submit<T>(path: string, body: object) {
    const signature = JSON.stringify([path, body]);
    const idempotencyKey = pending.current.get(signature) ?? newRequestKey();
    pending.current.set(signature, idempotencyKey);
    const result = await api<T>(path, { method: 'POST', body, idempotencyKey });
    pending.current.delete(signature);
    return result;
  };
}
