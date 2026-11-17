---
name: Poola (mobile)
description: Sky & Lime adapted for a daily-use creditor app. Calmer and denser than the landing page; the brand lives in type, palette and one signature move.
colors:
  ink: "#0f2418"
  ink-soft: "#3b4d42"
  ink-mute: "#5f6f64"
  lime: "#c6f135"
  due: "#c2410c"
  error: "#b42318"
  paper: "#ffffff"
  paper-2: "#f4f7f3"
  paper-3: "#eaefe8"
  line: "#e2e8e1"
  line-strong: "#cfd8cd"
  sky-top: "#2f86ee"
  sky-mid: "#6fb3f8"
  sky-low: "#d6ebff"
  night-0: "#0a1610"
  night-1: "#10211a"
  night-2: "#172c22"
  night-3: "#1c3429"
  night-line: "#22382c"
  night-line-strong: "#2c4436"
  night-text: "#eef3ec"
  night-soft: "#b4c3b9"
  night-mute: "#8b9d91"
  due-bright: "#ff8a57"
  error-bright: "#ff7a6b"
  night-sky-top: "#0f3d73"
  night-sky-mid: "#1b5a9c"
  night-sky-low: "#163a5c"
typography:
  amount-hero:
    fontFamily: "Bricolage Grotesque"
    fontSize: "44px"
    fontWeight: 800
    lineHeight: "48px"
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  display:
    fontFamily: "Bricolage Grotesque"
    fontSize: "34px"
    fontWeight: 800
    lineHeight: "38px"
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Bricolage Grotesque"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: "32px"
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Bricolage Grotesque"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "26px"
    letterSpacing: "-0.015em"
  amount-lg:
    fontFamily: "Bricolage Grotesque"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: "28px"
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  title-sm:
    fontFamily: "Geist"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "22px"
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Geist"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "24px"
  body-sm:
    fontFamily: "Geist"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "Geist"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "20px"
  label-sm:
    fontFamily: "Geist"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "18px"
  caption:
    fontFamily: "Geist"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: "16px"
    letterSpacing: "0.01em"
  pill:
    fontFamily: "Geist"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: "16px"
    letterSpacing: "0.04em"
  amount:
    fontFamily: "Geist"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "22px"
    fontFeature: "tnum"
  amount-sm:
    fontFamily: "Geist"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: "20px"
    fontFeature: "tnum"
  mono:
    fontFamily: "Geist Mono"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "18px"
rounded:
  md: "16px"
  lg: "22px"
  xl: "28px"
  pill: "999px"
spacing:
  3xs: "2px"
  2xs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
  3xl: "40px"
  4xl: "48px"
  5xl: "64px"
  gutter: "16px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.lime}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  button-primary-dark:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  button-primary-sm:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.lime}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  button-outline:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  button-ghost:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "52px"
  button-danger:
    textColor: "{colors.error}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  icon-button:
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "48px"
  icon-button-tonal:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "48px"
  pill-paid:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.ink}"
    typography: "{typography.pill}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "26px"
  pill-owes:
    textColor: "{colors.due}"
    typography: "{typography.pill}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "26px"
  pill-part:
    textColor: "{colors.ink-mute}"
    typography: "{typography.pill}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "26px"
  pill-pending:
    textColor: "{colors.ink-mute}"
    typography: "{typography.pill}"
    rounded: "{rounded.pill}"
    padding: "0 12px"
    height: "26px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "16px"
  card-dark:
    backgroundColor: "{colors.night-1}"
    textColor: "{colors.night-text}"
    rounded: "{rounded.lg}"
    padding: "16px"
  list-row:
    textColor: "{colors.ink}"
    typography: "{typography.title-sm}"
    padding: "12px 16px"
    height: "64px"
  text-field:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "52px"
  segmented-track:
    backgroundColor: "{colors.paper-2}"
    rounded: "{rounded.pill}"
    padding: "4px"
  segmented-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.lime}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.pill}"
    height: "40px"
  avatar:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-soft}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.pill}"
    size: "40px"
  avatar-sm:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-soft}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    size: "32px"
  sky-panel:
    backgroundColor: "{colors.sky-mid}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "24px"
---

# Design System: Poola (mobile)

## Overview

**Creative North Star: "Sky & Lime, Daily"**

The landing page's Sky & Lime, put to work. This is the creditor's everyday tool, used one-handed on a bus, at the suya spot, in bright sun and in a dark hostel room, so the brand steps back from layout and controls and lives in three places only: the type (Bricolage Grotesque shouting screen titles and headline amounts), the palette (forest ink, one acid lime that means settled, rust for Owes), and one signature move (the PAID pill landing). Everything else is calm, dense and conventional enough to be operated without thought.

Screens are paper (or night forest) grounds with 16dp gutters, grouped lists in hairline-ringed cards, 64dp two-line rows, and pills for every control. Depth is tonal: surfaces step in colour, rings are hairlines, and the only shadow is a soft ink-tinted one on the primary button and on things that float, in light mode only. The sky survives as a single inset gradient panel reserved for onboarding and empty states. One Poola look runs on both Android and iOS, respecting each platform's conventions (Android ripple, system back, safe areas, 48dp targets, system font scaling).

The mobile system adapts the parent `web/DESIGN.md` rather than copying it. Carried over: the palette and its rules, the font trio and their jobs, tabular naira, pills, round containers stepping down as they nest, ink-tinted soft shadows, the PAID landing. Changed: a dark scheme exists; Ink Mute is darkened (web #66756b to #5f6f64) to hold 4.5:1 on every light surface; a separate error red exists; no tilted lime highlight block on app screens; type sizes are fixed sp roles rather than fluid clamps; motion is shorter and haptic-backed.

**Key Characteristics:**
- Forest ink type on paper in light; night-forest grounds with pale green-grey type in dark. Light is the default regardless of the system setting; dark is fully specified and ships behind a future in-app setting (`applySchemePreference` in `src/theme/color-scheme.ts`).
- Lime is the settled/go fill: lime label on an ink primary button in light, lime fill with an ink label in dark.
- Rust Owes is text plus a 30% ring, never a fill; form errors use a separate red because owing is not an error.
- Bricolage Grotesque only for screen titles and headline amounts; Geist for every label, row, button and paragraph; Geist Mono only for IDs and short links.
- Pills for every control; cards 22dp, rows and inputs 16dp, sky panel 28dp.
- Tonal elevation with hairline rings; ink-tinted soft shadow only on the primary button and floating things, light mode only.
- One signature moment: the PAID pill stamps in with a success haptic; Reduce Motion skips the stamp.

## Colors

Forest ink, one acid lime and a rust, on faintly green-grey paper by day and a night forest after dark. Components never read raw colours: every colour reaches the screen through a semantic role that resolves per scheme.

### Primary
- **Forest Ink** (ink): in light, all primary text, the primary button fill, the active segment, the focus ring, cursor and text selection. In dark it inverts into the label on lime fills (primary button, active segment, PAID pill). It is the app's voice.

### Secondary
- **Acid Lime** (lime): a fill that means settled or go. The PAID pill in both schemes; the primary button's label on ink in light (12.5:1) and the primary button's fill in dark; the active segment's label in light; the focus ring and selection colour in dark. Never text on paper or sky.

### Tertiary
- **Due Rust** (due; due-bright in dark): the Owes status only, as text with a 30% ring of itself. 5.2:1 on paper and 4.8:1 on paper-2, so it never sits on paper-3. In dark it brightens (8.0:1 down to 5.7:1 across night grounds).
- **Error Red** (error; error-bright in dark): form errors and destructive actions only (field ring, error caption, danger button). Kept distinct from Due Rust so an unpaid tab never reads as a mistake.
- **Deep Sky, Mid Sky, Haze** (sky-top, sky-mid, sky-low): the three stops of the sky panel gradient. In dark they become a deep, quiet night sky (night-sky-top, night-sky-mid, night-sky-low) so the panel never glares in a dark room.

### Neutral
- **Paper** (paper): the light screen ground, cards and anything raised.
- **Paper Tint** (paper-2): inputs, segmented tracks, secondary buttons, tonal icon buttons, avatar discs.
- **Paper Sunk** (paper-3): pressed and sunken muted surfaces.
- **Ink Soft** (ink-soft): supporting text, field labels, avatar initials, inactive segment labels (9.0:1).
- **Ink Mute** (ink-mute): meta, timestamps, captions, placeholders, Part and Pending pill text, chevrons (5.3 / 4.9 / 4.6:1 on paper / paper-2 / paper-3).
- **Hairline** (line) and **Hairline Strong** (line-strong): card rings, inset dividers, footer rule, outline-button and Part-pill rings.
- **Night Forest** (night-0 ground, night-1 card, night-2 muted, night-3 raised), **Night Line** and **Night Line Strong**, **Night Text / Soft / Mute** (night-text, night-soft, night-mute): the dark scheme. Text runs 16.4:1 down to 11.9:1; night-mute is tightest at 4.7:1 on night-3.

### Named Rules
**The Lime Means Settled Rule.** Lime is a fill that means settled or go. It is text or icon colour only on Forest Ink; on paper or sky it is never text.

**The Owing Is Not An Error Rule.** Owes is Due Rust as text plus a ring, never a fill and never red. Error Red belongs to forms and destructive actions alone.

**The Roles Not Hex Rule.** Components read `useTheme().colors` roles (text, textMute, primary, settled, due, error, surfaceMuted...), never the raw palette, so light and dark resolve in one place.

**The Ink Everywhere Rule.** Type is Forest Ink or its two tints in light (night-text and its tints in dark). No blue text, no coloured links.

## Typography

**Display Font:** Bricolage Grotesque, 800 and 700 (loaded per weight; system face only as a load-failure fallback)
**Body Font:** Geist, 400 / 500 / 600 / 700
**Label/Mono Font:** Geist Mono 500, only for reference IDs and short links

**Character:** The chunky grotesque shouts the few things a screen is about (its title, the big balance); the precise neutral sans explains and operates everything else.

Every weight is its own named face (Bricolage-800, Geist-600...) and styles pick the face by name, never by fontWeight, because Android does not map weights onto custom families reliably. Text reaches the screen only through the `Text` component with a role; sizes follow the system font size, with caps on the large roles.

### Hierarchy
- **Amount Hero** (Bricolage 800, 44/48, -0.03em, tabular, scale cap 1.3): the big balance on Home and an entry's total. One per screen.
- **Display** (Bricolage 800, 34/38, -0.04em, cap 1.3): onboarding and empty-state headlines, usually on the sky panel.
- **Headline** (Bricolage 800, 26/32, -0.03em, cap 1.5): top-level screen titles.
- **Title** (Bricolage 700, 20/26, -0.015em, cap 1.6): section headings, sheet and detail-screen titles.
- **Amount Large** (Bricolage 800, 24/28, -0.02em, tabular, cap 1.5): an amount inside a card or summary.
- **Title Small** (Geist 600, 16/22): list-row names, card headings.
- **Body** (Geist 400, 16/24) and **Body Small** (Geist 400, 14/20): paragraphs, row subtitles.
- **Label** (Geist 600, 16/20): button labels. **Label Small** (Geist 500, 14/18): small buttons, segments, field labels.
- **Caption** (Geist 500, 12/16, +0.01em): timestamps, meta, helper and error text.
- **Pill** (Geist 700, 12/16, +0.04em, cap 1.6): status pills. PAID is set uppercase; the others are sentence case.
- **Amount / Amount Small** (Geist 600, 16/22 and 14/20, tabular): inline amounts in rows and sentences.
- **Mono** (Geist Mono 500, 13/18): reference IDs and short links.

### Named Rules
**The Bricolage Only Shouts Rule.** Bricolage Grotesque sets screen titles, section titles and headline amounts. Rows, buttons, labels and paragraphs are Geist.

**The Tabular Naira Rule.** Every amount goes through the naira formatter and the `Amount` component: ₦ sign, thousands separators, kobo only when non-zero, a true minus sign, tabular figures, spoken as "12,500 naira" to screen readers. Amounts are never mono.

**The Mono Is For IDs Rule.** Geist Mono appears only on reference IDs and short links.

## Layout

A single scrolling column on a themed ground with 16dp side gutters, tuned for 360dp phones. Screen content starts 16dp below the stack header and stacks its blocks 24dp apart; the bottom clears the safe area (at least 16dp) plus 16dp. A screen's primary action pins to a footer above the system bar, separated by a top hairline, with 12dp above it.

Spacing is a 4pt grid (2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64); raw numbers are not used for padding, margin or gap. Density is operational: 64dp two-line rows grouped in cards, 52dp buttons and inputs, 12dp gaps inside rows. Every touch target reaches 48dp; controls that draw smaller (40dp small buttons, 40dp segments) extend their hit area or sit in padding that makes up the difference.

Navigation is a native stack: flat header on the screen ground (no header shadow), Bricolage 700 title, minimal back button, system back and edge-swipe honoured.

### Named Rules
**The 48dp Rule.** Nothing tappable is smaller than 48 x 48dp to the finger, whatever it draws.

## Elevation & Depth

Tonal first. In light, the ground and cards are both paper; cards separate with a 1dp hairline ring, and inset elements step down to paper-2 and paper-3. In dark, surfaces step up in lightness (night-0 ground, night-1 card, night-2 muted, night-3 raised) and shadows disappear except on floating things. There is no blur anywhere: mid and low-end Android set the floor.

### Shadow Vocabulary
- **Button** (`0px 10px 24px -12px rgba(15,36,24,0.6)`): the primary button at rest, light only.
- **Card** (`0px 12px 28px -18px rgba(15,36,24,0.35), 0px 1px 3px 0px rgba(15,36,24,0.06)`): a lifted card floating over a sky panel, light only.
- **Floating** (`0px 24px 50px -20px rgba(15,36,24,0.45)`; dark `0px 24px 50px -16px rgba(0,0,0,0.6)`): reserved for sheets, menus and the FAB, which are not built yet.

### Named Rules
**The Tonal Elevation Rule.** Containers are flat with a hairline ring; depth comes from tone. A shadow appears only on the primary button and on things that float.

**The Soft Daylight Rule.** Shadows are ink-tinted, long, diffuse and negatively spread, and exist in light mode only (dark keeps one black shadow for floating surfaces). No grey shadows, no glows, no hard offsets.

## Shapes

Everything is round, stepping down as it nests: sky panel 28dp, cards and grouped lists 22dp, inputs and inset rows 16dp, and full pills for every button, icon button, status pill, segmented track and segment, and avatar. Rings are 1dp hairlines; the Pending pill's ring is dashed; inputs carry a 2dp ring that is transparent at rest and turns ink (lime in dark) on focus or red on error. Nothing tilts on app screens.

### Named Rules
**The Pills For Every Control Rule.** If it is a control (button, chip, segment, status), it is a full pill.

## Components

Every pressable builds on one press primitive: Android ripple clipped to the shape (ink 8% on neutral surfaces, lime 18% on an ink primary in light, ink 14% on lime in dark), a scale to 0.97 on press (150ms in, 220ms out, out-expo), skipped under Reduce Motion and off for full-width rows, and an optional light haptic tick for commits.

### Buttons
Round and confident. One primary per screen.
- **Shape:** full pill; 52dp tall with 24dp padding, or 40dp with 16dp padding for small (hit area still 48dp).
- **Primary:** ink fill with a lime Label in light, plus the button shadow; lime fill with an ink label in dark, no shadow. Optional leading icon and, for forward actions only, a trailing arrow. Light haptic on press.
- **Secondary:** paper-2 tonal fill, ink label. Supporting actions.
- **Outline:** 1dp line-strong ring, ink label. Alternatives beside a primary.
- **Ghost:** label only, 12dp padding. Low-stakes actions in toolbars and rows.
- **Danger:** 1dp error ring, error label. Destructive actions, always confirmed.
- **Disabled / loading:** 45% opacity; loading swaps the label for a spinner in the label colour.
- **Icon button:** 48dp round, ink icon, plain or paper-2 tonal; an accessible label is required.

### Chips
- **Status pills** (26dp tall, at least 60dp wide, 12dp padding, Pill type): PAID is a lime fill with an uppercase ink label; Owes is rust text with a 30% rust ring; Part is ink-mute text with a line-strong ring; Pending is ink-mute text with a dashed hairline ring. Labels are one word.
- **Segmented control:** paper-2 pill track with 4dp padding and 4dp gaps; 2 to 4 segments, each 40dp tall; the active segment is a primary pill (ink with lime label in light, lime with ink label in dark), inactive labels ink-soft. A selection haptic on change.

### Cards / Containers
- **Corner Style:** 22dp.
- **Background:** surface (paper in light, night-1 in dark).
- **Shadow Strategy:** none by default; the Card shadow only when lifted over a sky panel, light only.
- **Border:** 1dp hairline ring.
- **Internal Padding:** 16dp, 24dp for large, none for grouped lists, whose rows pad themselves and are separated by hairlines inset 68dp so they start after the avatar. Cards never nest.

### List rows
The workhorse for people, entries and settings. 64dp minimum, 16dp horizontal and 12dp vertical padding, 12dp gaps: optional leading avatar, a Title Small name over a Body Small ink-mute subtitle (one line each, truncated), trailing amount and status pill stacked right with 4dp between, and an ink-mute chevron when the row opens a detail screen. Rows ripple but do not scale.

### Avatars
Initials (first and last) in ink-soft on a paper-2 disc, 40dp (Label Small) or 32dp (Caption). No photos.

### Inputs / Fields
- **Style:** Label Small ink-soft label above, 8dp gap; a 52dp paper-2 field with 16dp radius and 16dp padding; Body text, ink-mute placeholder. Amount fields carry an ink-mute ₦ prefix and set their value in the Amount role.
- **Focus:** the 2dp ring turns ink in light, lime in dark; cursor matches.
- **Error / Disabled:** the ring turns error red and the hint below is replaced by an error caption that names the problem and the fix, announced politely. Disabled fields drop to 50% opacity.

### Icons
One semantic icon set mapped to SF Symbols on iOS and Material Symbols on Android, 24dp (20dp inside buttons), coloured only by text roles. New icons are added to the map, never inlined.

### Navigation
A native stack with a flat header on the screen ground, Bricolage 700 title, ink tint, minimal back. Tab bar and other shells are not built yet.

### Sky Panel
The brand moment: an inset 28dp panel of daytime sky (deep night sky in dark), a vertical CSS gradient (top, mid at 55%, low) with 24dp padding, holding Display headline, body and a primary action. Onboarding, sign-in and empty states only, never on working screens. Ink on sky-top is 4.48:1, so small text sits in the panel's lower, lighter half.

### PAID landing (signature)
At the instant something becomes paid, the PAID pill stamps in: after an 80ms delay it fades in (144ms) while scaling from 1.5x down past 0.94 and settling at 1 (two 216ms phases, out-expo), with a success haptic. It fires only on that transition, never on lists that merely show paid items. Under Reduce Motion the haptic remains and the stamp is skipped.

## Do's and Don'ts

### Do:
- **Do** read colours from semantic roles via `useTheme()` and build styles with `makeStyles`; never import the raw palette into a component.
- **Do** ship light and dark together and check both; dark mode moves the go-fill to lime with an ink label.
- **Do** use lime only as a fill meaning settled or go, or as text on Forest Ink.
- **Do** set Owes as Due Rust text with a 30% ring, and keep Error Red for forms and destructive actions.
- **Do** set every amount through the `Amount` component: ₦, tabular figures, true minus, spoken naira.
- **Do** keep Bricolage Grotesque to screen titles, section titles and headline amounts; everything else is Geist.
- **Do** make every control a pill and every touch target at least 48dp.
- **Do** honour Reduce Motion: the press scale and the PAID stamp switch off.
- **Do** keep motion to state changes at 150 / 220 / 360ms on out-expo.
- **Do** write interface copy in English; Pidgin appears only as a reminder tone.

### Don't:
- **Don't** fill anything with Due Rust or colour owing as an error.
- **Don't** set lime text on paper or sky.
- **Don't** use the sky panel on working screens.
- **Don't** add the web's tilted lime highlight block, or any eyebrow, kicker or overline above a heading.
- **Don't** use blur, continuous or looping animation, or grey shadows, glows and hard offsets.
- **Don't** add shadows in dark mode except on floating surfaces.
- **Don't** use Geist Mono for amounts, labels or headings.
- **Don't** set sizes or weights directly; pick a type role.
- **Don't** design split receipts, receipt IDs or receipt PAID stamps; that direction is undecided.

## Open gaps

Not yet designed or built, so not part of the system: snackbar, bottom sheet, tab bar / navigation shell, switch and checkbox, skeleton loading, empty-state patterns beyond the sky panel. The Floating shadow and scrim roles are reserved for sheets and menus. Dark mode and large font scales have only been checked on a web render; they still need an Android emulator or device pass.
