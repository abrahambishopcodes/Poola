import { palette as p } from './palette';

/**
 * Semantic colour roles. Every component colour comes from here, so light and
 * dark resolve in one place. Contrast (WCAG) is noted where a pairing is tight.
 */
export type ColorRoles = {
  /** Screen ground. */
  background: string;
  /** Cards and grouped lists sitting on the ground. */
  surface: string;
  /** Inset rows, inputs, segmented tracks, avatar discs. */
  surfaceMuted: string;
  /** Pressed state of muted surfaces. */
  surfaceSunken: string;
  /** Sheets, menus, snackbars: things that float. */
  surfaceRaised: string;

  /** Primary text. */
  text: string;
  /** Supporting text. */
  textSoft: string;
  /** Meta, timestamps, captions, placeholders (≥4.5:1 on every surface). */
  textMute: string;
  /** Text on a filled primary action. */
  textOnPrimary: string;
  /** Text on a lime (settled) fill. */
  textOnSettled: string;
  /** Text and icons on the sky panel. */
  textOnSky: string;

  /** The main action fill. Ink in light, lime in dark. */
  primary: string;
  primaryPressed: string;

  /** Settled / paid / go. Always a fill, never text on light grounds. */
  settled: string;
  /** "Owes": text and ring only. */
  due: string;
  /** Form errors and destructive actions. */
  error: string;

  line: string;
  lineStrong: string;
  /** Focus ring and selection outline. */
  focus: string;
  /** Behind sheets and dialogs. */
  scrim: string;

  /** Sky panel gradient stops (top → bottom). Onboarding and sign-in only. */
  skyTop: string;
  skyMid: string;
  skyLow: string;

  /** Empty-state illustrations: the soft halo, the outline ink, the main fill, small accents. */
  illoHalo: string;
  illoLine: string;
  illoFill: string;
  illoAccent: string;

  /** Snackbars: an ink bar in light, a raised night bar in dark. */
  inverse: string;
  textOnInverse: string;
  /** Snackbar action: lime, which is only ever text on a dark ground. */
  actionOnInverse: string;

  /** Text on a filled destructive button. */
  textOnError: string;

  /** Loading skeleton blocks. */
  skeleton: string;

  /** Android ripple colour for pressables on neutral surfaces. */
  ripple: string;
  /** Ripple on a primary fill. */
  rippleOnPrimary: string;
};

export const lightColors: ColorRoles = {
  background: p.paper,
  surface: p.paper,
  surfaceMuted: p.paper2,
  surfaceSunken: p.paper3,
  surfaceRaised: p.paper,

  text: p.ink,
  textSoft: p.inkSoft,
  textMute: p.inkMute,
  textOnPrimary: p.lime, // 12.5:1 lime on ink: the signature button
  textOnSettled: p.ink,
  textOnSky: p.ink,

  primary: p.ink,
  primaryPressed: '#1c3a28',

  settled: p.lime,
  due: p.due, // 5.2:1 on paper, 4.8:1 on paper2; not for sunken
  error: p.error,

  line: p.line,
  lineStrong: p.lineStrong,
  focus: p.ink,
  scrim: 'rgba(15, 36, 24, 0.45)',

  skyTop: p.skyTop,
  skyMid: p.skyMid,
  skyLow: p.skyLow,

  illoHalo: 'rgba(198, 241, 53, 0.28)',
  illoLine: p.ink,
  illoFill: p.lime,
  illoAccent: p.inkMute,

  inverse: p.ink,
  textOnInverse: p.paper,
  actionOnInverse: p.lime, // 12.5:1 on ink
  textOnError: p.paper, // 6.6:1 on error
  skeleton: p.paper3,

  ripple: 'rgba(15, 36, 24, 0.08)',
  rippleOnPrimary: 'rgba(198, 241, 53, 0.18)',
};

export const darkColors: ColorRoles = {
  background: p.night0,
  surface: p.night1,
  surfaceMuted: p.night2,
  surfaceSunken: p.night1,
  surfaceRaised: p.night3,

  text: p.nightText,
  textSoft: p.nightSoft,
  textMute: p.nightMute, // 4.7:1 on raised, the tightest pairing
  textOnPrimary: p.ink,
  textOnSettled: p.ink,
  textOnSky: p.nightText,

  // On a night ground an ink button would vanish; the go-fill turns lime.
  primary: p.lime,
  primaryPressed: p.limePressed,

  settled: p.lime,
  due: p.dueBright,
  error: p.errorBright,

  line: p.nightLine,
  lineStrong: p.nightLineStrong,
  focus: p.lime,
  scrim: 'rgba(0, 0, 0, 0.6)',

  // Night sky: deep and quiet, so the panel never glares in a dark room.
  skyTop: '#0f3d73',
  skyMid: '#1b5a9c',
  skyLow: '#163a5c',

  illoHalo: 'rgba(198, 241, 53, 0.10)',
  illoLine: p.nightText,
  illoFill: p.lime,
  illoAccent: p.nightMute,

  inverse: p.night3,
  textOnInverse: p.nightText,
  actionOnInverse: p.lime,
  textOnError: p.ink,
  skeleton: p.night2,

  ripple: 'rgba(238, 243, 236, 0.10)',
  rippleOnPrimary: 'rgba(15, 36, 24, 0.14)',
};
