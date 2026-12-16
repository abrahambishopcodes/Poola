# Ajo first release implementation plan

Date: 2026-12-16
Design: [approved Ajo design](../specs/2026-12-16-ajo-first-release-design.md)
Source: *Ajo Platform: Product Spec & Architecture*, 2026-12-15

## Starting point

`backend/` has authentication, OTP, Redis, Prisma, and draft Ajo/shared tables. It has no Ajo, people, bank-account, idempotency, notifications, activity, or reports service routes. `mobile/` has an Ajo empty state and UI primitives; expense and profile screens largely use local stores. The draft Ajo schema and `docs/ajo-spec.md` predate the PDF and need reconciliation. The web project is a landing page, not a support console. Each numbered slice below should be a reviewable PR or small PR series, with its own API and mobile contract where relevant.

## Delivery rules

- Keep money records separate from expense balances and `LedgerLine`.
- Use server-calculated WAT dates and integer kobo everywhere.
- Add SQL constraints/indexes alongside service validation. Use transactions and row locks for contested state transitions.
- Return scoped views by role. Never include full bank details in general Ajo responses or push payloads.
- Update `docs/ajo-spec.md` as behavior is implemented so it no longer conflicts with the approved design.
- A slice is complete when its route contract, UI journey, failure states, and meaningful tests work together. Run backend tests/lint/build and mobile lint/typecheck for touched code.

## Slice 0 — Contract and dependency inventory

**Work:** Map current auth principal/onboarding checks, Person and PayoutAccount schema, deletion path, mobile session/API behavior, and migration state. Produce a route/DTO contract and a state-transition matrix for Ajo, payments, and payouts. Record database constraints and job idempotency keys before migrations. Resolve any auth-spec or expenses-spec dependency that would change Ajo behavior.

**Exit:** Reviewed contract lists all PDF routes, response visibility by role, status transitions, idempotency semantics, and mobile screens. No conflicting account or identity assumptions remain.

## Slice 1 — Shared identity, account, audit, and safety services

**Backend:** Implement canonical Person lookup/claiming by verified phone; current verified PayoutAccount lookup and encrypted-field access; fresh OTP on account replacement; reusable idempotency (24-hour key, same response on retry, body mismatch error); ActivityEvent writer; Report intake; account-deletion preview and hooks; and invitation abuse limits. Add migrations and indexes needed by these contracts. Where the shared expenses/groups feature is not yet built, implement only the shared contract Ajo needs and keep it reusable.

**Mobile:** Wire a small authenticated API client and standardized loading, retry, and error handling for Ajo. Reuse existing auth and profile UI.

**Exit:** A verified user resolves to one Person; an outage-deferred account fails the Ajo bank-account guard; idempotency retries are deterministic; full bank details are unavailable to unauthorized callers; deletion preview can list Ajo obligations once Ajo records exist.

## Slice 2 — Schedule, schema, preview, and setup

**Backend:** Reconcile draft Prisma Ajo models with the PDF: terms lock/cancel/draw timestamps, accepted terms snapshot, invitation actor, number source, payment/payout audit fields, notification fields, and constraints. Write pure schedule functions for daily weekdays, weekly, biweekly, and monthly recurrence. Implement `POST /v1/ajo/preview`, `POST /v1/ajo`, `GET /v1/ajo`, `GET /v1/ajo/:id`, and editable setup fields. Add configurable pot cap and create idempotency. Create organizer membership and slot rows transactionally.

**Mobile:** Build setup form, server preview, confirmation, list, and setup detail using the real API.

**Exit:** Schedule examples in the PDF match; WAT midnight and month-end behavior pass; invalid terms and pot cap fail; replayed creation makes one Ajo; organizer sees its setup Ajo in mobile.

## Slice 3 — Invitations, joining, terms, and pre-start changes

**Backend:** Implement invite/remove, join/decline/leave/cancel, phone-bound access, invite/block/report actions, limits, terms acceptance snapshot/version, lock-on-first-non-organizer-join, start-date move and notification intent, and slot/hands availability checks. Restrict invited viewers to terms. Preserve privacy: no account-existence signal to organizer. Use the Ajo row lock for competing joins.

**Mobile:** Build invite, invitation inbox/detail, terms and join, decline/report, member list, edit/start-date move, leave, and cancel flows.

**Exit:** Forwarded invitation fails; two simultaneous joins cannot overfill slots; terms lock at the right moment; moving the date changes schedule/cancel deadline and creates member notices; permissions return 404 for unrelated users.

## Slice 4 — Numbers, deadlines, and start

**Backend:** Implement all four methods, per-hand number ownership, assignment source/timestamp, single random draw, one-hour selection/assignment timer, timeout fallback, three-distinct-member guard, start transition, 14-day setup cancellation, and start-date reset after a missed date. Add PostgreSQL sweeper handlers with idempotent keys; BullMQ may call the same handlers. Lock Ajo for every contested operation.

**Mobile:** Build number grid, available choices, organizer assignment, countdown, start readiness, and cycle schedule views.

**Exit:** Every slot has exactly one owner under concurrent joins/actions; the Tobi timeout example passes; the draw runs once; a Redis flush cannot strand timers or prevent start/cancel; no Ajo starts with an empty number or fewer than three distinct members.

## Slice 5 — Cycle opening and contributions

**Backend:** Open cycles from WAT dates via the sweeper; create contributions once; record organizer's own contribution; derive DUE/PENDING/PAID/LATE; implement pay-in account endpoint, payment claim, organizer record/confirm/reject/reverse, and activity events. Enforce full contribution amount, no WAIVER, required rejection reason, one pending/confirmed attempt, and contribution row lock. A later cycle opens even with unpaid earlier contributions.

**Mobile:** Build cycle detail, restricted bank-detail view, “I've paid” claim, pending/rejected state, organizer confirmation queue, and reverse action.

**Exit:** Concurrent claims or opposing decisions leave one valid outcome; late entries remain possible; only organizer can decide; restricted pay-in details are visible only to a member owing in an open cycle; Ajo never changes an expense balance.

## Slice 6 — Payouts, completion, and home next action

**Backend:** Implement organizer payout record and recipient confirm/reject, recipient account access, payout retry, partial/multiple payouts, pot cap under cycle row lock, self-recipient atomic confirmation, last-cycle full-payout completion, and `/v1/home` Ajo next actions. Keep confirmed-in minus confirmed-out reconcilable per cycle and Ajo.

**Mobile:** Build payout amount/recipient view, payout claim, recipient decision, shortfall display, completed state, and home action cards.

**Exit:** Two concurrent payout attempts cannot exceed pot; only recipient decides; a partial last payout leaves Ajo ACTIVE; the full last payout completes it once; home uses the server action and amounts never enter expense balances.

## Slice 7 — Notifications and reliable jobs

**Backend:** Add notification module, push-device registration/revocation, in-app inbox, preference routes, Expo delivery, invalid-token handling, dedupe/outbox or equivalent committed delivery intent, and shared reminder policy. Implement 3-reminder cap, 9 pm–8 am WAT hold and 8 am release, daily 4 pm due-soon notice, and bank-account change notice. Integrate all Ajo events and session revocation. Sweep due work from PostgreSQL every minute; test retry and Redis outage.

**Mobile:** Request push permission on first Ajo join; register token, remove it on logout, display in-app activity, and expose notification preferences.

**Exit:** Each event generates at most one in-app entry per recipient; no more than three payment reminders per member/cycle; overnight notices arrive after 8 am except timer notices; lock-screen text has no amount or account number; token reassignment/revocation works.

## Slice 8 — Reports, deletion, privacy, and staff operations

**Backend:** Add Ajo report reasons and review queue; define a staff principal/role and audited staff cancel/close/restrict/note actions. Complete account deletion: obligation warning, read-only organizer closure, member masking or pre-start release, notices, and retention job for unjoined unreferenced Person records after counsel-approved period. Add metrics and structured logs for key Ajo events.

**Mobile/ops:** Add report and deletion-warning UI. Write support runbooks for unreachable organizer and disputed rejection, plus safe database queries for triage. A staff console is not required for first release; restricted admin API or operational scripts may serve the review queue if authenticated and audited.

**Exit:** Staff actions are authorized and audited; members cannot read unrelated reports; deletion preserves required history; retention does not remove referenced people; runbook exercises pass in staging.

## Slice 9 — Full-path verification and launch gates

Run an end-to-end Ajo with at least three distinct test accounts through invitation, multiple hands, number assignment, all cycles, late contribution, rejection/retry, partial payout, and completion. Test all four number methods; date boundaries and month-end; concurrent claims, decisions, and payouts; Redis flush/restart; bank-detail redaction; quiet hours; account deletion; and no ledger writes. Check accessibility, low-network mobile states, and push behavior on iOS and Android. Measure the recorded product metrics. Correct `README.md`, `docs/ajo-spec.md`, terms, and landing copy to describe organizer-held money accurately.

**External gate:** Legal counsel reviews organizer custody risk, terms, wording, pot cap, privacy retention, and launch policy before a real group is invited. Do not treat a passing test suite as legal approval.

**Exit:** All PDF acceptance tests pass, manual mobile journey is signed off, support runbooks are usable, and legal/public-copy gates are complete. A staged rollout can then begin with a small invited group and monitored metrics.

## Dependency order

`0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9`. Notification infrastructure can start after slice 1, but event wiring follows each corresponding Ajo slice. Support policy and legal review can proceed alongside implementation. Keep migrations additive until all deployed readers support the new fields; add restrictive constraints after data backfill where necessary.

## First implementation target

Start with slice 0 and the reusable parts of slice 1. The first code PR should include the route/state contract, Person and verified-account service boundary, idempotency service, migration strategy, and integration tests. This removes the largest dependency risk before Ajo-specific screens and transitions are built.
