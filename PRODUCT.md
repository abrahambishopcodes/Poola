# Product

<!-- impeccable:product-schema 1 -->

Shared product truth for every Poola project. App-specific facts live in `mobile/PRODUCT.md` (the main product) and `web/PRODUCT.md` (landing page).

## Users

Young Nigerians — university students and young professionals (Lagos, Abuja, South-West campuses; first launch market is FUTA, Akure) — who share money with friends, roommates, family, classmates and communities.

People are not fixed as creditors or debtors. Who owes whom is worked out from the expenses they share, and the same person can owe in one place and be owed in another.

- **Account holder** (has the app): logs expenses, runs groups and joins ajo. Personas: the roommate splitting everyday costs, the trip organiser, the course rep collecting dues, the ajo organizer, and later the lender and the shared-plan owner.
- **Person without an account** (expenses and groups): reached by a WhatsApp/SMS link; wants to see exactly what they owe, check it and know where to pay. In an expense group they can also add expenses through the link.

Ajo is different: every member needs the app.

## Product Purpose

Poola is a shared money management platform: the go-to place whenever managing money involves more than one person (confirmed 2026-11-24). It keeps an accurate record everyone can check, shows who owes whom, and makes settling up simple.

It starts with four features (reworked 2026-11-24):

1. **Expenses:** log a shared cost with anyone. The main screen shows people, with one balance per person across all the expenses you share.
2. **Expense groups:** members keep logging costs together, with balances kept separate from personal ones, until the group settles up.
3. **Contribution groups:** members pay towards a pool, either a fixed target shared among them or a fixed amount each.
4. **Ajo/esusu:** everyone pays each cycle, and one number collects the whole pot.

Splitting expenses is where it starts, not all it is. Reminders are a supporting feature and never the headline. The PRD vision line "Never chase money again. Poola reminds them, nicely." is not the lead message.

Test for new features: does this money involve more than one person? If not, it doesn't belong.

Success means logging is faster than remembering (≤5s median entry), people are paid within days of settling up, and everyone trusts the numbers.

## Positioning

Poola covers shared money in one place. It sits between apps that move money (OPay, PalmPay, Kuda, Moniepoint) and apps that track obligations (Splitwise, ajo ledgers), with an open network: for expenses and groups, the other side needs only WhatsApp/SMS and any bank app.

Differentiators, in order of importance:
- Splitting is effortless: any expense, any split type (equal, exact, percentage, shares, they owe all), with one person or a whole group.
- You always know who owes you and who you owe: one balance per person, group balances with Simplify payments, and a clear record.
- For expenses and groups, the other side never needs to install the app.
- Collections everyone can check: who has paid, how much is raised and what is left.
- Ajo everyone can check: every number, contribution and payout recorded, with payments confirmed by the organizer and payouts by the recipient.
- Bank-agnostic: people pay from any bank. Paying in the app is part of the plan.
- Supporting: push notifications for ajo, and reminders in a chosen tone (Friendly, Neutral, Firm, Pidgin).
- Itemised, shareable split receipts with a live PAID stamp (receipt direction still undecided; see Capabilities and Constraints).
- Later: organiser dashboards, shared subscriptions.

## Operating Context

Shared costs today run on bank transfers (NIP), memory, WhatsApp chats and notebooks. Typical moments: a ₦500 suya split, roommates' groceries/gas/data, a loan to a friend, class dues for 50–200 coursemates, a 30-person trip pot, aso-ebi, a monthly ajo circle, a shared Canva/Spotify-style family plan. WhatsApp is the main social layer.

## Capabilities and Constraints

Plan (updated 2026-11-25; replaces the original PRD's MVP/v2/v3 order):
- **Building now:** accounts with a verified bank account in onboarding; expenses and one balance per person; expense groups with edit history, Simplify payments and manual settle-up; contribution groups; balance and group links, and adding group expenses by link; payments made directly and recorded; expense photos; ajo/esusu (daily, weekly, every two weeks, monthly) with push notifications; reminders with tones. Specs: `docs/auth-spec.md`, `docs/bills-spec.md` (expenses and groups), `docs/ajo-spec.md`. Reminders still need a spec section.
- **Main plan, added once the partnership is sealed:** paying in the app, pool and ajo money held through a licensed partner, and a wallet, including refunds to earlier payers when someone joins a fixed target group.
- **Not scheduled:** disputes, loans with due dates and instalments, automatic settle-up, offline sync, widget, organiser dashboard, export, Pro tier, recurring expenses, virtual accounts, shared subscriptions.

Until the partner is in place, pool money is paid to the group owner and ajo money to the organizer, who pays the recipient. Poola keeps the record.

Keep the first version simple: capture the core flow and refine edge cases during testing.

Words: use **expense** (not "bill" or "entry"), **group** (not "tab"; `BillGroup` in code), **owner** and **pool** for contribution groups, and for ajo **organizer**, **recipient**, **slot**, **number**, **hand** and **cycle**.

Hard constraints for any public claim:
- Poola is not a bank and holds no customer funds until a licensed partner does. Until then, money goes directly between people: to the person owed, the group owner or the ajo organizer.
- Poola doesn't guarantee or recover pool or ajo money. Both need legal review before launch, because an owner or organizer collects for others.
- No lending, no interest on IOUs, no reading bank SMS, no storing subscription credentials, no public trust scores, no budgeting.
- Respect people: reminder frequency caps, no messages at night, no public shaming, easy dispute and opt-out.
- Logging is free and unlimited forever.

Payment charges (original PRD 9.1, once in-app payments ship; any Poola fee is undecided): the payment gateway fee is passed through to the payer (e.g. ₦30 on ₦2,000), optionally plus a small Poola convenience fee, shown before they pay.

Pricing (indicative, to be validated by fake-door tests): Pro ₦800–₦1,000/month or ₦7,500–₦9,000/year, students ₦500/month; organiser fee 1–1.5% capped ₦1,000–₦2,000 per pot; community dashboards ₦5,000–₦20,000 per term.

Open decision: how split receipts work (layout, reference IDs, PAID stamp). Do not commit to a receipt design until the user decides.

No app is live in stores yet.

## Brand Commitments

- Name "Poola" is a placeholder; final name pending naming test and trademark checks. Keep the name easy to swap.
- Voice: warm, plain and quick, never shaming. Lead with managing shared money together, shown through expenses, groups and ajo; mention reminders only as a supporting benefit. Nigerian by default (naira, bank transfer first-class, WhatsApp-first).
- Copy is English; Pidgin appears only as the Pidgin reminder tone (and where a surface demonstrates it).
- Visual brand "Sky & Lime" is defined in `web/DESIGN.md`; `mobile/DESIGN.md` adapts it for the app.

## Evidence on Hand

- Current product overview for readers: `poola-prd.pdf` (2026-11-25).
- Original PRD: `Poola — Product Requirements Document.pdf`. Where it differs from this file or `docs/`, these win (includes reminder tone sample copy and split-receipt layout in the appendix).
- Market facts from PRD: NIP ~₦1.07 quadrillion across 11.2B transactions in 2024, ~57.7M unique users; ~157M internet subscriptions (May 2026).
- None yet: no users, testimonials, logos, press, app-store listings, or final brand assets. Do not fabricate any of these.

## Product Principles

1. If money involves more than one person, Poola makes it simple.
2. Splitting an expense is easier than doing the maths yourself.
3. You always know who owes you, who you owe, and how much.
4. For expenses and groups, the other side needs nothing but a link. For ajo, everyone joins in the app.
5. Everything is provable: itemised records, edit history, verified account names.
6. When someone needs a nudge, the app asks. Quiet by default and respectful of people.
7. Never hold money until a licensed partner does.
