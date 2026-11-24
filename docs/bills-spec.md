# Poola: Bills Specification

> **Status:** v1. Core decisions agreed for Part A (individual bills) and Part B (group bills).
> **Scope:** `backend/` (NestJS 12, Prisma 7, PostgreSQL), `mobile/` (Expo SDK 58), `web/` (Next.js 16)
> **Depends on:** [Authentication & Authorization](./auth-spec.md)

---

## 1. Where this fits

Poola is a shared money management platform: it helps whenever money involves more than one person. It starts with three features:

| # | Feature | Document |
| :- | :--- | :--- |
| 1 | **Individual bills:** one bill, split once | This document, Part A |
| 2 | **Group bills:** a group that keeps adding bills, with a running balance | This document, Part B |
| 3 | **Ajo/esusu:** a fixed contribution each round, one person collects each time | [`ajo-spec.md`](./ajo-spec.md) |

### Words we use

| Term | Meaning |
| :--- | :--- |
| **Bill** | One shared cost. The PRD calls this an "entry". |
| **Split** | How a bill is divided. |
| **Share** | One person's part of a bill. |
| **Payer** | Whoever paid the bill. The others owe the payer. |
| **Creator** | Whoever logged the bill, also called its author. Not always the payer. |
| **Owner** | The user who runs a group. For an individual bill, the creator. |
| **Settle up** | Work out the final payments and start a new period. |
| **Group** | People who share bills. `BillGroup` in code. Replaces "tab". |
| **Participant** | One person in a `BillGroup`, with or without an account. |
| **Person** | Someone in a user's private Poola people list. |

Nobody is permanently a creditor or debtor. Who owes whom is worked out from each bill.

---

## 2. Decisions

| # | Decision | Choice |
| :- | :--- | :--- |
| 1 | Container | Every bill lives in a `BillGroup`. An individual bill gets a hidden one with `kind = INDIVIDUAL` and exactly one bill. There is no separate split model. |
| 2 | Phone numbers | Optional for people you add. Still mandatory for account holders. |
| 3 | Bank details | Required in onboarding, name-verified. Section 4. |
| 4 | Payer | Anyone on the bill, from day one. |
| 5 | Money movement | Directly between people. Poola records it and holds nothing. |
| 6 | Amounts | Integer kobo, NGN only. No floating point. |
| 7 | Leftover kobo | Goes to the payer if they have a share, otherwise the first participant. |
| 8 | Confirmation | The person owed confirms payment. Section 8 covers people without accounts. |
| 9 | Editing | Individual bills: money fields lock once a payment is recorded. Undo the payment to edit. |
| 10 | Phone encryption | Not for now. Bank account numbers are still encrypted. |
| 11 | Receipts | No split receipts. Direction undecided. |
| 12 | Bill photos | Included in the first release. Section 8. |
| 13 | Bills that aren't yours | Hide and report, until disputes exist. Section 8. |
| 14 | How long things last | Bills stay open until settled. Links stop 90 days after that. |

---

# Part A: Individual bills

## 3. Scope

**In:** onboarding bank details, people, creating and editing a bill, all split types, bill photos, recording payments, hide and report, view-only links, Home totals, history.

**Later:** Paystack payments, reminders, disputes, instalments, offline sync, widgets, virtual accounts.

---

## 4. Bank details in onboarding

Onboarding becomes: **verify phone → name → bank account → Home**.

1. The user picks a bank and enters a 10-digit account number.
2. The API resolves the account name through the payments provider (Paystack first).
3. The user sees the name and taps **This is my account**. An unresolved account cannot be saved.

Rules:

- **Provider outage:** if the provider is down, the API grants a deferral (`User.payoutDeferredAt`). The user can log bills but cannot share links until an account is verified. A wrong account number does not grant one.
- **Changing it:** requires a fresh OTP, is logged, and notifies the user. Open links show the new account.
- **Lookup abuse:** at most 5 lookups an hour and 10 a day per user.
- **Storage:** the account number is encrypted at field level. Only the last 4 digits are kept in plain text.

**Later, virtual accounts:** `PayoutAccount.type` leaves room for them. They need a licensed partner and probably BVN or NIN checks, so none of that is collected now.

**Trade-off to watch:** this adds a step before the first bill, including for people who joined only to see what they owe. Measure drop-off here against the PRD target of 60 seconds from install to first bill.

---

## 5. User flow

```mermaid
flowchart LR
    A["Home: Split a bill"] --> B["Amount"]
    B --> C["People and split"]
    C -->|Save| D["Bill saved"]
    D --> E["Share links"]
    E --> F["Track payments"]
    F -->|All paid or waived| G["Settled"]
```

1. **Amount:** keypad first, with an optional "what's it for".
2. **People and split:** the user is already included. Recent people come first. Defaults are *paid by you, split equally, now*. Shares update live, and Save is here.
3. **Share:** one link per person, sent from the user's own WhatsApp or share sheet. Can be skipped.
4. **Track:** each share shows its status. The bill closes when nothing is outstanding.

**Target:** with recent people, saving a two-person equal split takes at most 3 taps after the amount.

**Home** shows two totals, **Owes you** and **You owe**, then open bills with the newest first.

---

## 6. Data collected

| Field | Required | Rules |
| :--- | :--- | :--- |
| Total | Yes | ₦1 to ₦100,000,000 |
| People | Yes | 2 to 50 including the creator |
| Person's name | Yes | 1 to 60 characters |
| Person's phone | No | Nigerian, normalized as in the auth spec |
| Payer | Default: creator | Any participant |
| Split type | Default: equal | Section 7 |
| Bill date | Default: now | Up to 90 days back, never in the future |
| Title | No | Up to 80 characters. Falls back to category, then "Bill on 24 Nov". |
| Category | No | Food, Transport, Data, Groceries, Rent, Utilities, Fun, Other |
| Due date | No | On or after the bill date |
| Bill photo | No | One per bill. Section 8. |

**Never collected for bills:** BVN, NIN, address, location, bank SMS, or a full contacts upload. Choosing from contacts uses the system's single-contact picker.

The creator must be the payer or have a share. Nobody can log a bill that involves only other people.

---

## 7. Split rules

| Type | Input | Example: ₦10,000, you paid, with James and Tobi |
| :--- | :--- | :--- |
| `EQUAL` | Who is in | You ₦3,333.34, James ₦3,333.33, Tobi ₦3,333.33 |
| `EXACT` | Amount each | ₦2,000, ₦5,000, ₦3,000 |
| `PERCENTAGE` | Basis points totalling 10,000 | 20%, 50%, 30% |
| `SHARES` | Whole numbers 1 to 100 | 1:2:2 gives ₦2,000, ₦4,000, ₦4,000 |
| `FULL` | Nothing | James and Tobi owe ₦5,000 each |

1. Round each share down to a whole kobo.
2. Give all leftover kobo to the payer if they have a share, otherwise to the first participant in saved order.
3. The shares must equal the total. Save stays disabled and shows the difference until they do.
4. A non-payer cannot have a zero share. Remove them instead.

Mobile calculates a preview. **The server recalculates and is authoritative.** Both use the same test cases.

---

## 8. Payments and statuses

Each non-payer owes their share to the payer. Payments happen outside Poola and are recorded here.

| Situation | Who records it | Result |
| :--- | :--- | :--- |
| The person owed has an account | Them | `CONFIRMED` |
| Debtor has an account and says they paid | Debtor | `PENDING` until the person owed confirms or rejects |
| The person owed has no account | The creator, for any share | `SELF_MARKED`, labelled "marked by [name]" |
| The person owed forgives some or all | Them, with an account | `CONFIRMED` with method `WAIVER` |

- `CONFIRMED` and `SELF_MARKED` reduce the balance. `PENDING`, `REJECTED` and `REVERSED` do not.
- If the person owed later joins, they can reject a `SELF_MARKED` payment, which reopens the share.
- Part payments are allowed. A payment cannot exceed what is outstanding, including pending amounts.
- Undoing a payment reverses it and keeps it in history. The recorder or the person owed can do this.

**Share status** (calculated): `UNPAID`, `PENDING`, `PART_PAID`, `PAID`, `WAIVED`.
**Bill status:** `OPEN`, then `SETTLED` when every share is paid or waived. A reversal reopens it.

### Editing and deleting

- Only the creator can edit or delete.
- Total, payer, people and split lock while any pending or counted payment exists.
- Title, category, due date and photo stay editable.
- Deleting is a soft delete and is also blocked while such a payment exists.
- Every change is stored with who, when, before and after.
- An edit based on an old `version` returns `409`.

### Bill photos

- One per bill, from the camera or gallery. Compressed on the phone, at most 2 MB, JPEG or WebP.
- Uploaded after the bill saves, so a slow network never blocks saving. Failed uploads can be retried.
- Stored in a private S3-compatible bucket (Cloudflare R2 per the PRD) and served through short-lived signed URLs.
- The server checks the file type and strips metadata, including location.
- Visible to everyone on the bill, including through links. Only the creator can add, replace or remove it.
- Deleted 24 months after the bill settles.

### Hide and report

For a bill that appears on someone's Home but isn't theirs:

- **Hide** removes it from their Home and totals only. It is private, reversible, and does not change anyone else's record.
- **Report** also hides it and sends a reason for review: "I don't know this person", "This isn't my bill", "Harassment" or "Other".
- Available to linked participants, not the creator. Reporting from a link without an account comes with disputes.
- When reminders exist, 3 reports from different people pause that creator's reminders until reviewed.

---

## 9. Links and privacy

Links reuse `DebtorAccessLink` with the `VIEW` scope.

- **Page shows:** the creator, title, date, total, the split, the viewer's own share and status, history, and where to pay.
- **Others' payment status is hidden.** Names and shares are shown so the numbers can be checked, but nobody is publicly shamed.
- **Bank details:** only the payer's account is shown. If someone else logged that payer, the details stay hidden until the payer accepts the bill in the app. Otherwise anyone could get a user's bank details by naming them as payer.
- **Sharing again:** tokens are stored hashed and cannot be shown twice, so each share creates a new link. Up to 5 can be active per participant. Earlier links keep working.
- **Previews:** WhatsApp previews contain no names or amounts, and do not count as opens.
- **Who can create links:** the creator, or the payer if they have an account. The creator can revoke any link.
- **Expiry:** links work while the bill is open and for 90 days after it settles. Reopening the bill clears the expiry.

### Linking people to accounts

- When a user verifies a phone, matching unlinked `Person` and `Participant` records link to them.
- Without a phone, opening a link never claims a record, because links can be forwarded. The creator can add the phone later.
- A linked user sees the bill on Home but not the creator's other bills.
- People lists are private to their owner. Two entries with the same name and no phone are never merged automatically.
- A user can add up to 30 new people a day.

---

## 10. Data model

Relations to `User` are shortened. Final schema is checked against Prisma 7 docs at implementation.

```prisma
enum BillGroupKind {
  INDIVIDUAL
  ONGOING
  EVENT
}

enum SplitType {
  EQUAL
  EXACT
  PERCENTAGE
  SHARES
  FULL
}

enum BillStatus {
  OPEN
  SETTLED
}

enum PaymentMethod {
  TRANSFER
  CASH
  OTHER
  WAIVER
}

enum PaymentState {
  PENDING
  CONFIRMED
  SELF_MARKED
  REJECTED
  REVERSED
}

enum PayoutType { // VIRTUAL_ACCOUNT later
  BANK_ACCOUNT
}

model PayoutAccount {
  id               String     @id @default(uuid(7))
  userId           String
  type             PayoutType @default(BANK_ACCOUNT)
  bankCode         String
  bankName         String
  accountNumberEnc String     // encrypted
  accountLast4     String
  accountName      String     // resolved by the provider
  verifiedAt       DateTime
  replacedAt       DateTime?  // null = current; one current per user
  createdAt        DateTime   @default(now())

  @@index([userId, replacedAt])
}

model Person {
  id          String   @id @default(uuid(7))
  ownerId     String   // whose people list
  displayName String
  phoneE164   String?
  userId      String?  // set when that phone is verified
  lastUsedAt  DateTime @default(now())
  createdAt   DateTime @default(now())

  participants Participant[]

  @@unique([ownerId, phoneE164])
  @@index([phoneE164])
}

model BillGroup {
  id        String        @id @default(uuid(7))
  kind      BillGroupKind
  name      String?       // null for INDIVIDUAL
  ownerId   String        // User
  emoji     String?
  color     String?
  splitType SplitType     @default(EQUAL) // usual split
  ownerOnly Boolean       @default(false) // who can add bills
  simplify  Boolean       @default(true)  // fewest payments
  endsAt    DateTime?     // events
  closedAt  DateTime?
  version   Int           @default(1)     // bumped by every bill, payment or setting change
  createdAt DateTime      @default(now())

  participants Participant[]
  bills        Bill[]
  settleUps    SettleUp[]
}

model Participant {
  id          String  @id @default(uuid(7))
  groupId     String
  personId    String? // null for the owner
  userId      String? // set for account holders
  displayName String
  position    Int
  acceptedAt  DateTime? // set at once for the owner
  declinedAt  DateTime?
  leftAt      DateTime?

  group  BillGroup @relation(fields: [groupId], references: [id])
  person Person?   @relation(fields: [personId], references: [id])

  @@unique([groupId, userId])
  @@unique([groupId, position])
  @@index([userId])
}

model Bill {
  id              String     @id @default(uuid(7))
  groupId         String
  authorId        String     // Participant
  payerId         String     // Participant
  viaLink         Boolean    @default(false)
  settleUpId      String?    // set = frozen
  payerAcceptedAt DateTime?  // set at once when the payer is the creator
  totalKobo       BigInt
  splitType       SplitType
  title           String?
  category        String?
  occurredAt      DateTime
  dueAt           DateTime?
  photoKey        String?
  status          BillStatus @default(OPEN)
  version         Int        @default(1)
  createdAt       DateTime   @default(now())
  updatedAt       DateTime   @updatedAt
  deletedAt       DateTime?

  group    BillGroup   @relation(fields: [groupId], references: [id])
  settleUp SettleUp?   @relation(fields: [settleUpId], references: [id])
  shares   BillShare[]
  events   BillEvent[]

  @@index([groupId, settleUpId])
}

model BillShare {
  id            String @id @default(uuid(7))
  billId        String
  participantId String
  shareKobo     BigInt
  splitValue    Int?   // basis points or weight

  bill     Bill      @relation(fields: [billId], references: [id])
  payments Payment[]

  @@unique([billId, participantId])
}

model Payment {
  id           String        @id @default(uuid(7))
  groupId      String
  fromId       String        // Participant who paid
  toId         String        // Participant owed
  shareId      String?       // individual bills
  transferId   String?       // group bills, when counted towards a transfer
  amountKobo   BigInt
  method       PaymentMethod
  state        PaymentState
  recordedById String        // Participant
  decidedById  String?       // Participant who confirmed, rejected or reversed
  decidedAt    DateTime?
  createdAt    DateTime      @default(now())

  share    BillShare? @relation(fields: [shareId], references: [id])
  transfer Transfer?  @relation(fields: [transferId], references: [id])

  @@index([groupId, fromId, toId, state])
  @@index([shareId, state])
}

model BillHide {
  billId    String
  userId    String
  createdAt DateTime @default(now())

  @@id([billId, userId])
}

model BillReport {
  id         String    @id @default(uuid(7))
  billId     String?   // one of billId or groupId
  groupId    String?
  reporterId String
  reason     String
  details    String?
  reviewedAt DateTime?
  createdAt  DateTime  @default(now())

  @@unique([billId, reporterId])
  @@unique([groupId, reporterId])
}

// Append-only. Lines in a batch always total 0.
model LedgerLine {
  id            String   @id @default(uuid(7))
  batchId       String
  groupId       String
  billId         String?
  paymentId      String?
  settleUpId     String?
  participantId  String
  counterpartyId String
  amountKobo     BigInt   // + is owed, - owes
  createdAt     DateTime @default(now())

  @@index([groupId, participantId, counterpartyId])
  @@index([batchId])
}

model BillEvent {
  id        String   @id @default(uuid(7))
  billId    String
  actorId   String   // Participant
  action    String
  before    Json?
  after     Json?
  createdAt DateTime @default(now())

  bill Bill @relation(fields: [billId], references: [id])

  @@index([billId, createdAt])
}
```

**Ledger example:** you pay ₦6,000 for you, James and Tobi. Each debt adds a pair of lines: James `-2,000` and you `+2,000`, then Tobi `-2,000` and you `+2,000`. You are owed ₦4,000, and your own share needs no lines. When James pays, he gets `+2,000` and you get `-2,000`. Edits and undone payments add reversing lines. Nothing is updated in place.

---

## 11. API

All routes need an onboarded user unless noted. Bodies are validated with Zod. Amounts are integer kobo. Every `POST` that creates a bill or payment needs an `Idempotency-Key`.

| Method & path | Purpose |
| :--- | :--- |
| `GET /v1/banks` | List banks (`@AllowIncompleteOnboarding()`) |
| `POST /v1/users/me/payout-account/resolve` | Look up an account name (`@AllowIncompleteOnboarding()`) |
| `GET`, `PUT /v1/users/me/payout-account` | Read or save it (`@AllowIncompleteOnboarding()`). Changing needs an OTP. |
| `POST /v1/users/me/payout-account/request-otp` | OTP for replacing an account |
| `GET`, `POST /v1/people` | List or add people |
| `PATCH /v1/people/:id` | Rename, or add a phone |
| `GET /v1/home` | Totals and recent open bills |
| `POST /v1/bills` | Create an individual bill |
| `GET /v1/bills` | List, filtered by status and direction, with a cursor |
| `GET`, `PATCH`, `DELETE /v1/bills/:id` | Read, edit, delete |
| `GET /v1/bills/:id/history` | Edit history |
| `POST /v1/bills/:id/photo`, `DELETE` | Upload, replace or remove the photo |
| `POST /v1/bills/:id/hide`, `DELETE` | Hide or unhide |
| `POST /v1/bills/:id/report` | Report a bill |
| `POST /v1/bills/:id/accept` | Payer accepts a bill someone else logged |
| `POST /v1/bills/:id/shares/:shareId/payments` | Record or claim a payment |
| `POST /v1/payments/:id/confirm`, `/reject`, `/reverse` | Decide or undo |
| `POST /v1/bills/:id/links` | Create a participant's link |
| `DELETE /v1/links/:id` | Revoke a link |
| `GET /v1/public/links/:token` | View a bill (`@DebtorLinkAccess('VIEW')`) |

**Access:** a user sees a bill only as its creator or a linked participant. Anything else returns `404`.

### Where it is built

- **Backend modules:** `payout-accounts`, `people`, `bills`, `payments`, `links`. The split calculator is a pure function.
- **Providers:** account lookups sit behind `PaymentsProvider`, photos behind a storage interface.
- **Mobile screens:** bank account, Home (replaces the placeholder), amount, people and split, share, bill details, bills list. A draft bill survives the app closing.
- **Web:** `web/app/s/[token]/page.tsx`.

---

## 12. Related auth changes

Applied in `auth-spec.md` v3: the bank account onboarding step, optional phones for added people, `groupId` on links, group wording, owner/payer/participant permissions, and several active links per participant.

---

## 13. Acceptance tests

- Shares equal the total for every split type, for 2 to 50 people, over random totals.
- Every ledger batch totals 0, and group balances total 0, after any mix of edits, payments and reversals.
- Repeating a create request with the same key makes one bill.
- Two simultaneous payments cannot exceed the outstanding amount.
- Locked fields cannot change while a pending or counted payment exists.
- A user cannot read or change a bill they are not on, or another user's people.
- A payer's bank details never appear before they accept a bill someone else logged.
- A link never shows other people's payment status.
- Verifying a phone links the right records, and opening a link never does.
- A new user cannot finish onboarding without a verified account, except by outage deferral.
- A failed photo upload never loses the bill, and stored photos contain no location data.
- Hiding a bill changes only the hider's Home and totals.
- A link stops 90 days after settlement and works again if the bill reopens.
- Screens hold at 360dp and 1.3x text size.

---

# Part B: Group bills

Part A's rules for people, splits, photos, links and privacy apply unless this part says otherwise.

## 14. Scope

**In:** creating groups, inviting, adding bills in the app or through a link, running balances, payments at any time, manual settle-up, leaving, handing over and closing.

**Later:** automatic settle-up, Paystack payments, reminders, disputes, push notifications, recurring bills, offline sync, suggesting a group while logging an individual bill.

### Decisions

| # | Decision | Choice |
| :- | :--- | :--- |
| B1 | Who settles up | The owner only. Manual only. |
| B2 | Unpaid amounts | Carry forward into the next settle-up. |
| B3 | Payments | At any time, to someone you directly owe. |
| B4 | Fewest payments | On by default. Never needs more payments than paying back directly. |
| B5 | Editing | By the bill's author or the owner, until settle-up. Then corrections are new bills. |
| B6 | Joining late | Not added to earlier bills. |
| B7 | Leaving | Only when owing nobody and owed by nobody. The owner hands over first. |
| B8 | Adding through a link | Needs a phone the owner added, confirmed by code once per device. |

---

## 15. User flow

```mermaid
flowchart LR
    A["Start a group"] --> B["Invite people"]
    B --> C["Add bills"]
    C --> D["Running balance"]
    D --> C
    D -->|Owner settles up| E["Final payments"]
    E --> F["Pay and confirm"]
    F -->|Ongoing: next period| C
    F -->|Event over and all even| G["Closed"]
```

1. **Start a group:** name and people. Ongoing unless changed to an event.
2. **Invite:** one link per person through the share sheet. People with a linked account also see an invitation in the app.
3. **Add a bill:** the Part A screens with everyone current preselected and the group's usual split. From Home, the people step offers recent groups alongside **Just this once**.
4. **Group screen:** your balance first, then who owes whom, bills, and recent changes.
5. **Settle up:** a preview of the final payments, then confirm.
6. **Pay and confirm:** as in section 8, until everyone is even.

**Home** adds each group to the totals using the user's overall balance in that group: positive to **Owes you**, negative to **You owe**.

---

## 16. Data collected

| Field | Required | Rules |
| :--- | :--- | :--- |
| Group name | Yes | 1 to 60 characters. Two-person groups default to "You & James". |
| People | Yes | 2 to 50 including the owner |
| Type | Default: ongoing | Ongoing or event |
| End date | Events only | Today or later. Prompts to settle up, and late bills are still allowed. |
| Emoji, colour | No | From a fixed set |
| Usual split | Default: equal | Equal or shares. Can be changed on any bill. |
| Who can add bills | Default: everyone | Everyone or owner only |
| Fewest payments | Default: on | Off means everyone pays back directly |

A group bill collects the same data as an individual bill. A payment collects who paid, who received, amount and method.

---

## 17. Members

| Situation | Rule |
| :--- | :--- |
| Invited with an account | Can accept or decline. Until then they see the invitation and any bills naming them, but cannot add bills. |
| Declines | Loses access and cannot be put on new bills. Existing bills stay on the owner's record. |
| No account | Uses a link. Nothing to accept. |
| Joins late | Not added to earlier bills. |
| Leaves or is removed | Must owe nobody, be owed by nobody, and have no pending payments. Links are revoked. Bills naming them lock. History stays. |
| Added again | The same participant is restored. |
| Same account already in the group | A second record is not linked, and the owner is told about the duplicate. |

- Only the owner adds or removes people, changes settings, or creates links.
- The owner can hand over to any member who accepted. They must do this before leaving.
- If the owner deletes their account, the longest-standing accepted member takes over. With none, the group closes and becomes read-only.
- A group can be reported like a bill (section 8).

### What members see

- **Accepted members** see every bill, every balance and all history, so the numbers can be checked.
- **Link users** see bills and shares, but only their own balance and payments.
- **Bank details:** a member's account is shown only after they accept the group, and only to people who directly owe them. This replaces the per-bill acceptance in section 9.

---

## 18. Adding a bill through a link

1. The owner must have added the person's phone. Without one, the link is view-only and suggests asking the owner to add it.
2. The first time on each device, a code goes to **that saved number only**. The page shows its last 3 digits and never accepts a different number.
3. A correct code sets a secure, http-only cookie for that participant, valid for 90 days.
4. They enter amount, title, payer, and an equal or exact split. Photos are app-only.

- The bill is marked **Added by James via link** and appears in the owner's activity.
- Link users cannot edit or delete. The owner can, until settle-up.
- At most 20 bills a day per participant through a link.
- Blocked when only the owner can add bills. This is checked on every request, not when the link was made.
- Changing the saved phone signs out that participant's devices.

---

## 19. Balances

Every ledger line names a participant and a counterparty, which gives two figures:

- **Direct debt:** what A owes B, with their bills in both directions offset.
- **Overall balance:** a participant's total across everyone. All balances total 0.

**Payments mid-period** can go to anyone you directly owe, up to that amount, including pending payments. They come off the balance at once when counted.

Payments follow section 8. Where the person owed has no account, the **owner** records or decides payments, labelled "marked by [name]".

**Group bills do not lock when someone pays**, because payments belong to the group balance and not to one bill. An edit can therefore flip who owes whom.

---

## 20. Settling up

### Working out the payments

1. Take every direct debt.
2. If **fewest payments** is on, also calculate a simplified plan: match the person owed most with the person who owes most, pay the smaller amount, and repeat. Ties go to the lowest position.
3. Use the simplified plan **only if it needs fewer payments**. Otherwise use direct debts.

Every overall balance is the same either way.

**Example.** Dami pays ₦6,000 and Kene pays ₦9,000, each split equally with Tobi.

| | Payments |
| :--- | :--- |
| Direct debts | Tobi → Dami ₦2,000, Dami → Kene ₦1,000, Tobi → Kene ₦3,000 |
| Simplified | Tobi → Kene ₦4,000, Tobi → Dami ₦1,000 |

Step 3 matters. If A and B each owe X ₦3 and C owes Y ₦5, simplifying alone gives 4 payments instead of 3.

### Confirming

1. The owner previews the payments. The preview carries the group's `version`.
2. Confirming with an old version returns `409` and a fresh preview.
3. In one transaction that locks the group: create the settle-up, freeze its bills, create the transfers, and, if simplified, post ledger lines that replace direct debts with the transfers. No overall balance changes.
4. A bill saved at the same moment lands in exactly one period.

- Settling up needs at least one unsettled bill or debt. If everyone is even, it closes the period with no transfers.
- Pending payments are shown as a warning and treated as unpaid. If confirmed later they still count, and may leave the receiver owing.
- The frozen record never changes. No receipt or reference ID is created.

### After settling up

Transfers track progress, while the ledger remains the truth.

**Amount due** on a transfer is the smaller of *its amount minus payments towards it* and *the current direct debt*, never below 0.

| Status | Meaning |
| :--- | :--- |
| `UNPAID`, `PENDING`, `PART_PAID` | As in section 8 |
| `PAID` | Payments cover the full amount |
| `WAIVED` | The rest was forgiven |
| `COVERED` | New bills in the other direction cancelled what was left |
| `CARRIED` | Included in a later settle-up |

**Carry forward:** James owes you ₦2,000 from last week. This week you owe James ₦1,500. The amount due becomes ₦500, and the next settle-up starts from ₦500. The old transfer becomes `CARRIED`, so only one settle-up is ever active.

### Closing

- **Event:** closes when its end date has passed, it has been settled up, and nobody owes anything.
- **Ongoing:** the owner can close it when nobody owes anything.
- The owner can reopen a closed group. Links stop 90 days after closing, and reopening clears that.
- A group with no bills can be deleted. Any other group can only be closed.

---

## 21. Data model additions

`BillGroup`, `Participant`, `Bill`, `Payment` and `LedgerLine` are in section 10.

```prisma
enum TransferState {
  ACTIVE
  CARRIED
}

model SettleUp {
  id          String   @id @default(uuid(7))
  groupId     String
  number      Int      // 1, 2, 3 within the group
  createdById String   // Participant
  simplified  Boolean  // true if the simplified plan was used
  createdAt   DateTime @default(now())

  group     BillGroup  @relation(fields: [groupId], references: [id])
  bills     Bill[]
  transfers Transfer[]

  @@unique([groupId, number])
}

// Progress is calculated from payments and the ledger.
model Transfer {
  id         String        @id @default(uuid(7))
  settleUpId String
  fromId     String        // Participant
  toId       String        // Participant
  amountKobo BigInt
  state      TransferState @default(ACTIVE)

  settleUp SettleUp  @relation(fields: [settleUpId], references: [id])
  payments Payment[]

  @@unique([settleUpId, fromId, toId])
}

model LinkDevice {
  id            String    @id @default(uuid(7))
  participantId String
  tokenHash     String    @unique // SHA-256
  expiresAt     DateTime
  revokedAt     DateTime?
  createdAt     DateTime  @default(now())

  @@index([participantId])
}

model GroupEvent {
  id        String   @id @default(uuid(7))
  groupId   String
  actorId   String   // Participant
  action    String
  before    Json?
  after     Json?
  createdAt DateTime @default(now())

  @@index([groupId, createdAt])
}
```

---

## 22. API additions

`PATCH` and `DELETE /v1/bills/:id`, its photo, history and report routes, and the payment decision routes are shared with Part A.

| Method & path | Who | Purpose |
| :--- | :--- | :--- |
| `POST`, `GET /v1/groups` | Account holder | Create or list |
| `GET /v1/groups/:id` | Member | Group and your balance |
| `PATCH`, `DELETE /v1/groups/:id` | Owner | Settings, or delete when empty |
| `POST /v1/groups/:id/participants` | Owner | Add people |
| `DELETE /v1/groups/:id/participants/:pid` | Owner | Remove |
| `POST /v1/groups/:id/accept`, `/decline`, `/leave` | Member | Respond or leave |
| `POST /v1/groups/:id/owner` | Owner | Hand over |
| `POST /v1/groups/:id/close`, `/reopen` | Owner | Close or reopen |
| `POST`, `GET /v1/groups/:id/bills` | Member | Add or list bills |
| `GET /v1/groups/:id/balances` | Member | Overall and direct |
| `GET /v1/groups/:id/activity` | Member | Recent changes |
| `POST /v1/groups/:id/payments` | Member | Record or claim a payment |
| `POST /v1/groups/:id/settle-ups/preview` | Owner | Preview |
| `POST`, `GET /v1/groups/:id/settle-ups` | Owner to create, members to read | Settle up, history |
| `POST /v1/groups/:id/links` | Owner | Create a participant's link |
| `POST /v1/groups/:id/report` | Invited or accepted member | Report |
| `POST /v1/public/links/:token/otp/request`, `/verify` | Link | Confirm the device |
| `POST /v1/public/links/:token/bills` | Link with confirmed device | Add a bill |

Creating a group, bill, payment or settle-up needs an `Idempotency-Key`. Non-members get `404`. Device codes use the auth spec's OTP limits.

**Backend modules:** `groups`, `settle-ups`. The netting plan is a pure function. **Mobile screens:** groups list, create group, group, members, settings, record payment, settle-up preview, settle-up details. **Web:** group view and add-bill form under `/s/[token]`.

---

## 23. Acceptance tests

- Overall balances total 0 after any mix of bills, edits, payments, reversals and settle-ups.
- For random groups, the plan keeps every overall balance and never has more payments than direct debts. Include the A, B, C, X, Y case.
- Paying every transfer leaves everyone even when there are no new bills.
- Adding a bill while settling up puts it in exactly one period.
- Confirming an old preview fails and changes nothing.
- The ₦2,000 and ₦1,500 carry-forward example gives ₦500.
- A frozen bill cannot be edited or deleted by anyone.
- A payment recorded above the direct debt is refused, including two at the same moment.
- Nobody with a debt, credit or pending payment can leave or be removed.
- A late joiner is on no earlier bill.
- A device code is only ever sent to the saved phone, and changing that phone signs out devices.
- A link without a confirmed device, or in an owner-only group, cannot add bills.
- Bank details are hidden until acceptance, and from anyone who owes that person nothing.
- A link user never sees another person's balance or payments.
- Only the owner can settle up.
