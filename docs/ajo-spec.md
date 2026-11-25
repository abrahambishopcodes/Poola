# Poola: Ajo/Esusu Specification

> **Status:** v2. Core flow agreed and kept simple on purpose. Section 15 lists what waits for testing. Legal review required before launch.
> **Scope:** `backend/` (NestJS 12, Prisma 7, PostgreSQL, Redis), `mobile/` (Expo SDK 58)
> **Depends on:** [Authentication & Authorization](./auth-spec.md), [Expenses and Groups](./bills-spec.md) (people, bank accounts, reports, activity)

---

## 1. What it is

Every member pays the same amount per hand each cycle. One member collects the whole pot each cycle, until every number has collected.

**For now, members pay the organizer, and the organizer pays the recipient.** Poola records it. It never collects, holds, pays out, guarantees or recovers the money.

### Words we use

| Term | Meaning |
| :--- | :--- |
| **Ajo** | One rotation. |
| **Organizer** | The member who creates it, collects each cycle and pays out. |
| **Slot** | One place in the rotation, with one number. |
| **Number** | The cycle in which that slot collects. |
| **Hand** | One slot held by a member. Two hands means two numbers. |
| **Cycle** | One period: everyone pays in, and one number collects. |
| **Recipient** | The member collecting in a cycle. |
| **Pot** | Slots × the amount. |

---

## 2. Decisions

| # | Decision | Choice |
| :- | :--- | :--- |
| 1 | Pay in | To the organizer's account, outside Poola |
| 2 | Confirmation | Member taps **I've paid**, and the organizer confirms |
| 3 | Pay out | Organizer taps **I've paid out**, and the recipient confirms |
| 4 | Who pays | Everyone, every cycle, including that cycle's recipient |
| 5 | Numbers | Random, join order, organizer assigns, or members pick |
| 6 | Timer | 1 hour from when a member joins |
| 7 | Random | One draw, when every slot is filled |
| 8 | Set upfront | Name, amount, slots, frequency, start date, number method |
| 9 | Who can join | Invited people, with the app and a verified bank account (no outage deferral) |
| 10 | How often | Daily, weekly, every two weeks or monthly. Daily means every day, or chosen days with at least 3 a week. |
| 11 | Late payment | Shown as late. The next cycle still starts. |
| 12 | Pot not complete | The organizer can still pay out, and the recipient sees what is missing |
| 13 | Push notifications | In the first release |

**Defaults to confirm:** daily ajo is paid by the end of the same day, every other cycle allows 3 days to pay, and a pot is at most ₦2,000,000. The second carries over from the earlier per-turn limit and is a setting, not a legal figure.

---

## 3. Flow

```mermaid
flowchart LR
    A["Set up"] --> B["Invite"]
    B --> C["Members join"]
    C --> D["Numbers given"]
    D -->|Start date| E["Cycle opens"]
    E --> F["Members pay organizer"]
    F --> G["Organizer confirms"]
    G --> H["Organizer pays out"]
    H --> I["Recipient confirms"]
    I -->|More numbers| E
    I -->|Last number| J["Completed"]
```

1. **Set up:** the organizer fills in section 4 and is the first to join.
2. **Invite:** by phone. People with an account see an invitation. Others get an install link from the organizer, and see it once they verify that phone.
3. **Join:** the screen shows the terms and **"Poola doesn't hold, guarantee or recover this money. Only join with people you trust."**
4. **Numbers:** section 5.
5. **Start:** on the start date, once every number has a member. Until then it waits, and the organizer can move the date.
6. **Each cycle:** pay in, confirm, pay out, confirm.
7. **Finish:** completed when the last recipient confirms. Late amounts can still be recorded after that.

Before the start, the organizer can edit, remove people or cancel, and members can leave. A number that is given up becomes available again.

---

## 4. Data collected

| Field | Required | Rules |
| :--- | :--- | :--- |
| Name | Yes | 1 to 60 characters |
| Amount per hand | Yes | Whole naira, at least ₦100 |
| Slots | Yes | 3 to 30. The pot must be within the limit. |
| Frequency | Yes | Daily, weekly, every two weeks, monthly |
| Days of the week | Daily only. Default: every day | 3 to 7 days |
| Start date | Yes | Today or later |
| Number method | Yes | Random, join order, organizer assigns, members pick |
| Days to pay | Default: 3. Not for daily. | 1 to 6 |
| Members | Yes | Name and phone |
| Hands | Default: 1 | Up to 3 each, set by the organizer when inviting |

**Not collected:** BVN, NIN, address, or a full contacts upload.

### Dates

- All dates are in WAT. Cycle 1 opens on the start date, and later cycles open one frequency apart.
- Monthly cycles keep the original day, or the month's last day if shorter.
- A contribution is late after the end of the last day to pay.

### Daily ajo

- Every day by default. The organizer can choose how many days a week, from 3 to 7.
- Poola preselects the days, and the organizer can change which ones:

| Days a week | Preselected |
| :- | :--- |
| 7 | Every day |
| 6 | Monday to Saturday |
| 5 | Monday to Friday |
| 4 | Monday, Tuesday, Thursday, Friday |
| 3 | Monday, Wednesday, Friday |

- Each chosen day is one cycle: everyone pays in, and one number collects. Cycle 1 opens on the first chosen day on or after the start date.
- The last day to pay is the same day.
- Like other settings, the days can be changed before the ajo starts.

**Example:** 10 slots on Monday, Wednesday and Friday, starting on a Monday, finish on the fourth Monday.

**Example:** 10 slots at ₦20,000. Each hand pays ₦20,000 for 10 cycles, ₦200,000 in total, and collects ₦200,000 once.

---

## 5. Numbers

| Method | How a member gets a number | If 1 hour passes |
| :--- | :--- | :--- |
| **Random** | One draw on the server, when every slot is filled | No timer |
| **Join order** | Next position in order of joining | No timer. If that number is taken, a random available one. |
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

## 6. Paying in

1. A cycle opens, and each member owes their hands × the amount.
2. Members see the amount, last day to pay and organizer's account. They transfer it and tap **I've paid**.
3. The organizer confirms, or rejects it and the member can try again.
4. The organizer can also record a payment they received.

| Status | Meaning |
| :--- | :--- |
| `DUE` | Open and unpaid |
| `PENDING` | Waiting for the organizer |
| `PAID` | Confirmed |
| `LATE` | Unpaid after the last day, with nothing pending |

- A contribution is paid in full, in one payment.
- The organizer's own contribution is marked paid when the cycle opens.
- The organizer can undo a confirmation. It stays in history.
- Nothing is confirmed automatically.

---

## 7. Paying out

1. The organizer sees the recipient's verified account, how much is confirmed, and who has not paid.
2. They send the money, enter the amount (default: the confirmed total) and tap **I've paid out**.
3. The recipient confirms, or taps **I didn't receive it** and the organizer can try again.

- A cycle can have more than one payout, for example when a late member pays. Pending and confirmed payouts together cannot exceed the pot.
- If less than the pot was sent, the recipient sees the difference and how many members have not paid.
- When the organizer is the recipient, recording the payout confirms it.

| Cycle status | Meaning |
| :--- | :--- |
| `UPCOMING` | Not open |
| `COLLECTING` | Open, nothing paid out |
| `PAYOUT_PENDING` | Waiting for the recipient |
| `PART_PAID_OUT` | Confirmed payouts are below the pot |
| `PAID_OUT` | Confirmed payouts equal the pot |

---

## 8. Visibility and safety

- **Members see** every number, date, contribution status and payout. Nothing is visible outside the ajo.
- **Organizer's account:** shown to members with something to pay, from the day the cycle opens.
- **Recipient's account:** shown to the organizer only, during that cycle and until the pot is paid out.
- **Changed account:** those who would pay into it are notified, and the page shows when it changed.
- **Joining:** by the invited, verified phone only. Forwarding a link does nothing.
- **Privacy:** the organizer cannot tell whether a phone has an account until that person joins.
- **Report:** members and invited people can report an ajo with the expenses spec's reasons.

---

## 9. Main screen

Each active ajo shows its next action: **"Pay ₦20,000 by 4 Dec"**, **"3 payments to confirm"**, or **"You collect on 1 Mar"**. Ajo amounts are not debts between people, so they never enter a balance, **Owes you** or **You owe**.

---

## 10. Push notifications

| When | To |
| :--- | :--- |
| Invitation | Invited person |
| A member joined and needs a number | Organizer, if they assign |
| Number given | Member |
| Started, cancelled or changed | Members |
| Cycle open, due tomorrow (not for daily), now late | Members who have not paid |
| Someone says they paid | Organizer |
| Payment confirmed or rejected | Payer |
| Paid out | Recipient |
| Payout confirmed or not received | Organizer |
| Bank account changed | Those who would pay into it |

- Sent through Expo Notifications. Permission is asked when joining the first ajo, not at install.
- Nothing is sent from 9 pm to 8 am WAT, except messages about a running 1-hour timer.
- Lock-screen text has no amounts or account numbers.
- Each type can be turned off, except account changes.
- The same items appear in an in-app activity list.

**Jobs (BullMQ on Redis):** number timers, start, open cycles, reminders, pushes. All have idempotent keys, so a retry never acts twice.

---

## 11. Permissions

| Action | Organizer | Recipient | Other member | Invited |
| :--- | :---: | :---: | :---: | :---: |
| View the ajo | Yes | Yes | Yes | Terms only |
| Edit, invite, remove, cancel before start | Yes | No | No | No |
| Join or decline | N/A | N/A | N/A | Yes |
| Leave before start | No | N/A | Yes | N/A |
| Assign a number | If that method | No | No | No |
| Pick a number | Own | N/A | Own | No |
| Say "I've paid" | N/A | Yes | Yes | No |
| Confirm, reject, record or undo a payment | Yes | No | No | No |
| Record a payout | Yes | No | No | No |
| Confirm or reject a payout | Only as recipient | Yes | No | No |
| Report | No | Yes | Yes | Yes |

Anyone else gets `404`.

---

## 12. Data model

Relations are shortened. `Report` and `ActivityEvent` are shared with the expenses spec.

```prisma
enum AjoStatus {
  SETUP
  ACTIVE
  COMPLETED
  CANCELLED
}

enum AjoFrequency {
  DAILY
  WEEKLY
  BIWEEKLY
  MONTHLY
}

enum AjoNumberMethod {
  RANDOM
  JOIN_ORDER
  ORGANIZER_ASSIGNS
  MEMBERS_PICK
}

enum AjoMemberStatus {
  INVITED
  JOINED
  DECLINED
  LEFT
}

enum AjoPaymentState {
  PENDING
  CONFIRMED
  REJECTED
  REVERSED
}

enum NotificationType {
  AJO_INVITATION
  AJO_NUMBER_NEEDED
  AJO_NUMBER_GIVEN
  AJO_CHANGED
  AJO_CYCLE_OPEN
  AJO_DUE_SOON
  AJO_LATE
  AJO_PAYMENT_CLAIMED
  AJO_PAYMENT_DECIDED
  AJO_PAYOUT_SENT
  AJO_PAYOUT_DECIDED
  ACCOUNT_CHANGED
}

model Ajo {
  id           String          @id @default(uuid(7))
  name         String
  organizerId  String          // User
  amountKobo   BigInt          // per hand
  slots        Int
  frequency    AjoFrequency
  startsOn     DateTime        @db.Date
  weekdays     Int[]           // daily only: 1 Monday to 7 Sunday
  daysToPay    Int?            // null for daily, which is due the same day
  numberMethod AjoNumberMethod
  status       AjoStatus       @default(SETUP)
  startedAt    DateTime?
  endedAt      DateTime?
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  members AjoMember[]
  cycles  AjoCycle[]

  @@index([organizerId])
}

model AjoMember {
  id             String          @id @default(uuid(7))
  ajoId          String
  personId       String          // Person
  displayName    String
  hands          Int             @default(1)
  status         AjoMemberStatus @default(INVITED)
  joinPosition   Int?            // first position, counted in hands
  numberDeadline DateTime?       // end of the 1-hour timer
  joinedAt       DateTime?

  ajo           Ajo               @relation(fields: [ajoId], references: [id])
  cycles        AjoCycle[]
  contributions AjoContribution[]

  @@unique([ajoId, personId])
  @@index([personId, status])
}

// One per slot, created with the ajo. Its number is its turn.
model AjoCycle {
  id          String    @id @default(uuid(7))
  ajoId       String
  number      Int
  recipientId String?   // AjoMember who holds this number
  opensOn     DateTime? @db.Date // set at the start
  dueOn       DateTime? @db.Date
  openedAt    DateTime?

  ajo           Ajo               @relation(fields: [ajoId], references: [id])
  recipient     AjoMember?        @relation(fields: [recipientId], references: [id])
  contributions AjoContribution[]
  payouts       AjoPayout[]

  @@unique([ajoId, number])
  @@index([opensOn])
}

// Created when the cycle opens. Status is calculated.
model AjoContribution {
  id         String @id @default(uuid(7))
  cycleId    String
  memberId   String
  amountKobo BigInt // hands x amount

  cycle    AjoCycle     @relation(fields: [cycleId], references: [id])
  member   AjoMember    @relation(fields: [memberId], references: [id])
  payments AjoPayment[]

  @@unique([cycleId, memberId])
}

// One attempt to pay a contribution. At most one is pending or confirmed.
model AjoPayment {
  id             String          @id @default(uuid(7))
  contributionId String
  method         PaymentMethod   // from the expenses spec, never WAIVER
  state          AjoPaymentState
  recordedById   String          // Person
  decidedAt      DateTime?
  createdAt      DateTime        @default(now())

  contribution AjoContribution @relation(fields: [contributionId], references: [id])

  @@index([contributionId, state])
}

model AjoPayout {
  id         String          @id @default(uuid(7))
  cycleId    String
  amountKobo BigInt
  method     PaymentMethod
  state      AjoPaymentState
  decidedAt  DateTime?
  createdAt  DateTime        @default(now())

  cycle AjoCycle @relation(fields: [cycleId], references: [id])

  @@index([cycleId, state])
}

model PushDevice {
  id         String    @id @default(uuid(7))
  userId     String
  token      String    @unique
  platform   DevicePlatform
  disabledAt DateTime?
  updatedAt  DateTime  @updatedAt

  @@index([userId])
}

model Notification {
  id        String           @id @default(uuid(7))
  userId    String
  type      NotificationType
  dedupeKey String           @unique // stops a retried job sending twice
  data      Json
  readAt    DateTime?
  sentAt    DateTime?
  createdAt DateTime         @default(now())

  @@index([userId, createdAt])
}
```

`User.mutedTypes` (auth spec) lists the notification types a user turned off.

**Rules enforced in SQL:** hands are 1 to 3, slots are 3 to 30, days to pay are 1 to 6 and empty for daily, a daily ajo has 3 to 7 different weekdays and any other has none, amounts are above zero, and a contribution has at most one pending or confirmed payment.

---

## 13. API

All routes need an onboarded user. Amounts are integer kobo. Creating an ajo, payment or payout needs an `Idempotency-Key`.

| Method & path | Purpose |
| :--- | :--- |
| `POST`, `GET /v1/ajo` | Create or list |
| `GET`, `PATCH /v1/ajo/:id` | Read, or edit before start |
| `POST`, `DELETE /v1/ajo/:id/members`, `/:memberId` | Invite or remove before start |
| `POST /v1/ajo/:id/join`, `/decline`, `/leave`, `/cancel` | Respond, leave or cancel |
| `PUT /v1/ajo/:id/members/:memberId/numbers` | Assign or pick numbers |
| `GET /v1/ajo/:id/cycles`, `/cycles/:number` | Schedule, cycle details |
| `POST /v1/ajo/contributions/:cid/payments` | Say you paid, or record one |
| `POST /v1/ajo/payments/:pid/confirm`, `/reject`, `/reverse` | Organizer decides or undoes |
| `POST /v1/ajo/:id/cycles/:number/payouts` | Record a payout |
| `POST /v1/ajo/payouts/:pid/confirm`, `/reject` | Recipient decides |
| `GET /v1/ajo/:id/activity` | History |
| `POST /v1/ajo/:id/report` | Report |
| `PUT`, `DELETE /v1/users/me/push-devices` | Register or remove a device |
| `GET /v1/notifications`, `POST /:id/read` | Activity list |
| `GET`, `PATCH /v1/users/me/notification-settings` | Notification choices |

Joining, numbers, payments and payouts lock the ajo in one transaction.

**Backend modules:** `ajo`, `notifications`. Dates, positions and the draw are pure functions. **Mobile screens:** ajo list, set up, invite, join, numbers, ajo, cycle, confirm payments, pay out.

---

## 14. Acceptance tests

- Every number ends with exactly one member, for all four methods, random hands, timeouts and simultaneous joins.
- Over a full ajo, every member pays in exactly what they collect.
- The Tobi example in section 5 matches.
- An organizer's or member's timer ends after 1 hour, and a retried job changes nothing more.
- The random draw happens once, and only when every slot is filled.
- It never starts while a number has no member.
- Only the organizer can confirm a payment, and only the recipient can confirm a payout.
- Two simultaneous claims leave one pending payment.
- Payouts never exceed the pot, including two at the same moment.
- A late payment does not delay the next cycle.
- Bank details appear only to those in section 8.
- No push shows an amount, and only timer messages are sent from 9 pm to 8 am WAT.
- Monthly dates from the 31st land on valid days.
- Daily ajo opens only on chosen days, never with fewer than 3 a week, and the section 4 example matches.
- Ajo amounts never change a balance.

---

## 15. Waits for testing

Changing terms after people join, agreeing to terms again, replacing members, empty slots at the start date, dropping out, missed payment rules, swaps, ending early, grace periods, house rules, payment screenshots, part payments, organizer handover, and an organizer or member deleting their account mid-ajo.

---

## 16. Before launch

1. **Legal review** of this model. The organizer now collects everyone's money, so it must cover that, the wording and the pot limit.
2. **Terms of service** saying Poola only keeps records, with no guarantee or recovery.
3. **Risk to accept:** an organizer can disappear with a pot, and a member can collect early and stop paying. Poola cannot prevent either yet.
4. **Public copy:** the landing page must not imply Poola holds or guarantees money.

## 17. Later, with a licensed partner bank

Poola collects and pays out, automatic debit, KYC and higher limits.
