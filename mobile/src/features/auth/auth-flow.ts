import { router } from 'expo-router';

/**
 * How the user came in. All three verify a WhatsApp number; only the steps
 * after it differ. The backend decides new vs returning by the number, so a
 * mismatch (Log in with a new number, Sign up with a known one) never blocks:
 * the user simply lands on whichever steps they still need.
 */
export type AuthMode = 'signup' | 'login' | 'google';

export function parseMode(value: unknown): AuthMode {
  return value === 'login' || value === 'google' ? value : 'signup';
}

/** Nigerian numbers only at launch: 10 digits after +234, leading 0 dropped. */
export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('234')) return digits.slice(3);
  if (digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function isValidPhone(local: string): boolean {
  return /^[789][01]\d{8}$/.test(local);
}

/** "+234 803 123 4567" */
export function formatPhone(local: string): string {
  return `+234 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`.trim();
}

/**
 * Placeholder until the auth API is wired: after the code is verified, log in
 * goes straight to the app and the others finish their profile first. With
 * the API this reads the `onboarding` flags from the verify response instead.
 */
export function afterVerified(mode: AuthMode) {
  if (mode === 'login') {
    enterApp();
    return;
  }
  router.push({ pathname: '/auth/name', params: { mode } });
}

/** `dismissTo` the root then `replace`, so Back can't return to auth. */
export function enterApp() {
  router.dismissAll();
  router.replace('/expenses');
}
