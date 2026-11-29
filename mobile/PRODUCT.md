# Product

<!-- impeccable:product-schema 1 -->

The mobile app is the main Poola product. Shared product truth (users, purpose, positioning, constraints, principles, evidence) lives in the repo-root `../PRODUCT.md`; read it first. This file holds only what is specific to the app.

## Platform

android

Android-first, with full iOS parity. One Poola look on both platforms (not a per-OS design language), built on Android/Material structure and still honouring every iOS guarantee on iPhone: safe areas, edge-swipe back, Dynamic Type, Reduce Motion, native sheets and haptics.

## Users

Account holders: anyone who logs expenses, runs a group or joins an ajo. The same person can owe and be owed. For expenses and groups, people without the app use the link view (served from `web/`). For ajo, every member needs the app.

## Product Purpose

Make shared money simple: log an expense faster than remembering it (≤5s median entry), keep a running group balance, raise a pool, and run an ajo everyone can check. The Expenses tab is the main screen: it shows people and what is owed between you, not a list of expenses. The bottom bar holds Expenses, Groups, Add expense, Ajo and Profile. Reminders and settle-up support that; they are not the lead.

## Operating Context

- Used one-handed, on the move: at the suya spot, in a hostel room, on a bus, in class. Often bright daylight outdoors, often at night indoors.
- Devices: mid- to low-end Android phones set the floor: 360dp-wide screens, modest GPUs, patchy or metered data, large system font settings. iOS gets full parity.
- WhatsApp is where links are shared; the share sheet is a first-class exit.

## Capabilities and Constraints

- Stack: Expo SDK 58, React Native 0.88, Expo Router (routes in `src/app/`), React Compiler on. Styling is typed design tokens with React Native `StyleSheet` and a `useTheme` hook; no styling library.
- Light is the default theme regardless of the system setting. A dark theme is fully specified so an in-app setting can offer it later.
- Scope follows the plan in the root PRODUCT.md. Specs: `docs/auth-spec.md`, `docs/bills-spec.md`, `docs/ajo-spec.md`.
- Split receipts: direction undecided; do not design receipt screens or components until the user decides.

## Brand Commitments

- Adapts the web brand (`web/DESIGN.md`) for daily app use: same ink, lime and paper palette, fonts and colour rules, calmer and denser than the landing page. The web's sky is not used in the app, including sign-in.
- Interface copy is English. Pidgin appears only as a reminder tone.

## Accessibility & Inclusion

- Text follows the system font size (Android font scale, iOS Dynamic Type); layouts must hold at 1.3× and above.
- Touch targets at least 48dp on Android and 44pt on iOS.
- Respect Reduce Motion / Remove animations.
- Low-end performance is an accessibility concern: no heavy blur, no continuous animation, cheap list rows.
