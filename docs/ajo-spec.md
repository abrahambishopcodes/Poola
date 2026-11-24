# Poola: Ajo/Esusu Specification

> **Status:** v1. Core decisions agreed. Legal review required before launch.
> **Scope:** `backend/` (NestJS 12, Prisma 7, PostgreSQL, Redis), `mobile/` (Expo SDK 58)
> **Depends on:** [Authentication & Authorization](./auth-spec.md), [Expenses and Groups](./bills-spec.md) (people, bank accounts, photo storage)

---

## 1. What it is

A fixed group contributes the same amount per hand each round, and one member receives each time until everyone has had their turn.

**Poola tracks and members pay each other directly.** It never collects, holds, pays out, guarantees or recovers the money.

### Words we use

| Term | Meaning |
| :--- | :--- |
| **Ajo** | One rotation. `AjoCircle` in code. |
| **Lead** | The member who organises it. Handles no money. |
| **Member** | Someone in the ajo, always with the app. |
| **Hand** | One place in the rotation: one contribution each round and one turn to receive. |
| **Round** | One due date with one recipient. |
| **Recipient** | Whose turn it is. Not "collector", which can mean the person who gathers everyone's money. |
| **Contribution** | What one member pays in one round: their hands × the amount. |

---

## 2. Decisions

| # | Decision | Choice |
| :- | :--- | :--- |
| 1 | Money movement | Member to recipient, outside Poola |
| 2 | Who can join | Invited people only. Everyone needs the app and a verified bank account, with no outage deferral. |
| 3 | Start | Only after every member accepts the same terms |
| 4 | Hands | One by default, more allowed |
| 5 | How often | Weekly, every two weeks or monthly. Daily comes with a partner bank. |
| 6 | Limit | ₦2,000,000 per turn. A setting, not a legal figure. |
| 7 | Confirmation | Only the recipient confirms. The lead cannot. |
| 8 | Missed payments | Offset against the recipient's later contribution. Section 7. |
| 9 | Dropping out, ending early | Section 8 |
| 10 | Late payments | Never delay the next round |
| 11 | Push notifications | In the first release |
| 12 | Not supported | Deposits, trust scores, interest, late fees, lead fees, public links |

---

## 3. Flow

```mermaid
flowchart LR
    A["Lead sets up"] --> B["Members join"]
    B --> C["Order is set"]
    C --> D["Everyone accepts terms"]
    D -->|Lead starts| E["Round opens"]
    E --> F["Members pay recipient"]
    F --> G["Recipient confirms"]
    G -->|More turns| E
    G -->|Last turn, nothing owed| H["Completed"]
```

1. **Set up:** amount, how often, first date and members.
2. **Join:** members with an account get an invitation. Others get an install link from the lead, and see the invitation once they verify that phone.
3. **Order:** set once everyone has joined.
4. **Accept:** each member sees the terms, their turns and what they will have paid by then.
5. **Start:** the lead starts it. The first date must be at least 3 days away.
6. **Each round:** pay directly, tap **I've paid**, recipient confirms.
7. **Finish:** completed when every turn has passed and nothing is owed.

If the first date arrives before the start, the lead picks a new one and everyone accepts again.

### Accepting

The screen shows:

- Every date, recipient and amount
- **"You'll have paid ₦120,000 before your turn"** for someone seventh with one hand at ₦20,000 and 10 hands, or what they will still owe after an early turn
- House rules
- **"Poola doesn't hold, guarantee or recover this money. Only join with people you trust."**

Acceptance is stored with the time and terms version. Any change to amount, frequency, dates, members, hands, order, grace period or house rules creates a new version and clears every acceptance.

---

## 4. Data collected

| Field | Required | Rules |
| :--- | :--- | :--- |
| Name | Yes | 1 to 60 characters |
| Contribution per hand | Yes | At least ₦100, within the turn limit |
| How often | Yes | Weekly, every two weeks, monthly |
| First date | Yes | At least 3 days after starting |
| Members | Yes | 3 to 30 including the lead, with name and phone |
| Hands | Default: 1 | Up to 3 each, 30 in total |
| Order | Default: lead chooses | Lead chooses, random draw, or order of joining |
| Grace period | Default: 1 day | 0 to 3 days |
| House rules | No | Up to 500 characters. Cannot change how Poola calculates anything. |

**Payment:** amount, method and an optional screenshot. Screenshots follow the expense photo rules, are visible only to payer and recipient, and are deleted 24 months after the ajo ends.

**Not collected:** BVN, NIN, address, or a full contacts upload.

### Order

- **Random draw** runs on the server. Every draw is recorded and members see how many were made, so a lead cannot quietly redraw until they like the result.
- The order locks at the start. Only swaps change it.
- The lead is warned that the first turns carry the most risk for everyone else, and that going last carries the most risk for that member.

### Dates

- All dates are in WAT. Monthly dates keep the original day, or the month's last day if shorter.
- A round opens 3 days before its due date.
- A contribution is late after the end of the due date plus the grace period.

### Hands

Nobody pays on their own turn. For example, five people at ₦20,000 where Ada has two hands makes 6 rounds:

| | Ada | Each other member |
| :--- | :--- | :--- |
| Pays on others' turns | ₦40,000 | ₦20,000 |
| Total paid | ₦160,000 | ₦100,000 |
| Total received | 2 × ₦80,000 = ₦160,000 | ₦100,000 |

**Turn amount** = (total hands − recipient's hands) × contribution. Every turn must be within the limit.

---

## 5. Contributions and payments

| Status | Meaning |
| :--- | :--- |
| `UPCOMING` | Round not open |
| `DUE` | Open and unpaid |
| `PENDING` | Payer says they paid. Waiting for the recipient. |
| `PART_PAID` | Some confirmed, some left |
| `PAID` | Fully confirmed |
| `LATE` | Past the grace period |
| `DISAGREED` | Rejected twice. Poola does not decide who is right. |
| `OFFSET` | Fully cancelled by a missed payment. Section 7. |
| `WAIVED` | The recipient forgave the rest |
| `CANCELLED` | Replaced by a drop-out or early ending |

- Payments can be recorded once the round opens, by transfer, cash or other.
- A payment cannot exceed what is outstanding, including pending amounts.
- The recipient confirms or rejects. Nothing is confirmed automatically and the lead cannot step in.
- A rejection returns it to due, and the payer can try again.
- `PENDING` and `DISAGREED` contributions are not late.
- The recipient can record a payment they received, waive the rest, or undo a confirmation. All of it stays in history.
- A round can stay open for late payments while the next one starts.

---

## 6. Visibility and safety

- **Members see** the order, dates and every contribution's status. Nothing about an ajo is visible outside it.
- **Bank details:** the recipient's verified account is shown only to people who owe them, from the day the round opens and while anything is owed.
- **Changed account:** if a recipient changes it during their open round, payers are notified and the page shows when it changed.
- **Joining:** by the invited, verified phone only. Forwarding a link does nothing.
- **Privacy:** the lead cannot tell whether a phone has an account until that person joins.
- **Report:** invited people and members can report an ajo with the expenses spec's reasons.

---

## 7. Missed payments

**Every two members owe each other the same total by the end.** With one hand each, that is one contribution in each direction. This makes the rules possible without holding money.

When a round opens, for each payer:

1. Find what the recipient still owes that payer from late contributions.
2. Cancel that amount against the payer's new contribution, up to its full value.
3. Reduce both and record the offset. Both members see why.

**Example:** James missed Tobi's turn. When James's turn opens, Tobi's contribution to James becomes ₦0 and James no longer owes Tobi.

- Pending and disagreed amounts are not offset. If one is later rejected or becomes late while the matching contribution is still unpaid, the check runs again.
- Waived amounts are not offset.
- Offsets work between two members, not hand by hand, so someone owed money is covered sooner.

---

## 8. Leaving and ending

Nobody can simply leave once it starts.

### Dropping out

A member drops out when:

- they choose **Stop taking part**, or
- the lead marks them as stopped, allowed once a contribution is 7 days late for weekly, or 14 days for other frequencies. They get 3 days' notice, and it is cancelled if they clear what is late, or
- their account is deleted.

Then, between that person and each other member:

1. Add up what each has paid the other, including waived amounts.
2. Cancel all unpaid contributions between them.
3. The one who paid less owes the difference, as a **closing debt** due now.

| James, one hand, 10 people at ₦20,000 | Result |
| :--- | :--- |
| Seventh, pays the first three, then stops | Those three each owe him ₦20,000 |
| First, receives ₦180,000, pays two, then stops | He owes the other seven ₦20,000 each |

- His unopened turns are removed, and later turns move up.
- Other members keep their terms, with smaller turns. They are told the new amounts.
- A pending payment confirmed later recalculates that closing debt.
- If only one member remains, the ajo ends.
- If the lead drops out, the longest-standing active member becomes lead.
- Before deleting an account, the user sees what they owe. Deletion still goes ahead.

### Ending early

- **Before any payment is claimed or recorded:** the lead can cancel, and nothing is owed.
- **After:** every active member must agree to the same preview. Any change to the ajo resets the votes. Pending payments must be decided first.
- Everyone's overall balance is turned into closing debts with the expenses spec's fewest-payments rule.

### Swaps

- Two members can swap turns when both agree, neither round has opened, and neither has a late contribution.
- Everyone is told, and history records it.

### Lead handover

The lead can hand over to any active member who agrees.

---

## 9. Home

- Each active ajo shows its next action: **"Pay Tobi ₦20,000 by 30 Dec"** or **"Your turn: 30 Jun"**.
- Open and late contributions, and closing debts, count in **You owe** and **Owes you**. Future rounds do not.

---

## 10. Push notifications

| When | To |
| :--- | :--- |
| Invitation, terms changed, ready to accept | Member |
| Due in 2 days, due today, now late | Payer |
| Your round has opened | Recipient |
| Someone says they paid, again after 24 hours | Recipient |
| Confirmed, or not received | Payer |
| Swap request, stop notice, early ending vote | Those involved |
| Order, lead, account or turn amount changed | Members affected |

- Sent through Expo Notifications. Permission is asked when joining the first ajo, not at install.
- Nothing is sent from 9 pm to 8 am WAT. Messages wait until 8 am.
- At most one reminder per contribution per day.
- Lock-screen text has no amounts or account numbers.
- Reminders stop when paid, pending, waived or offset.
- Each type can be turned off, except account changes.
- The app works without permission. The same items appear in an in-app activity list.

**Jobs (BullMQ on Redis):** open rounds, mark late, apply offsets, send pushes, stop-notice expiry. All have idempotent keys, so a retry never acts twice.

---

## 11. Permissions

| Action | Lead | Recipient | Other member | Invited |
| :--- | :---: | :---: | :---: | :---: |
| View the ajo | Yes | Yes | Yes | Terms only |
| Change terms, people or order before start | Yes | No | No | No |
| Start, or cancel before any payment | Yes | No | No | No |
| Join, accept or decline | Yes | Yes | Yes | Yes |
| Say "I've paid" | Own | N/A | Own | No |
| Confirm, reject, waive, undo | Only as recipient | Yes | No | No |
| Mark someone as stopped | Yes, with notice | No | No | No |
| Stop taking part, vote to end, request a swap | Yes | Yes | Yes | No |
| Report | Yes | Yes | Yes | Yes |

The lead is always a member. Anyone else gets `404`.

---

## 12. Data model

Relations to `User` are shortened. Final schema is checked against Prisma 7 docs at implementation.

```prisma
enum AjoStatus {
  SETUP
  ACTIVE
  COMPLETED
  CANCELLED
  ENDED_EARLY
}

enum AjoFrequency {
  WEEKLY
  BIWEEKLY
  MONTHLY
}

enum AjoOrderMethod {
  LEAD
  RANDOM
  JOINED
}

enum AjoMemberStatus {
  INVITED
  JOINED
  DECLINED
  ACTIVE
  STOPPED
}

enum AjoPaymentState {
  PENDING
  CONFIRMED
  REJECTED
  REVERSED
}

enum AjoSettlementMode { // PARTNER later
  DIRECT
}

model AjoCircle {
  id             String            @id @default(uuid(7))
  name           String
  leadId         String            // User
  amountKobo     BigInt            // per hand
  frequency      AjoFrequency
  firstDueOn     DateTime          @db.Date
  orderMethod    AjoOrderMethod    @default(LEAD)
  drawCount      Int               @default(0)
  graceDays      Int               @default(1)
  houseRules     String?
  termsVersion   Int               @default(1)
  settlementMode AjoSettlementMode @default(DIRECT)
  status         AjoStatus         @default(SETUP)
  version        Int               @default(1)
  startedAt      DateTime?
  endedAt        DateTime?
  createdAt      DateTime          @default(now())

  members AjoMember[]
  rounds  AjoRound[]
}

model AjoMember {
  id              String          @id @default(uuid(7))
  circleId        String
  userId          String?         // set when the invited phone is verified
  phoneE164       String
  displayName     String
  hands           Int             @default(1)
  status          AjoMemberStatus @default(INVITED)
  joinedAt        DateTime?
  acceptedVersion Int?
  acceptedAt      DateTime?
  stopNoticeAt    DateTime?
  stoppedAt       DateTime?

  circle AjoCircle  @relation(fields: [circleId], references: [id])
  turns  AjoRound[]

  @@unique([circleId, phoneE164])
  @@unique([circleId, userId])
  @@index([userId, status])
}

// One per hand. Removed when its recipient stops before it opens.
model AjoRound {
  id          String    @id @default(uuid(7))
  circleId    String
  position    Int
  recipientId String
  dueOn       DateTime  @db.Date
  openedAt    DateTime?

  circle        AjoCircle         @relation(fields: [circleId], references: [id])
  recipient     AjoMember         @relation(fields: [recipientId], references: [id])
  contributions AjoContribution[]

  @@unique([circleId, position])
  @@index([dueOn])
}

// Status is calculated. Created when the round opens.
model AjoContribution {
  id          String    @id @default(uuid(7))
  roundId     String
  payerId     String    // AjoMember
  amountKobo  BigInt    // hands x amount
  cancelledAt DateTime?

  round    AjoRound     @relation(fields: [roundId], references: [id])
  payments AjoPayment[]

  @@unique([roundId, payerId])
}

model AjoPayment {
  id             String          @id @default(uuid(7))
  contributionId String?         // one of these two
  closingDebtId  String?
  amountKobo     BigInt
  method         PaymentMethod   // from the expenses spec
  state          AjoPaymentState
  screenshotKey  String?
  recordedById   String          // AjoMember
  decidedById    String?
  decidedAt      DateTime?
  createdAt      DateTime        @default(now())

  contribution AjoContribution? @relation(fields: [contributionId], references: [id])
  closingDebt  AjoClosingDebt?  @relation(fields: [closingDebtId], references: [id])

  @@index([contributionId, state])
  @@index([closingDebtId, state])
}

model AjoOffset {
  id                 String   @id @default(uuid(7))
  lateContributionId String
  newContributionId  String
  amountKobo         BigInt
  createdAt          DateTime @default(now())

  @@unique([lateContributionId, newContributionId])
}

model AjoClosingDebt {
  id         String   @id @default(uuid(7))
  circleId   String
  fromId     String   // AjoMember
  toId       String   // AjoMember
  amountKobo BigInt
  reason     String   // STOPPED, ENDED_EARLY
  createdAt  DateTime @default(now())

  payments AjoPayment[]

  @@unique([circleId, fromId, toId])
}

model AjoSwap {
  id            String    @id @default(uuid(7))
  circleId      String
  requestedById String
  fromRoundId   String
  toRoundId     String
  acceptedAt    DateTime?
  closedAt      DateTime? // declined, withdrawn or no longer allowed
  createdAt     DateTime  @default(now())

  @@index([circleId])
}

model AjoEndVote {
  circleId  String
  memberId  String
  version   Int      // circle version voted on
  createdAt DateTime @default(now())

  @@id([circleId, memberId])
}

model AjoReport {
  id         String    @id @default(uuid(7))
  circleId   String
  reporterId String    // User
  reason     String
  details    String?
  reviewedAt DateTime?
  createdAt  DateTime  @default(now())

  @@unique([circleId, reporterId])
}

model AjoEvent {
  id        String   @id @default(uuid(7))
  circleId  String
  actorId   String?  // null for the system
  action    String
  before    Json?
  after     Json?
  createdAt DateTime @default(now())

  @@index([circleId, createdAt])
}

model PushDevice {
  id         String    @id @default(uuid(7))
  userId     String
  token      String    @unique
  platform   String
  disabledAt DateTime?
  updatedAt  DateTime  @updatedAt

  @@index([userId])
}
```

---

## 13. API

All routes need an onboarded user. Amounts are integer kobo. Creating an ajo or payment, and starting, needs an `Idempotency-Key`.

| Method & path | Purpose |
| :--- | :--- |
| `POST`, `GET /v1/ajo` | Create or list |
| `GET`, `PATCH /v1/ajo/:id` | Read, or change terms before start |
| `POST`, `DELETE /v1/ajo/:id/members`, `/:memberId` | Add or remove people before start |
| `POST /v1/ajo/:id/join`, `/decline`, `/accept` | Respond. Accept sends the terms version. |
| `PUT /v1/ajo/:id/order`, `POST /v1/ajo/:id/draw` | Set or draw the order |
| `POST /v1/ajo/:id/start`, `/cancel` | Start or cancel |
| `GET /v1/ajo/:id/rounds`, `/rounds/:roundId` | Schedule, round details |
| `POST /v1/ajo/:id/contributions/:cid/payments` | Claim, record or waive |
| `POST /v1/ajo/:id/closing-debts/:did/payments` | The same for a closing debt |
| `POST /v1/ajo/payments/:pid/confirm`, `/reject`, `/reverse` | Decide or undo |
| `POST /v1/ajo/:id/swaps`, `/swaps/:sid/accept`, `/decline` | Swaps |
| `POST /v1/ajo/:id/stop` | Stop taking part |
| `POST`, `DELETE /v1/ajo/:id/members/:memberId/stop-notice` | Lead gives or withdraws notice |
| `POST /v1/ajo/:id/end/preview`, `/end/vote` | End early |
| `POST /v1/ajo/:id/lead` | Hand over |
| `GET /v1/ajo/:id/activity` | History |
| `POST /v1/ajo/:id/report` | Report |
| `PUT`, `DELETE /v1/users/me/push-devices` | Register or remove a device |
| `GET`, `PATCH /v1/users/me/notification-settings` | Notification choices |

Changes that depend on current state send `version`, and an old one returns `409`. Payments, offsets, stops and endings lock the ajo in one transaction.

**Backend modules:** `ajo`, `notifications`. Schedule, offset and closing calculations are pure functions. **Mobile screens:** ajo list, set up, invite, order, accept terms, ajo, round, record payment, confirm payment, swap, stop, end early.

---

## 14. Acceptance tests

- For random ajos with several hands, missed payments, offsets and drop-outs, every two members end even once all debts are paid.
- Ending early gives closing debts that match everyone's overall balance.
- The examples in sections 4, 7 and 8 match exactly.
- It cannot start until every member accepted the current terms and has a verified account.
- Any terms change clears every acceptance.
- No turn exceeds the limit, checked again after every change.
- A round with a missed payment does not delay the next one.
- Only the recipient can confirm, and nothing confirms itself.
- Pending and disagreed contributions are never late, offset, or a reason to stop someone.
- Opening a round twice, or any job retry, changes nothing more.
- Two simultaneous payments cannot exceed the outstanding amount.
- Every draw is recorded and visible.
- Bank details appear only to people who owe that recipient, and never before the round opens.
- A screenshot is visible only to payer and recipient.
- No push is sent from 9 pm to 8 am WAT or shows an amount.
- Monthly dates from the 31st land on valid days.

---

## 15. Before launch

1. **Legal review** of this model, the wording, and whether the turn limit is suitable.
2. **Terms of service** saying Poola only keeps records, with no guarantee or recovery.
3. **Risk to accept:** Poola cannot stop someone receiving early and disappearing, and the turn limit does not stop them joining several ajos.
4. **Public copy:** the landing page calls ajo "Later" and mentions automatic payouts. It must not imply Poola holds or guarantees money.

## 16. Later, with a licensed partner bank

Automatic debit and payout, daily ajo, deposits, KYC and higher limits. `settlementMode` lets a partner be added without changing the rotation.
