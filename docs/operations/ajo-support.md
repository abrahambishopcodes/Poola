# Ajo support runbook

Use an active, onboarded staff account. Start with the oldest open report in `GET /v1/staff/ajo/reports` (up to 100). This queue contains private free text. Keep it in the restricted support system. Never request a password, OTP, complete account number or an unredacted statement. Poola records off-platform transfers. A recorded claim alone cannot establish that a bank settled a transfer.

## Inspect a case

Use a read-only database role with the approved service connection. From the repository root, substitute the Ajo ID from the queue. Do not put credentials on the command line.

```sh
psql -X -v ajo_id=REPLACE_WITH_AJO_ID -f docs/operations/ajo-case.sql
```

The [case query](ajo-case.sql) returns status, timestamps in UTC, cycle dates in WAT, kobo totals, the latest 100 payment attempts and the latest 50 staff action types. A missing case returns no rows. Verify the ID and environment before proceeding. Compare each payment attempt by ID. Sum only confirmed incoming records. Track pending and confirmed outgoing records separately. Do not infer a balance owed or a missing transfer from those totals.

## Unreachable organizer

1. Check the relevant cycle, whether claims await a decision and whether a payout is pending recipient confirmation. Look for prior closure or restriction. Use the case timeline to distinguish a missing organizer response from a missing recipient response.
2. Use approved contact channels to request the organizer's status. Record attempts and the next review owner in a private note. Do not disclose the reporter. A pending payout should be checked with the recipient before suggesting any further transfer.
3. Escalate suspected fraud or continuing risk for a staff decision. Restriction prevents new groups and leaves current records unchanged. Closure makes the selected Ajo read-only, clears number timers and notifies joined members. It cannot recover money, confirm a transfer, or change expense balances.
4. Verify the resulting status and audit entry. Record the outcome for each report individually. Keep unresolved reports open.

## Disputed rejection

1. Confirm the cycle, payment ID, claim time and decision time. Check for a later pending, confirmed or reversed attempt. Check any reason with the reporting party through the approved channel. Do not ask the member to send money again.
2. Ask the organizer to reconcile against their own bank records and the member to check the transfer status with their bank. Collect only the minimum redacted evidence required by support policy. Refer unresolved bank settlement issues to the parties' providers.
3. An organizer can record receipt through the normal contribution flow if eligible. Staff must not change financial states in SQL. Document the findings privately and resolve the specific report only when its review is complete.

## Staff actions

All paths below are relative to `/v1/staff/ajo`. Send a POST with a trimmed, nonempty JSON `note` of at most 2,000 characters. Include an internal case identifier and decision rationale. These actions create staff-only audit entries. Never include bank credentials or unnecessary personal information.

| Path | Effect |
| --- | --- |
| `/:ajoId/notes` | Record a private note |
| `/:ajoId/restrict-organizer` | Prevent the organizer from creating more Ajos |
| `/:ajoId/close` | Cancel a setup or active Ajo. No automatic report resolution |
| `/reports/:reportId/review` | Mark only the selected report reviewed |

A 403 means staff authorization failed. A 404 requires checking the target. On a 409 or network timeout, refresh the queue and audit history before retrying. A new report submission can reopen a reviewed case.

## Operational metrics

Run `psql -X -f docs/operations/ajo-metrics.sql` for [aggregate metrics](ajo-metrics.sql). The query reports all-time creations, starts, groups with reports, setup backlog past the WAT start date, on-time contributions for elapsed deadlines, average confirmation delay, rejection rate among decided attempts and delay from opening to first confirmed payout submission. Blank rates have no eligible denominator. Payment state reflects the current record, including reversals. These are operational indicators, not bank settlement records.

## Retention and staging checklist

Leave `AJO_INVITE_RETENTION_DAYS` unset pending legal and product approval. When configured, the hourly job processes at most 100 candidates per run. It requires both person creation and group closure to predate the cutoff. Only people without an account whose sole references are never-accepted invitations in ended groups without reports qualify. It removes those invitations and the person together. Contacts, other group or financial references, active invitations and accepted history block removal. The count is logged under `AJO_INVITE_RETENTION`. This setting does not authorize purging payment history, staff notes or reports.

Use isolated synthetic staging data and a staff test account. Do not run destructive exercises against live accounts.

- [ ] Rehearse both cases. Check ordinary members and suspended staff receive 403. Verify staff notes are absent from member activity.
- [ ] Open two reports, review one, restrict creation and close the Ajo. Check the other report stays open. Verify the notice, audit, unchanged ledger and denial of new payment and payout writes.
- [ ] Preview deletion with pending and unpaid amounts. Delete a setup member, active member and organizer in separate test groups. Verify released slots, masked history, session and push revocation, and organizer closure.
- [ ] Verify retention remains disabled without an approved period. After approval, rehearse the cutoff on disposable data with expired, newly invited, linked and reported records. Verify only eligible rows disappear.
- [ ] Record environment, revision, test case IDs, expected and actual outcomes, reviewer and exceptions. Keep the staging gate open until reviewed.
