import { darkColors, lightColors, type ColorRoles } from './colors';
import { fontFamily, typeScale } from './typography';
import { motion, radius, shadow, size, space } from './tokens';

export type ColorScheme = 'light' | 'dark';

export type Theme = {
  scheme: ColorScheme;
  colors: ColorRoles;
  shadow: (typeof shadow)['light'] | (typeof shadow)['dark'];
  type: typeof typeScale;
  fontFamily: typeof fontFamily;
  space: typeof space;
  radius: typeof radius;
  size: typeof size;
  motion: typeof motion;
};

const base = { type: typeScale, fontFamily, space, radius, size, motion };

export const themes: Record<ColorScheme, Theme> = {
  light: { ...base, scheme: 'light', colors: lightColors, shadow: shadow.light },
  dark: { ...base, scheme: 'dark', colors: darkColors, shadow: shadow.dark },
};
