# Ajo and esusu

First release behavior on PR #28. See the [draft participant terms](ajo-terms.md) and [support runbook](operations/ajo-support.md). Launch still requires product and legal approval.

## 1. Rotation

An ajo is one rotation. Each slot is a **hand** with a unique **number**. That number identifies the cycle in which the hand collects. Every member owes the amount per hand for all their hands every cycle, including when they collect.

Members transfer money to the organizer, who pays that cycle’s recipient. Both transfers happen outside Poola. Poola records reports and confirmations. It never holds, transfers, guarantees or recovers the funds. Ajo records never affect expense balances.

## 2. Limits

| Setting | Current behavior |
| --- | --- |
| Rotation | 3–30 slots, at least three distinct people to start, 1–3 hands per person |
| Contribution | Whole naira, at least ₦100 per hand |
| Pot per cycle | Amount per hand × slots, capped at ₦2,000,000 pending review |
| Example | Six slots at ₦1,000 give a ₦6,000 target each cycle. Two hands owe ₦2,000 every cycle and collect twice. |

## 3. Setup

The organizer creates the rotation and participates. Creating and joining require a verified bank account. Invitations use phone numbers. Invitees need the app and the matching verified phone number to join. They can review terms, decline or report the invitation. Joining requires enough free slots for all invited hands.

The first other member joining locks financial and rotation terms. The organizer can still change the name and setup start date or cancel setup. Members can leave before start, releasing their numbers. Replacements fill vacancies without redrawing assigned numbers.

## 4. Schedule

All dates use West Africa Time (WAT). Start at midnight on the selected date only when the roster and numbers are complete and the minimum membership is met. If setup finishes too late the organizer must reschedule. A delayed worker can catch up an already ready rotation. Unstarted setups expire 14 days after the selected start.

- Daily uses 3–7 distinct weekdays. Each selected day opens a cycle due that day.
- Weekly, every two weeks and monthly allow 1–6 days to pay, including opening day. The default is three days.
- Monthly cycles retain the original anchor day. A January 31 start uses February’s last day and then March 31.
- Late contributions and incomplete payouts do not postpone later cycles.

## 5. Numbers

| Method | How a member gets a number | If 1 hour passes |
| :--- | :--- | :--- |
| **Random** | One draw on the server, when every slot is filled | No timer |
| **Join order** | Lowest free number for each hand | No timer |
| **Organizer assigns** | The organizer gives a number | Their join position, or a random available number if taken |
| **Members pick** | The member picks an available number | A random available number |

- The timer starts when the member joins. The organizer's starts when the ajo is created.
- Join position counts hands. If the first three members hold four hands, the next position is 5.
- Two hands means two numbers. Any not chosen in time are given by the rule above.
- Someone can join only while enough slots are left for their hands.
- Two people can never get the same number, even at the same moment.
- Any open timer ends when the ajo starts.

**Example:** Tobi joins 4th in an ajo where the organizer assigns. After an hour with no action, Tobi gets 4. If 4 is taken, Tobi gets a random number from those left.

---

## 6. Contributions

At cycle opening the organizer’s own contribution is confirmed automatically. A member reports the full payment for their hands. Only one pending claim is allowed. Pending review is distinct from late. The organizer confirms, rejects with a reason, or records a contribution directly. A rejected claim can be retried. The organizer can reverse a confirmation. These actions change the record only.

## 7. Payouts

The organizer records the amount sent in positive whole kobo, even if contributions are incomplete. Pending and confirmed amounts together cannot exceed that cycle’s pot. The recipient confirms or rejects the report with an optional reason. An organizer paying themselves is confirmed automatically.

Partial payouts leave a remainder. For a ₦6,000 pot with ₦4,000 confirmed and ₦1,000 pending, at most ₦1,000 more can be reported. Completion follows confirmation of the full final cycle pot. Earlier cycles can still have outstanding amounts.

## 8. Visibility and safety

- Invitees see setup terms without the private roster or transfer history. Joined members see numbers, contribution statuses and payouts. References and reasons are limited to involved parties. Activity must not leak private details.
- Members can request the organizer’s bank details while they owe a contribution. Pending and confirmed claims hide those details. The organizer can request recipient details while a payout is due on an active cycle. Mobile clears details on leaving the screen.
- Deletion preview identifies affected rotations and obligations. Active member records are masked on deletion. Organizer deletion cancels open rotations. Staff can review reports, add notes, restrict accounts or close rotations. No action reverses external transfers.
- Leave AJO_INVITE_RETENTION_DAYS unset until retention is approved.

## 9. Home

The Ajo tab uses the home response to surface the next action. Open a rotation to review setup, number assignments, cycle records and outstanding amounts.

## 10. Notifications

PostgreSQL stores timers and delivery work. The sweeper processes due work and retries failed deliveries. Device registrations follow sessions. Logout and revocation disable affected registrations.

Allow at most three contribution reminders per cycle for a member, covering opening, approaching due date and lateness. Daily cycles use 4 pm WAT for the due-day reminder. Keep amounts out of push text. Quiet hours run from 9 pm to 8 am WAT except live number timers. Bank change notices are mandatory.

## 11. Implementation references

Use the [Prisma schema](../backend/prisma/schema.prisma) and [migrations](../backend/prisma/migrations/) for record definitions. See [Ajo routes and permissions](../backend/src/modules/ajo/), [notifications](../backend/src/modules/notifications/) and [mobile screens](../mobile/src/features/ajo/) for current interfaces.

## 12. Verification checklist

See [flow tests](../backend/test/e2e/ajo-flow.e2e-spec.ts) and [unit tests](../backend/test/unit/modules/ajo/). These checks also guide manual testing.

- Every number ends with exactly one member, for all four methods, random hands, timeouts and simultaneous joins.
- Over a fully paid ajo, every member pays in exactly what they collect.
- The Tobi example in section 5 matches.
- An organizer's or member's timer ends after 1 hour, and a retried job changes nothing more.
- The random draw happens once, and only when every slot is filled.
- It never starts while a number has no member.
- Check organizer confirmation of contributions, recipient confirmation of payouts and automatic self-confirmations.
- Two simultaneous claims leave one pending payment.
- Payouts never exceed the pot, including two at the same moment.
- A late payment does not delay the next cycle.
- Bank details appear only to those in section 8.
- No push shows an amount, and only timer messages are sent from 9 pm to 8 am WAT.
- Monthly dates from the 31st land on valid days.
- Daily ajo opens only on chosen days, never with fewer than 3 a week, with payment due the same day.
- Ajo amounts never change a balance.

---

## 13. Launch gates

Exercise deletion, staff actions and retention in staging. Verify the full journey and real push delivery on iOS and Android development builds. Obtain legal and product approval for organizer custody, risk disclosures, terms, the pot limit, retention and launch policy before release.
