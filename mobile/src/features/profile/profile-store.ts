import { useSyncExternalStore } from 'react';

export type ReminderTone = 'FRIENDLY' | 'NEUTRAL' | 'FIRM' | 'PIDGIN';

export type NotificationType =
  | 'AJO_INVITATION'
  | 'AJO_NUMBER_NEEDED'
  | 'AJO_NUMBER_GIVEN'
  | 'AJO_CHANGED'
  | 'AJO_CYCLE_OPEN'
  | 'AJO_DUE_SOON'
  | 'AJO_LATE'
  | 'AJO_PAYMENT_CLAIMED'
  | 'AJO_PAYMENT_DECIDED'
  | 'AJO_PAYOUT_SENT'
  | 'AJO_PAYOUT_DECIDED'
  | 'ACCOUNT_CHANGED';

export type SignInProvider = 'PHONE' | 'GOOGLE' | 'APPLE';

export type PayoutAccount = {
  bankName: string;
  accountLast4: string;
  accountName: string; // resolved by the provider, read-only
};

export type SessionInfo = {
  id: string;
  deviceName: string;
  platform: 'ANDROID' | 'IOS' | 'WEB';
  lastUsedAt: Date;
  current: boolean;
};

export type Profile = {
  firstName: string;
  lastName: string;
  phoneE164: string;
  phoneVerified: boolean;
  nameLocked: boolean; // true after KYC (later phase). Phase 1: false, but the UI must support true.
  defaultTone: ReminderTone;
  mutedTypes: NotificationType[]; // types turned OFF
  linkedProviders: SignInProvider[];
  payoutAccount: PayoutAccount | null;
  sessions: SessionInfo[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Fake profile until the API exists. Shapes mirror the backend
 * (`backend/prisma/schema.prisma`) so Phase 2 can swap the source without
 * touching screens. Dates are relative to load so the device list reads
 * naturally whenever the app is opened.
 */
const now = Date.now();

const INITIAL_PROFILE: Profile = {
  firstName: 'Amaka',
  lastName: 'Obi',
  phoneE164: '+2348012345678',
  phoneVerified: true,
  nameLocked: false,
  defaultTone: 'FRIENDLY',
  mutedTypes: [],
  linkedProviders: ['PHONE', 'GOOGLE'],
  payoutAccount: {
    bankName: 'GTBank',
    accountLast4: '4821',
    accountName: 'AMAKA OBI',
  },
  sessions: [
    {
      id: 'ses_current',
      deviceName: 'Tecno Spark 10',
      platform: 'ANDROID',
      lastUsedAt: new Date(now),
      current: true,
    },
    {
      id: 'ses_android_old',
      deviceName: 'Samsung Galaxy A14',
      platform: 'ANDROID',
      lastUsedAt: new Date(now - 2 * DAY_MS),
      current: false,
    },
    {
      id: 'ses_iphone_old',
      deviceName: 'iPhone 12',
      platform: 'IOS',
      lastUsedAt: new Date(now - 26 * DAY_MS),
      current: false,
    },
  ],
};

let state: Profile = INITIAL_PROFILE;

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeProfile(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getProfile(): Profile {
  return state;
}

/** The current profile; re-renders whenever any store function changes it. */
export function useProfile(): Profile {
  return useSyncExternalStore(subscribeProfile, getProfile, getProfile);
}

export function updateName(firstName: string, lastName: string) {
  // TODO(phase 2): replace with API call (PATCH /v1/users/me)
  state = {
    ...state,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
  };
  emit();
}

export function setDefaultTone(tone: ReminderTone) {
  // TODO(phase 2): replace with API call (PATCH /v1/users/me)
  state = { ...state, defaultTone: tone };
  emit();
}

/** Turn a group of notification types on (true) or off (false) together. */
export function setNotificationGroupEnabled(types: NotificationType[], enabled: boolean) {
  // TODO(phase 2): replace with API call (PATCH /v1/users/me/notification-settings)
  const mutedTypes = enabled
    ? state.mutedTypes.filter((type) => !types.includes(type))
    : [...new Set([...state.mutedTypes, ...types])];
  state = { ...state, mutedTypes };
  emit();
}

export function revokeSession(id: string) {
  // TODO(phase 2): replace with API call (DELETE /v1/auth/sessions/:id)
  state = { ...state, sessions: state.sessions.filter((session) => session.id !== id) };
  emit();
}

export function revokeOtherSessions() {
  // TODO(phase 2): replace with API call (POST /v1/auth/logout-all)
  state = { ...state, sessions: state.sessions.filter((session) => session.current) };
  emit();
}

/** "Amaka Obi". */
export function fullName(profile: Profile): string {
  return `${profile.firstName} ${profile.lastName}`.trim();
}

/** "+234 801 234 5678" for display; anything unexpected passes through. */
export function formatPhone(e164: string): string {
  const match = /^\+(\d{1,3})(\d{3})(\d{3})(\d{4})$/.exec(e164);
  if (!match) return e164;
  return `+${match[1]} ${match[2]} ${match[3]} ${match[4]}`;
}
