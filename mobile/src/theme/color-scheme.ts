import { Appearance } from 'react-native';

/**
 * Which scheme the app shows. Light is the default regardless of the system
 * setting; dark stays fully supported so a future in-app setting can offer it.
 */
export type SchemePreference = 'light' | 'dark' | 'system';

export const DEFAULT_SCHEME_PREFERENCE: SchemePreference = 'light';

/**
 * Apply a preference app-wide. This overrides the native appearance, so
 * `useColorScheme`, native controls and the keyboard all follow it.
 * 'system' removes the override and follows the phone's setting.
 */
export function applySchemePreference(preference: SchemePreference) {
  Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
}
