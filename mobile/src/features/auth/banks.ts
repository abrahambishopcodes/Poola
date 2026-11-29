import { useSyncExternalStore } from 'react';

// Placeholder list until GET /v1/banks is wired.
export const BANKS = [
  'Access Bank',
  'Ecobank',
  'Fidelity Bank',
  'First Bank',
  'FCMB',
  'GTBank',
  'Kuda',
  'Moniepoint',
  'Opay',
  'PalmPay',
  'Polaris Bank',
  'Stanbic IBTC',
  'Sterling Bank',
  'UBA',
  'Union Bank',
  'Wema Bank',
  'Zenith Bank',
] as const;

/**
 * The bank chosen on the picker screen, read back by the bank step. A tiny
 * module store because the picker is its own route and returns with Back.
 */
let selected: string | undefined;
const listeners = new Set<() => void>();

export function selectBank(name: string | undefined) {
  selected = name;
  listeners.forEach((l) => l());
}

export function useSelectedBank() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => selected,
  );
}
