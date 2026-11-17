import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

/**
 * Which scheme the app shows. Light is the default regardless of the system
 * setting; dark stays fully supported so a future in-app setting can offer it.
 */
export type SchemePreference = 'light' | 'dark' | 'system';

export const DEFAULT_SCHEME_PREFERENCE: SchemePreference = 'light';

let current: SchemePreference = DEFAULT_SCHEME_PREFERENCE;
const listeners = new Set<() => void>();

/**
 * Apply a preference app-wide. `useTheme` re-renders with it on every
 * platform. Where the native override exists (iOS, Android) it also sets the
 * app's appearance, so the keyboard and native pickers match. React Native
 * Web has no override, so there only our own components follow it.
 */
export function applySchemePreference(preference: SchemePreference) {
  current = preference;
  if (typeof Appearance.setColorScheme === 'function') {
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getPreference = () => current;

/** The active preference; re-renders when it changes. */
export function useSchemePreference(): SchemePreference {
  return useSyncExternalStore(subscribe, getPreference, getPreference);
}
