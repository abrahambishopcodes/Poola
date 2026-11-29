import { Easing } from 'react-native-reanimated';

/** 4pt grid. Use these, never raw numbers, for padding, margin and gap. */
export const space = {
  none: 0,
  '3xs': 2,
  '2xs': 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
} as const;

/** Everything is round, stepping down as it nests. */
export const radius = {
  /** Checkboxes, tiny marks. */
  xs: 6,
  /** Small inline chips that are not pills, thumbnails. */
  sm: 12,
  /** List rows, inputs, inset rows inside cards. */
  md: 16,
  /** Cards and grouped lists. */
  lg: 22,
  /** Bottom sheets (top corners), sky panels. */
  xl: 28,
  /** Buttons, pills, segmented controls, avatars. */
  pill: 999,
} as const;

export const size = {
  /** Minimum touch target (Android 48dp; also clears iOS 44pt). */
  touch: 48,
  buttonMd: 52,
  buttonSm: 40,
  input: 52,
  /** Two-line list row. */
  row: 64,
  avatarMd: 40,
  avatarSm: 32,
  icon: 24,
  iconSm: 20,
  pillHeight: 26,
  /** Screen side gutter, tuned for 360dp phones. */
  gutter: 16,
} as const;

/**
 * Elevation is tonal first: surfaces step up in colour. Shadow is added only
 * for the primary button, the navigation bar's raised action and things that
 * float (dialogs, snackbars, menus when built). Dark keeps one, for floating
 * things only. Shadows are long, soft and negatively spread, ink-tinted in
 * light. No grey shadows, no glows, no hard offsets.
 */
export const shadow = {
  light: {
    none: undefined,
    button: '0px 10px 24px -12px rgba(15, 36, 24, 0.6)',
    card: '0px 12px 28px -18px rgba(15, 36, 24, 0.35), 0px 1px 3px 0px rgba(15, 36, 24, 0.06)',
    floating: '0px 24px 50px -20px rgba(15, 36, 24, 0.45)',
  },
  dark: {
    none: undefined,
    button: undefined,
    card: undefined,
    floating: '0px 24px 50px -16px rgba(0, 0, 0, 0.6)',
  },
} as const;

export type ShadowLevel = keyof typeof shadow.light;

/** Motion conveys state, never decoration. Fast, out-expo, one signature moment. */
export const motion = {
  duration: {
    /** Press feedback, toggles. */
    fast: 150,
    /** Most state changes, cross-fades. */
    base: 220,
    /** Sheets, the PAID landing. */
    slow: 360,
  },
  easing: {
    out: Easing.bezier(0.16, 1, 0.3, 1),
    inOut: Easing.bezier(0.65, 0, 0.35, 1),
  },
  /** Press scale for buttons and tappable cards. */
  pressScale: 0.97,
} as const;
