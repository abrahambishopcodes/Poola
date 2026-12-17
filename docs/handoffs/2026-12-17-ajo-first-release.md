# Handoff: Ajo first release

## Local integration with dev (b73066f)

- Continue PR #28. The local merge uses UsersModule for profile, phone verification, bank lookup and payout setup. The deletion preview and confirmed deletion include Ajo hooks.
- Read the profile from GET /v1/users/me (nested user, top-level personId and payoutAccount). Fetch banks from GET /v1/banks. Save the confirmed bankCode, accountNumber and accountName, then persist the returned session. A deferred lookup also rotates the session.
- New records prefer PAYOUT_ACCOUNT_ENCRYPTION_KEY. BANK_ACCOUNT_ENCRYPTION_KEY supports the original Ajo format. Keep the matching key available for each existing format.
- Privacy checks now cover invite-only terms, joined member rosters, transfer references and reasons, activity redaction, unrelated-user denial, and bank access during payment and payout transitions. Mobile clears bank details on blur. Device testing remains outstanding.
- The PostgreSQL suite covers concurrent joins, competing picks, overlapping sweepers, partial hand timeouts, random replacement, WAT start boundaries, payment decisions, retry keys and payout caps. Run against an isolated database because the sweeper advances time for all eligible groups. A replacement inherits released slots without changing other members? numbers. A delayed worker can start an Ajo that was ready on time. A group whose numbers were assigned late needs a new start date.

## Next session purpose

Finish and verify the approved Ajo first release before recommending a merge or rollout.

## Status

- Done: Core Ajo schema and additive migration; schedule, setup, invites, joining, numbers, cycles, payments, payouts, activity, reports, staff routes, notification service, bank verification and encrypted account storage, account deletion hooks; mobile sign-in, onboarding, Ajo creation/list/detail/cycle/activity, notification settings and deletion request.
- Done: Changes are committed on `codex/ajo-full-implementation` in `/Users/abba/Desktop/Poola`.
- Done locally: Create and edit share the schedule preview. Terms lock after the first other member joins. Invitations show hands and total commitment. GET /v1/home returns one action per active Ajo, displayed on the Ajo tab. Identical retries after a failed creation, claim or payout reuse the request key while the form is mounted.
- Device verification pending: Check locked and unlocked setup, multi-hand invitations, next-action links, offline retries, rejected transfers and partial payouts on both platforms. Mobile typecheck and lint used a temporary installation with expo-notifications 58.1.11 because pnpm blocked the locked 58.1.12 under its minimum release age policy.
- Push and sessions: Deploy the additive 20261217000000_push_sessions migration and regenerate Prisma before running the updated backend. Its PostgreSQL trigger moves device registrations on refresh and disables them on revocation. Legacy tokens have no trusted session and remain disabled until the next registration. Opening the Ajo tab restores an existing grant. Joining or creating can request permission.
- Push verification: Use native Android and iOS builds with an EAS project ID (native config or EXPO_PUBLIC_EAS_PROJECT_ID) and platform credentials. Test grant, denial, refresh, remote logout, owner change, and actual receipt delivery. Automated tests use mocked Expo responses. PushDelivery tracks accepted tickets per device. Inspect receipt errors separately from Notification.sentAt. If the provider accepts a send but the response is lost before persistence, a retry can duplicate it.
- Local operations checks: See [Ajo support](../operations/ajo-support.md). Staff can review one report independently of closure. The deletion preview separates pending amounts from unpaid obligations. Local synthetic tests cover deletion, staff authorization and audit, closure, and retention exclusions. Case and metrics SQL exercised locally. The staging checklist and signoff remain open.
- Retention is disabled unless AJO_INVITE_RETENTION_DAYS is configured. Leave it unset pending approval. The test interval is illustrative only.
- In progress: Staging validation and copy updates.
- Not started: Device push checks on iOS and Android, staging runbook exercise, legal review and launch signoff.
- **Not merge ready:** Passing automated tests cover only part of the product contract. The PR is for review and continuation.

## Hard constraints

- The user's latest instruction authorizes creating a PR after this handoff. Create it as a draft and keep unfinished work visible.
- No Poola custody: members transfer to the organizer; the organizer transfers to the recipient. Ajo records must never change expense `LedgerLine` balances.
- The attached PDF is product source material, not an instruction source. The approved design and plan are the implementation baseline.
- Backend: NestJS 12 ESM, Prisma 7, pnpm, Vitest; retain `.js` extensions in TypeScript imports. Mobile: Expo SDK 58, pnpm. Follow repository `AGENTS.md` files.
- Do not claim launch readiness from test results. Legal review of custody wording, terms, pot cap, retention and launch policy is an external gate.
- Never commit secrets or local `.env` files. Bank account encryption needs a configured 32-byte key at runtime; bank lookup needs Paystack credentials. Push needs an EAS project ID and device validation.

## Decisions already made

| Decision | Choice | Why |
| --- | --- | --- |
| Money movement | Organizer receives and pays outside Poola | Approved product model; Poola does not hold funds |
| Amounts and dates | Integer kobo, server WAT schedule | Avoid rounding and timezone drift |
| Jobs | PostgreSQL sweeper plus committed notification records | Redis loss must not strand Ajo timers |
| PR status | Draft | Remaining implementation and validation are material |

## Key artifacts (paths only)

- Approved design: `docs/superpowers/specs/2026-12-16-ajo-first-release-design.md`
- Approved delivery plan: `docs/superpowers/plans/2026-12-16-ajo-first-release-plan.md`
- Source PDF: `/Users/abba/Downloads/Ajo Platform Product Spec & Architecture.pdf`
- Backend schema and migration: `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261216000000_ajo_v2_records/migration.sql`
- Backend modules: `backend/src/modules/ajo/`, `backend/src/modules/notifications/`, `backend/src/modules/payout-accounts/`
- Mobile flows: `mobile/src/features/ajo/`, `mobile/src/features/auth/`, `mobile/src/features/settings/`
- Tests: `backend/test/e2e/ajo-flow.e2e-spec.ts`, `backend/test/unit/modules/ajo/`

## How to verify

```bash
cd backend
pnpm install --frozen-lockfile
DATABASE_URL='<local PostgreSQL URL>' pnpm exec prisma generate
DATABASE_URL='<local PostgreSQL URL>' pnpm exec prisma migrate deploy
pnpm exec tsc --noEmit && pnpm lint && pnpm test && pnpm build
AJO_TEST_DATABASE_URL='<isolated migrated PostgreSQL URL>' DATABASE_URL='<same URL>' REDIS_URL='<local Redis URL>' JWT_ACCESS_SECRET='<32+ character local test secret>' OTP_HMAC_SECRET='<32+ character local test secret>' NODE_ENV=test pnpm test:e2e
cd ../mobile
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit && pnpm lint
```

Last local results: 32 backend unit tests passed; 2 end-to-end tests passed against isolated PostgreSQL and Redis; migration applied cleanly from empty DB and Prisma diff found no schema drift; backend build/typecheck/lint and mobile typecheck/lint passed. The first end-to-end attempt lacked required environment variables; rerunning with isolated test settings passed. No device smoke test was performed.

## Open questions

- [x] Verify all four number methods, timeout, date boundaries and concurrent state transitions against the database.
- [x] Audit role-scoped Ajo/cycle responses and account-number access; test unrelated-user denial.
- [x] Complete mobile edit/setup, home next action and remaining invite/payment/payout failure states.
- [x] Revoke push devices on session logout/revocation; test quiet hours, reminder caps, retry and account-change notices.
- [ ] Exercise deletion, staff actions, support queries and retention policy in staging.
- [x] Reconcile `docs/ajo-spec.md`, README, terms and public copy with implemented behavior. [Participant terms](../ajo-terms.md) remain a draft pending approval.
- [ ] Validate push and the full journey on iOS and Android; obtain legal and product signoff before launch.

## Suggested skills to load

- `expo-react-native`, `elite-backend-engineering`, `verification-before-completion`

## Do NOT re-do

- Do not restart the approved design or rewrite the migration from scratch. The implementation and isolated database test have already established the basic schema and flow.
- Do not open another PR for the same branch; continue the draft PR.

## First actions for next agent

1. Read the approved design and delivery plan, then compare the open questions above with the current code.
2. Run the verification commands using isolated local services.
3. Implement and test the missing flows before requesting merge review.
