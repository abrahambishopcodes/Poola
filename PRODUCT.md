# Product

<!-- impeccable:product-schema 1 -->

Shared product truth for every Poola project. App-specific facts live in `mobile/PRODUCT.md` (the main product) and `web/PRODUCT.md` (landing page).

## Users

Young Nigerians — university students and young professionals (Lagos, Abuja, South-West campuses; first launch market is FUTA, Akure) — who share money with friends, roommates, family, classmates and communities.

People are not fixed as creditors or debtors. Who owes whom is worked out from each bill or round, and the same person can owe in one place and be owed in another.

- **Account holder** (has the app): logs bills, runs groups and joins ajo. Personas: the roommate splitting everyday costs, the trip organiser, the ajo lead, and later the course rep, the lender and the shared-plan owner.
- **Person without an account** (bills only): reached by a WhatsApp/SMS link; wants to see exactly what they owe, check it and know where to pay. In a group they can also add bills through the link.

Ajo is different: every member needs the app.

## Product Purpose

Poola is a shared money management platform: the go-to place whenever managing money involves more than one person (confirmed 2026-11-24). It keeps an accurate record everyone can check, shows who owes whom, and makes settling up simple.

It starts with three features:

1. **Individual bills:** split one bill, once, with anyone.
2. **Group bills:** a group that keeps adding bills, with one running balance until it settles up.
3. **Ajo/esusu:** a rotation where members pay each other directly and Poola tracks every round.

Bill splitting is where it starts, not all it is. Reminders are a supporting feature and never the headline. The PRD vision line "Never chase money again. Poola reminds them, nicely." is not the lead message.

Test for new features: does this money involve more than one person? If not, it doesn't belong.

Success means logging is faster than remembering (≤5s median entry), people are paid within days of settling up, and everyone trusts the numbers.

## Positioning

Poola covers shared money in one place. It sits between apps that move money (OPay, PalmPay, Kuda, Moniepoint) and apps that track obligations (Splitwise, ajo ledgers), with an open network: for bills, the other side needs only WhatsApp/SMS and any bank app.

Differentiators, in order of importance:
- Splitting is effortless: any bill, any split type (equal, exact, percentage, shares, they owe all), with one person or a whole group.
- You always know who owes you and who you owe: group balances with automatic netting (fewest payments to settle everyone) and a clear record.
- For bills, the other side never needs to install the app.
- Ajo everyone can check: agreed order and terms, every contribution recorded, and clear rules for missed payments.
- Bank-agnostic: people pay each other from any bank. Card and in-app payments come later.
- Supporting: push notifications for ajo from the start; later, reminders in a chosen tone (Friendly, Neutral, Firm, Pidgin).
- Itemised, shareable split receipts with a live PAID stamp (receipt direction still undecided; see Capabilities and Constraints).
- Later: group pots and collections with organiser dashboards, shared subscriptions.

## Operating Context

Shared costs today run on bank transfers (NIP), memory, WhatsApp chats and notebooks. Typical moments: a ₦500 suya split, roommates' groceries/gas/data, a loan to a friend, class dues for 50–200 coursemates, a 30-person trip pot, aso-ebi, a monthly ajo circle, a shared Canva/Spotify-style family plan. WhatsApp is the main social layer.

## Capabilities and Constraints

Release phases (reordered 2026-11-24; replaces the PRD's MVP/v2/v3 order):
- **Start:** accounts with a verified bank account in onboarding; individual bills; group bills (`BillGroup`) with netting, edit history and manual settle-up; view links, and adding group bills by link; payments made directly and recorded; bill photos; ajo/esusu tracking with push notifications. Specs: `docs/auth-spec.md`, `docs/bills-spec.md`, `docs/ajo-spec.md`.
- **Next (order not decided):** Paystack payments, WhatsApp/SMS reminders with tones, disputes, loans with due dates and instalments, automatic settle-up, offline sync, widget.
- **Later:** group pots and collections, organiser dashboard, export, Pro tier, recurring bills.
- **With a licensed partner bank:** virtual accounts, ajo auto-debit and payout, daily ajo, shared subscriptions with auto-debit.

Words: use **group** (not "tab"), **bill** (not "entry"), and for ajo **lead**, **recipient**, **hand** and **round**.

Hard constraints for any public claim:
- Poola is not a bank and holds no customer funds until a licensed partner does. Until then, money goes straight from payer to recipient, including ajo.
- Poola doesn't guarantee or recover ajo money. Ajo needs legal review before launch.
- No lending, no interest on IOUs, no reading bank SMS, no storing subscription credentials, no public trust scores, no budgeting.
- Respect people: reminder frequency caps, no messages at night, no public shaming, easy dispute and opt-out.
- Logging is free and unlimited forever.

Payment charges (PRD 9.1, once Paystack payments ship): the payment gateway fee is passed through to the payer (e.g. ₦30 on ₦2,000), optionally plus a small Poola convenience fee, shown before they pay.

Pricing (indicative, to be validated by fake-door tests): Pro ₦800–₦1,000/month or ₦7,500–₦9,000/year, students ₦500/month; organiser fee 1–1.5% capped ₦1,000–₦2,000 per pot; community dashboards ₦5,000–₦20,000 per term.

Open decision: how split receipts work (layout, reference IDs, PAID stamp). Do not commit to a receipt design until the user decides.

No app is live in stores yet.

## Brand Commitments

- Name "Poola" is a placeholder; final name pending naming test and trademark checks. Keep the name easy to swap.
- Voice: warm, plain and quick, never shaming. Lead with managing shared money together, shown through bills, groups and ajo; mention reminders only as a supporting benefit. Nigerian by default (naira, bank transfer first-class, WhatsApp-first).
- Copy is English; Pidgin appears only as the Pidgin reminder tone (and where a surface demonstrates it).
- Visual brand "Sky & Lime" is defined in `web/DESIGN.md`; `mobile/DESIGN.md` adapts it for the app.

## Evidence on Hand

- PRD: `Poola — Product Requirements Document.pdf`. Where it differs from this file or `docs/`, these win (includes reminder tone sample copy and split-receipt layout in the appendix).
- Market facts from PRD: NIP ~₦1.07 quadrillion across 11.2B transactions in 2024, ~57.7M unique users; ~157M internet subscriptions (May 2026).
- None yet: no users, testimonials, logos, press, app-store listings, or final brand assets. Do not fabricate any of these.

## Product Principles

1. If money involves more than one person, Poola makes it simple.
2. Splitting a bill is easier than doing the maths yourself.
3. You always know who owes you, who you owe, and how much.
4. For bills, the other side needs nothing but a link. For ajo, everyone agrees in the app first.
5. Everything is provable: itemised records, edit history, verified account names.
6. When someone needs a nudge, the app asks. Quiet by default and respectful of people.
7. Never hold money until a licensed partner does.
