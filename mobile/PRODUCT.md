# Product

<!-- impeccable:product-schema 1 -->

The mobile app is the main Poola product. Shared product truth (users, purpose, positioning, constraints, principles, evidence) lives in the repo-root `../PRODUCT.md`; read it first. This file holds only what is specific to the app.

## Platform

android

Android-first, with full iOS parity. One Poola look on both platforms (not a per-OS design language), built on Android/Material structure and still honouring every iOS guarantee on iPhone: safe areas, edge-swipe back, Dynamic Type, Reduce Motion, native sheets and haptics.

## Users

The creditor: the person owed money, who installs the app. Debtors never need it; they use the WhatsApp/SMS link and the debtor web view (served from `web/`).

## Product Purpose

Make splitting shared bills very easy, one-off or as a group, faster than remembering it (≤5s median entry), and always show at a glance who owes you. Reminders and settle-up support that core job; they are not the lead.

## Operating Context

- Used one-handed, on the move: at the suya spot, in a hostel room, on a bus, in class. Often bright daylight outdoors, often at night indoors.
- Devices: mid- to low-end Android phones set the floor: 360dp-wide screens, modest GPUs, patchy or metered data, large system font settings. iOS gets full parity.
- WhatsApp is where reminders and links are shared; the share sheet is a first-class exit.

## Capabilities and Constraints

- Stack: Expo SDK 58, React Native 0.88, Expo Router (routes in `src/app/`), React Compiler on. Styling is typed design tokens with React Native `StyleSheet` and a `useTheme` hook; no styling library.
- Light is the default theme regardless of the system setting. A dark theme is fully specified so an in-app setting can offer it later.
- MVP feature scope follows the root PRODUCT.md release phases.
- Split receipts: direction undecided; do not design receipt screens or components until the user decides.

## Brand Commitments

- Adapts the web "Sky & Lime" brand (`web/DESIGN.md`) for daily app use: same palette, fonts and colour rules, calmer and denser than the landing page.
- Interface copy is English. Pidgin appears only as a reminder tone the creditor can pick.

## Accessibility & Inclusion

- Text follows the system font size (Android font scale, iOS Dynamic Type); layouts must hold at 1.3× and above.
- Touch targets at least 48dp on Android and 44pt on iOS.
- Respect Reduce Motion / Remove animations.
- Low-end performance is an accessibility concern: no heavy blur, no continuous animation, cheap list rows.
