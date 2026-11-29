/**
 * Raw Sky & Lime brand colours. Components never import this file:
 * they read semantic roles from `useTheme().colors`, which resolve per scheme.
 * Source of truth for the brand: web/DESIGN.md.
 */
export const palette = {
  // Forest ink: the voice. All type in light, all grounds in dark.
  ink: '#0f2418',
  inkSoft: '#3b4d42',
  // Darkened from web's #66756b so it holds 4.5:1 on every light surface.
  inkMute: '#5f6f64',

  // Acid lime: a fill that means settled or go.
  lime: '#c6f135',
  limePressed: '#b3dc22',

  // Sky: onboarding and sign-in only.
  skyTop: '#2f86ee',
  skyMid: '#6fb3f8',
  skyLow: '#d6ebff',

  // Paper and its faintly green-grey neutrals.
  paper: '#ffffff',
  paper2: '#f4f7f3',
  paper3: '#eaefe8',
  line: '#e2e8e1',
  lineStrong: '#cfd8cd',

  // Due rust: "Owes" only. Never a fill.
  due: '#c2410c',
  dueBright: '#ff8a57',

  // Error red: form errors and destructive actions. Distinct from Owes,
  // because owing money is not an error.
  error: '#b42318',
  errorBright: '#ff7a6b',

  // Night: the forest at night, for the dark scheme.
  night0: '#0a1610',
  night1: '#10211a',
  night2: '#172c22',
  night3: '#1c3429',
  nightLine: '#22382c',
  nightLineStrong: '#2c4436',
  nightText: '#eef3ec',
  nightSoft: '#b4c3b9',
  nightMute: '#8b9d91',
} as const;
