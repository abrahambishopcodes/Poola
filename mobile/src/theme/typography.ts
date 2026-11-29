import type { TextStyle } from 'react-native';

import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from '@expo-google-fonts/geist';
import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono';

/**
 * One family name per weight. Android does not map fontWeight onto a custom
 * family reliably, so styles pick the face by name and never set fontWeight.
 */
export const fontFamily = {
  display: 'Bricolage-800',
  displayBold: 'Bricolage-700',
  regular: 'Geist-400',
  medium: 'Geist-500',
  semibold: 'Geist-600',
  bold: 'Geist-700',
  mono: 'GeistMono-500',
} as const;

/** Passed to `useFonts` in the root layout. */
export const fontAssets = {
  [fontFamily.display]: BricolageGrotesque_800ExtraBold,
  [fontFamily.displayBold]: BricolageGrotesque_700Bold,
  [fontFamily.regular]: Geist_400Regular,
  [fontFamily.medium]: Geist_500Medium,
  [fontFamily.semibold]: Geist_600SemiBold,
  [fontFamily.bold]: Geist_700Bold,
  [fontFamily.mono]: GeistMono_500Medium,
};

type TypeRole = Pick<
  TextStyle,
  'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing' | 'fontVariant'
> & {
  /** Cap on system font scaling for this role. Undefined = no cap. */
  maxFontSizeMultiplier?: number;
};

/** letterSpacing in RN is absolute points; convert from em like the web. */
const em = (size: number, value: number) => Math.round(size * value * 100) / 100;

const tabular: TextStyle['fontVariant'] = ['tabular-nums'];

/**
 * Type roles. Sizes are in sp/pt and follow the system font size.
 * Bricolage only shouts: screen titles and headline amounts. Geist does every
 * label, list row, button and paragraph. Ratio is ~1.2 per step.
 */
export const typeScale = {
  /** The big balance on a main screen and an expense's total. One per screen. */
  amountHero: {
    fontFamily: fontFamily.display,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: em(44, -0.03),
    fontVariant: tabular,
    maxFontSizeMultiplier: 1.3,
  },
  /** Onboarding and empty-state headlines. */
  display: {
    fontFamily: fontFamily.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: em(34, -0.04),
    maxFontSizeMultiplier: 1.3,
  },
  /** Top-level screen titles. */
  headline: {
    fontFamily: fontFamily.display,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: em(26, -0.03),
    maxFontSizeMultiplier: 1.5,
  },
  /** Section headings, sheet titles, detail-screen titles. */
  title: {
    fontFamily: fontFamily.displayBold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: em(20, -0.015),
    maxFontSizeMultiplier: 1.6,
  },
  /** Amount inside a card or summary (not the hero). */
  amountLg: {
    fontFamily: fontFamily.display,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: em(24, -0.02),
    fontVariant: tabular,
    maxFontSizeMultiplier: 1.5,
  },
  /** List-row names, card headings. */
  titleSm: {
    fontFamily: fontFamily.semibold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: em(16, -0.005),
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  bodySm: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  /** Button labels. */
  label: {
    fontFamily: fontFamily.semibold,
    fontSize: 16,
    lineHeight: 20,
  },
  /** Chips, segmented controls, small buttons, field labels. */
  labelSm: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    lineHeight: 18,
  },
  /** Timestamps, meta lines, helper text. */
  caption: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: em(12, 0.01),
  },
  /** Status pills (PAID, Owes). */
  pill: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: em(12, 0.04),
    maxFontSizeMultiplier: 1.6,
  },
  /** Inline amounts in rows and sentences. */
  amount: {
    fontFamily: fontFamily.semibold,
    fontSize: 16,
    lineHeight: 22,
    fontVariant: tabular,
  },
  amountSm: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 20,
    fontVariant: tabular,
  },
  /** Reference IDs and short links only. Never amounts or labels. */
  mono: {
    fontFamily: fontFamily.mono,
    fontSize: 13,
    lineHeight: 18,
  },
} satisfies Record<string, TypeRole>;

export type TypeVariant = keyof typeof typeScale;
