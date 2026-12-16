# Ajo first release: approved design

Date: 2026-12-16
Scope: complete first Ajo release across `backend/`, `mobile/`, shared services, support operations, and launch gates.

## Source and status

This design translates the 23-page *Ajo Platform: Product Spec & Architecture* PDF dated 2026-12-15 into implementation boundaries. The user confirmed that the PDF's Proposed rules are the first-release baseline and approved the four design sections in this conversation. The PDF is product source material, not an instruction to execute unrelated actions. `docs/ajo-spec.md` is an older draft; reconcile it with this design and the PDF during implementation. This document records the agreed direction, not a claim that the feature exists.

## Product contract

One Ajo is a rotation of 3–30 slots. Every cycle, every hand contributes the same amount, including the recipient's hands. Members transfer to the organizer outside Poola; the organizer transfers to the recipient outside Poola. Poola records claims and confirmations but never collects, holds, guarantees, or recovers money. Ajo records do not write expense ledger lines or change personal or group balances. Ajo is free and has no plan limits. No lending, interest, bank SMS reading, public trust scores, public shaming, or budgeting.

Launch terms use integer kobo in NGN, at least ₦100 per hand and a configurable maximum pot initially set to ₦2,000,000. Daily cycles may run on 3–7 selected weekdays and are due by the end of their own day. Weekly, biweekly, and monthly cycles allow 1–6 days to pay, defaulting to 3. Dates and deadline boundaries use WAT (UTC+1); monthly recurrence preserves the original day or uses month end. The server owns schedule preview and calculation.

## Delivery strategy and dependencies

Deliver vertical slices through database, API, mobile, and acceptance tests: (1) shared foundations, (2) setup and invitations, (3) numbers and start, (4) cycle contributions, (5) payouts and completion, (6) notifications and operations, (7) launch verification. A slice is done when its user journey works against the real API. The foundational work includes canonical Person identity, verified PayoutAccount lookup, secure bank detail access, shared idempotency, ActivityEvent, Report, and account deletion hooks. Existing auth is present; the shared expenses/groups backend is not yet complete, so its contracts must be implemented or extracted before Ajo depends on them.

## Backend boundaries

`ajo` owns terms, membership, number assignment, schedule, cycle opening, payment and payout state, permissions, and lifecycle transitions. `notifications` owns device tokens, in-app entries, delivery preferences, deduplication, and the shared reminder/quiet-hours policy. Existing auth, people, bank account, activity, report, and idempotency facilities remain shared. Keep schedule calculation and number selection as pure functions; perform state transitions in short transactions.

PostgreSQL is authoritative for time-dependent state. A sweeper checks due number deadlines, starts, cycle openings, reminders, and setup cancellation at least once per minute. BullMQ/Redis delivers pushes and may schedule faster execution, but both paths invoke the same idempotent handler. Redis loss cannot lose a deadline. All transitions write an auditable activity event with actor and before/after state. Any staff intervention also writes an audit record.

## Setup, invitations, and terms

Creation validates name (1–60 characters), whole-naira amount, slots, pot cap, frequency, weekdays, start date, days to pay, method, and up to three hands per member. The organizer joins first. Preview returns the full server-calculated schedule before creation. Invitations use normalized phone numbers; joining requires the invitee to verify that phone, and a forwarded link gives no access. Invitees may decline, report, or block future invitations. Joining and organizing require a currently verified PayoutAccount, checked in the database even if onboarding was deferred during a provider outage. Joining records the accepted terms version, snapshot, and timestamp.

The first non-organizer join locks amount, slots, frequency, weekdays, days to pay, and number method. The name may change; the organizer may move the start date to today or later, with notice and a pre-start right to leave. Before start, a member may leave and release their numbers; the organizer may remove invitees or cancel. Pending invitations are capped at slots plus five. The shared new-person invitation limit receives the spec's one-time allowance on Ajo creation.

## Numbers, start, and cancellation

Each hand owns exactly one distinct number. Methods are random draw once when full, sequential join order, organizer assignment, and member selection. Assignment and selection have a one-hour timer from join; the organizer's timer starts at creation. On timeout, use the member's join position if free for organizer assignment, otherwise a random free number; member selection times out to a random free number. Record assignment source and time. Lock the Ajo row for joins and number changes; database uniqueness and transactional checks protect simultaneous requests. A random draw is recorded once.

Start requires all slots filled, all numbers assigned, and at least three distinct joined members. A full Ajo starts at 00:00 WAT on its start date. If the date passes before it fills, the organizer must choose a new start date after it fills; members are notified. Setup cancels 14 days after the current start date if still incomplete. A changed start date moves that deadline. Start closes open number timers.

## Cycles and money records

Create one cycle per slot, with a recipient, opening date, and due date. When a cycle opens, create one contribution per joined member for hands × amount. The organizer's contribution is recorded as confirmed at opening. Members claim a full payment with an optional transfer reference; the organizer confirms or rejects with a required reason and may record a received payment. A confirmed payment may be reversed, retaining history. A contribution may have at most one pending or confirmed attempt. Unpaid contributions become late after the WAT due day; pending ones stay pending. Late contributions remain recordable and never delay the next cycle.

The organizer sees the recipient's verified account during the active cycle and records the amount sent. The recipient confirms or rejects a payout, optionally giving a reason. The organizer may try again. Multiple payouts can cover late receipts; the sum of pending and confirmed payouts cannot exceed the pot, even concurrently. Recording and confirming a payout to the organizer as recipient happen in one transition. A partial payout shows the outstanding amount and unpaid member count. The Ajo completes only when the last cycle's confirmed payouts equal its pot; the last recipient's partial confirmation leaves it ACTIVE. The completion transition must remain idempotent.

Payment attempt and payout attempt records include amount, method (never WAIVER), reference, recorder, decider, decision time, and rejection reason. Status is derived from attempts and deadlines, not duplicated as a mutable contribution or cycle flag. Conservation and visibility queries use confirmed amounts only. Ajo never creates LedgerLine records.

## API and authorization

Expose the PDF's `/v1/ajo` resource family: preview, create/list/read/edit, invitations, join/decline/leave/cancel, numbers, cycle list/detail, pay-in account, contribution payment claims and organizer decisions, payouts and recipient decisions, activity, and reports. Add Ajo next actions to `/v1/home`. Use shared `/v1/users/me/push-devices`, `/v1/notifications`, and notification settings routes. Amounts are integer kobo. Creation, payment claims, and payouts require a per-principal `Idempotency-Key` retained 24 hours; reusing a key with a different body fails.

All Ajo routes require an onboarded account. Nonparticipants get 404. An invited person sees terms only. Members see numbers, dates, statuses, and payouts. The organizer's verified account is returned only by the pay-in endpoint to a member owing in an open cycle; the recipient's account is returned only to the organizer while payout is due. Account numbers are encrypted at rest. Lock the Ajo for joining and numbers, the contribution for payment decisions, and the cycle for payout decisions. Enforce immutable terms, one active payment, number uniqueness, valid amounts, and valid states in application and SQL constraints where possible.

## Mobile journeys

Implement Ajo list and next action, setup and server preview, invite, join and terms acceptance, number assignment/selection, Ajo overview, cycle detail, pay-in claim, organizer confirmation and rejection, payout recording, recipient confirmation and rejection, and activity. The app displays server status and schedule; it does not infer confirmed transfers. Show incomplete pots, late amounts, rejection reasons, and relevant reports clearly. Request push permission when the person joins their first Ajo. Brand text lives in constants.

## Notifications and support

Send action notices for invitations, number assignment, lifecycle changes, cycle opening and due/late status, payment claims and decisions, payouts and decisions, and bank account changes. Payment reminders are capped at three per member per cycle: open, due soon, and late. Due soon is the day before the deadline, or 4 pm WAT on a daily cycle. From 9 pm to 8 am WAT, hold messages until 8 am except messages tied to a running one-hour number timer. Push text contains no amount or account number. Members may mute types except account changes; in-app activity remains available. Register and revoke device tokens with sessions, disable invalid Expo tokens, and transfer a token to its newly signed-in owner.

Reports enter a staff review queue. First-release staff actions include close/cancel Ajo, restrict an organizer from creating Ajos, and add notes, all audited. A runbook covers an unreachable organizer and disputed rejection. Record created/started counts, on-time contribution rate, organizer confirmation delay, payout delay, rejection and report rates, and setup Ajos past their start date.

## Privacy, deletion, and launch

Only invited, verified-phone account holders can join. The organizer must not learn whether an invited phone already has an account until that person joins. Purge unjoined Person records with no other references after the counsel-approved period, roughly 30 days in the PDF. Account deletion first shows Ajo obligations. Deleting an organizer's account cancels their Ajos read-only and notifies members. Deleting an active member masks their identity but preserves numbers and unpaid history; deleting before start releases their hands and numbers.

Before a first test group: test all four number methods under concurrency and timeout; one-time draw; start guards; Redis-flush recovery; WAT daily/monthly dates; simultaneous payment and payout decisions; idempotency; payout cap; no ledger writes; bank detail permissions; quiet hours and reminder caps; account deletion behavior. Run mobile end-to-end journeys against the API. Legal review must cover organizer-held money, terms, risk language, the pot cap, and retention. Update terms of service, landing copy, and the README's incorrect claim that Ajo money goes directly from payer to recipient.

## Deferred scope

After first test: replacement and dropout policy, swaps, ending early, grace periods, house rules, part payments, screenshots, payout-overdue indicator, running organizer balance, invitee preview of organizer numbers, organizer handover, and an expanded support console. A licensed partner is required before Poola holds or moves money, offers automatic debit, a wallet, deposits, guarantors, or a fee tied to money movement.

## Decisions captured

The user approved the complete first-release scope, the PDF's Proposed rules as baseline, vertical-slice delivery, the backend/mobile/notifications boundaries, the lifecycle, data/API structure, partial-last-payout completion rule, mobile journeys, and operations. The PDF's default payment windows and configurable ₦2,000,000 pot cap are accepted here as implementation defaults; legal review can require a launch change.
