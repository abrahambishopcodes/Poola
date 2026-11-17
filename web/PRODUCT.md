# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Young Nigerians — university students and young professionals (Lagos, Abuja, South-West campuses; first launch market is FUTA, Akure) — who share money with friends, roommates, family, classmates and communities. Every person is one of two roles:

- **Creditor** (has the app): owed money; wants an accurate record and to get paid without awkward chasing. Personas: the roommate running a tab, the lender, the course rep collecting dues, the trip/aso-ebi organiser, the ajo lead, the shared-plan owner.
- **Debtor / member** (no app needed): reached by a WhatsApp/SMS link; wants to see exactly what they owe, verify it, and pay without being nagged.

The landing page speaks to young Nigerians broadly, not to one campus.

## Product Purpose

Poola keeps an accurate record of shared money between friends, groups and communities, and does the chasing for you. Only the person owed needs the app; everyone else gets a link to view, add, and pay. Vision line from the PRD: "Never chase money again. Poola reminds them, nicely."

Success means logging is faster than remembering (≤5s median entry), creditors get paid within days of settle-up, and both sides trust the numbers.

## Positioning

Poola sits between apps that move money (OPay, PalmPay, Kuda, Moniepoint) and apps that track obligations (Splitwise, ajo ledgers), with an open network: the other side needs only WhatsApp/SMS and any bank app.

Differentiators:
- The debtor never needs to install the app.
- Reminders are sent by Poola in the creditor's chosen tone (Friendly, Neutral, Firm, Pidgin), so the creditor is never "the bad guy".
- Itemised, shareable split receipts with a live PAID stamp.
- Running tabs with automatic netting (fewest transfers to settle everyone).
- Bank-agnostic settlement: card, bank transfer, or "paid outside the app".
- Later, on the same engine: group pots and collections with organiser dashboards, ajo/esusu circles, subscription groups.

## Operating Context

Shared costs today run on bank transfers (NIP), memory, WhatsApp chats and notebooks. Typical moments: a ₦500 suya split, roommates' groceries/gas/data, a loan to a friend, class dues for 50–200 coursemates, a 30-person trip pot, aso-ebi, a monthly ajo circle, a shared Canva/Spotify-style family plan. WhatsApp is the main social layer.

## Capabilities and Constraints

Release phases:
- **MVP:** accounts; quick-add entries with all split types (equal, exact, percentage, shares, paid fully); one-time splits and loans with due dates and instalments; ongoing and event tabs with netting and edit history; settle-up, statements, split receipts; debtor web view (view, add, pay, snooze); reminders via WhatsApp/SMS/push with tones incl. Pidgin, escalation, snooze; payments via Paystack, bank transfer, paid outside app, partial; disputes; daily summary, widget; statement history.
- **v2:** group pots and collections, organiser dashboard, export, Pro tier.
- **v3:** ajo circles with auto-debit/payout and subscription groups — require a licensed partner bank.

Hard constraints for any public claim:
- Poola is not a bank and holds no customer funds in MVP or v2; money goes straight from payer to recipient.
- No lending, no interest on IOUs, no reading bank SMS, no storing subscription credentials, no public trust scores, no budgeting.
- Respect people: reminder frequency caps, no messages at night, no public shaming, easy dispute and opt-out.
- Logging is free and unlimited forever.

Payment charges (PRD 9.1, MVP): the payment gateway fee is passed through to the payer (e.g. ₦30 on ₦2,000), optionally plus a small Poola convenience fee, shown before they pay.

Pricing (indicative, to be validated by fake-door tests): Pro ₦800–₦1,000/month or ₦7,500–₦9,000/year, students ₦500/month; organiser fee 1–1.5% capped ₦1,000–₦2,000 per pot; community dashboards ₦5,000–₦20,000 per term.

No app is live in stores yet.

**Landing page decisions (confirmed 2026-11-17):**
- Job: pre-launch interest + fake-door pricing test (Pro, organiser fees).
- No sign-up form for now. CTAs are fully designed but visual-only: clicking shows a friendly "we'll let you know at launch" state; nothing stored. Form/backend wired later.
- Scope: full vision. Ajo circles and subscription groups appear as part of the platform but clearly labelled as later releases, with no claims about holding money.

## Brand Commitments

- Name "Poola" is a placeholder; final name pending naming test and trademark checks. Keep the name easy to swap.
- Voice: "Poola reminds them, nicely." Warm, respectful, never shaming. Nigerian by default (naira, bank transfer first-class, WhatsApp-first).
- Landing page copy is English only; Pidgin appears only where the page demonstrates the Pidgin reminder tone.

## Evidence on Hand

- PRD: `Poola — Product Requirements Document.pdf` (includes reminder tone sample copy and split-receipt layout in the appendix).
- Market facts from PRD: NIP ~₦1.07 quadrillion across 11.2B transactions in 2024, ~57.7M unique users; ~157M internet subscriptions (May 2026).
- None yet: no users, testimonials, logos, press, app-store listings, or final brand assets. Do not fabricate any of these.

## Product Principles

1. The app is the one who asks — the creditor never has to be the bad guy.
2. The debtor needs nothing but a link.
3. Everything is provable: itemised receipts, edit history, reference IDs, verified account names.
4. Never hold money until a licensed partner does.
5. Quiet by default and respectful of people.
