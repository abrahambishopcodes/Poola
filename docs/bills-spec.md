# Poola: Expenses and Groups Specification

> **Status:** v2. Replaces the v1 bills model. Choices still to confirm are in section 3.
> **Scope:** `backend/` (NestJS 12, Prisma 7, PostgreSQL), `mobile/` (Expo SDK 58), `web/` (Next.js 16)
> **Depends on:** [Authentication & Authorization](./auth-spec.md)

---

## 1. Where this fits

Poola is a shared money management platform: it helps whenever money involves more than one person.

| # | Feature | What it answers | Document |
| :- | :--- | :--- | :--- |
| 1 | **Expenses:** log a cost with anyone | Who owes me, and who do I owe? | Part A |
| 2 | **Expense groups:** members keep logging costs together | Where does everyone in this group stand? | Part B |
| 3 | **Contribution groups:** members pay towards a pool | Who has paid, and how much is raised? | Part C |
| 4 | **Ajo/esusu:** members take turns collecting | Whose turn is it, and who has paid? | [`ajo-spec.md`](./ajo-spec.md) |

### Words we use

| Term | Meaning |
| :--- | :--- |
| **Expense** | One shared cost. Replaces "bill". |
| **Share** | One person's part of an expense. |
| **Payer** | Whoever paid. The others owe the payer. |
| **Creator** | Whoever logged the expense. Not always the payer. |
| **Balance** | The single amount between two people, across all their expenses outside groups. |
| **Group** | People sharing expenses or contributing to a pool. |
| **Owner** | The user who runs a group. |
| **Member** | One person in a group, with or without an account. `Participant` in code. |
| **Settle up** | Work out an expense group's final payments and start a new period. |
| **Pool** | The money a contribution group is raising. |
| **Part** | What each member pays into a pool. |
| **Person** | Anyone Poola knows about, with or without an account. |
| **Contact** | A user's own private entry for a person. |

Nobody is permanently a creditor or debtor.

---

## 2. Decisions

| # | Decision | Choice |
| :- | :--- | :--- |
| 1 | Expenses and groups | Separate. An expense needs no group. |
| 2 | Main screen | Shows people and groups, not expenses. |
| 3 | Balance | One per pair of people, across all their expenses outside groups. |
| 4 | Group balances | Kept separate from the balance between two people. |
| 5 | Payments between people | Reduce the balance. Not tied to one expense. |
| 6 | Group types | Expense or contribution, chosen at creation and never changed. |
| 7 | Contribution types | Fixed target, or fixed amount each. |
| 8 | Who holds a pool | The owner, outside Poola. |
| 9 | Fixed target | The owner locks the member list before collecting. Unlocking is possible until a payment is recorded. |
| 10 | Contribution rounding | Each part rounds up to the next naira. The extra is shown and belongs to the pool. |
| 11 | Spending log for pools | Not now. |
| 12 | Phone numbers | Optional for people you add. Mandatory for account holders. |
| 13 | Bank details | Required in onboarding, name-verified. Section 4. |
| 14 | Payer | Anyone on the expense. |
| 15 | Money movement | Directly between people. Poola records it and holds nothing. |
| 16 | Amounts | Integer kobo, NGN only. No floating point. |
| 17 | Leftover kobo in a split | Goes to the payer if they have a share, otherwise the first person. |
| 18 | Phone encryption | Not for now. Bank account numbers are still encrypted. |
| 19 | Receipts | No split receipts. Direction undecided. |
| 20 | Expense photos | Included in the first release. |

---

## 3. To confirm

These follow from the new model but have not been agreed yet. The rest of this document assumes them.

| # | Choice | Why |
| :- | :--- | :--- |
| C1 | **"Not mine" replaces Hide** outside groups (section 9) | Hiding changed only one side's totals, so two people could see different balances |
| C2 | **An expense can be edited after payments** (section 9) | Payments no longer belong to an expense, so there is nothing to lock against |
| C3 | **No due date on an expense** | Money is owed on a balance, so one expense cannot be late |
| C4 | **Expense name is required** | It is how people recognise it on a person's page |
| C5 | **A balance between two people without accounts is not collected** until one joins (section 8) | Neither can record or confirm a payment |
| C6 | **Ongoing and event groups become one type** with an optional end date | Expense and contribution are now the types that matter |
| C7 | **Contribution groups allow 200 people** | Class and association collections exceed 50 |

---

# Part A: Expenses

## 4. Bank details in onboarding

Onboarding is: **verify phone → name → bank account → Home**.

1. The user picks a bank and enters a 10-digit account number.
2. The API resolves the account name through the payments provider (Paystack first).
3. The user sees the name and taps **This is my account**. An unresolved account cannot be saved.

Rules:

- **Provider outage:** if the provider is down, the API grants a deferral (`User.payoutDeferredAt`). The user can log expenses but cannot share links or open a collection until an account is verified. A wrong account number does not grant one.
- **Changing it:** requires a fresh OTP, is logged, and notifies the user. Open links show the new account.
- **Lookup abuse:** at most 5 lookups an hour and 10 a day per user.
- **Storage:** the account number is encrypted at field level. Only the last 4 digits are kept in plain text.

**Later, virtual accounts:** `PayoutAccount.type` leaves room for them. They need a licensed partner and probably BVN or NIN checks, so none of that is collected now.

**Trade-off to watch:** this adds a step before the first expense. Measure drop-off here against the PRD target of 60 seconds from install to first expense.

---

## 5. User flow

```mermaid
flowchart LR
    A["Log an expense"] --> B["Amount and name"]
    B --> C["People and split"]
    C -->|Save| D["Balances change"]
    D --> E["Main screen: people"]
    E --> F["Person page"]
    F --> G["Record a payment"]
    F --> H["Share a link"]
```

1. **Amount and name:** keypad first, then name and category.
2. **People and split:** the user is already included, with recent people first. Defaults are *paid by you, split equally, now*. Shares update live, and Save is here.
3. **Main screen:** two totals, **Owes you** and **You owe**, then people and groups with the latest activity first.
4. **Person page:** the balance, every expense and payment involving both people, and **Record a payment** and **Share**.

**Target:** with recent people, saving a two-person equal split takes at most 3 taps after the amount and name.

### Main screen rules

- A person appears when their balance with you is not zero, or something between you is marked "Not mine". Everyone else is under **Settled**.
- An expense never appears as its own row.
- Totals add up balances with people and your overall balance in each expense group. Contributions are not debts, so they are left out.
- An expense group shows your overall balance in it. A contribution group shows what you have left to pay, or what has been raised if you own it.

### Example

You pay ₦30,000 for yourself, Billy and Alicia, split equally. Later, Billy pays ₦12,000 split equally with you.

| | After the first | After both |
| :--- | :--- | :--- |
| Billy | Owes you ₦10,000 | Owes you ₦4,000 |
| Alicia | Owes you ₦10,000 | Owes you ₦10,000 |

Billy's page lists both expenses. Billy and Alicia owe each other nothing.

If Alicia pays for you and Billy, that expense also appears on Billy's page, because it involves both of you. It is marked **No change between you and Billy**.

---

## 6. Data collected

| Field | Required | Rules |
| :--- | :--- | :--- |
| Total | Yes | ₦1 to ₦100,000,000 |
| Name | Yes | 1 to 80 characters |
| Category | Default: Other | Food, Transport, Data, Groceries, Rent, Utilities, Fun, Other |
| People | Yes | 2 to 50 including the creator |
| Person's name | Yes | 1 to 60 characters |
| Person's phone | No | Nigerian, normalized as in the auth spec |
| Payer | Default: creator | Anyone on the expense |
| Split type | Default: equal | Section 7 |
| Date | Default: now | Up to 90 days back, never in the future |
| Photo | No | One per expense |

**Never collected:** BVN, NIN, address, location, bank SMS, or a full contacts upload. Choosing from contacts uses the system's single-contact picker.

The creator must be the payer or have a share. Nobody can log an expense that involves only other people.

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
2. Give all leftover kobo to the payer if they have a share, otherwise to the first person in saved order.
3. The shares must equal the total. Save stays disabled and shows the difference until they do.
4. Only the payer can have a zero share. Remove anyone else instead. The payer always has a row, even at zero.

Mobile calculates a preview. **The server recalculates and is authoritative.** Both use the same test cases.

---

## 8. Balances and payments

Saving an expense makes each other person owe the payer their share. The balance between two people is the total of everything between them, in both directions, outside groups.

| Situation | Who records it | Result |
| :--- | :--- | :--- |
| The person owed has an account | Them | `CONFIRMED` |
| The person owing has an account and says they paid | Them | `PENDING` until the person owed confirms or rejects |
| The person owed has no account | The person owing, if they have one | `SELF_MARKED`, labelled "marked by [name]" |
| The person owed forgives some or all | Them, with an account | `CONFIRMED` with method `WAIVER` |
| Neither has an account | Nobody | Kept, and collectable once either joins |

- `CONFIRMED` and `SELF_MARKED` payments change the balance. `PENDING`, `REJECTED` and `REVERSED` do not.
- Part payments are allowed. A payment cannot exceed the balance, less any pending payments. Both checks happen under one lock per pair.
- If the person owed later joins, they can reject a `SELF_MARKED` payment, which puts that amount back on the balance.
- Undoing a payment reverses it and keeps it in history. The recorder or the person owed can do this.
- When a balance reaches zero, the person page shows **Settled up** at that point in the history. Nothing is frozen.

---

## 9. Changing and questioning an expense

### Editing and deleting

- Outside groups, only the creator can edit or delete. Payments do not block it, so an edit can change who owes whom.
- Deleting is a soft delete and reverses its effect on every balance.
- Everyone on the expense sees the change on their person page. It stores who, when, before and after.
- An edit based on an old `version` returns `409`.
- Nobody can remove themselves or change their own share. They use "Not mine".

### Not mine

Someone can be put on an expense without being asked, and it would reduce what they are owed. So anyone with an account can answer, except the creator:

- **A person with a share** can mark it **Not mine**. Their share leaves both people's balances.
- **The payer** can say **I didn't pay this**. The whole expense leaves every balance.
- Both sides see it under **Questioned**, outside the balance, so they always see the same numbers.
- It can be withdrawn. The creator can edit or delete the expense.
- It is available for 30 days after the expense is logged, the person's account is linked to it, or an edit raises their share or changes the payer.

**Report** also marks it and sends a reason for review: "I don't know this person", "This isn't mine", "Harassment" or "Other". When reminders exist, 3 reports from different people pause that creator's reminders until reviewed. Answering from a link without an account comes with disputes.

### Photos

- One per expense, from the camera or gallery. Compressed on the phone, at most 2 MB, JPEG or WebP.
- Uploaded after the expense saves, so a slow network never blocks saving. Failed uploads can be retried.
- Stored in a private S3-compatible bucket and served through short-lived signed URLs.
- The server checks the file type and strips metadata, including location.
- Visible to everyone on the expense, including through links. Only the creator can add, replace or remove it.
- Deleted 24 months after the expense was logged.

---

## 10. Links, people and privacy

### Links

A user shares **their balance with one person**, not one expense.

- **Page shows:** the balance, each expense involving both people with its split, payments between them, and where to pay.
- **Bank details:** only the sharer's account, and only while the viewer owes them.
- **Never shown:** either person's balance with anyone else, or other people's payments.
- **Sharing again:** tokens are stored hashed and cannot be shown twice, so each share creates a new link. Up to 5 can be active per person. Earlier links keep working.
- **Previews:** WhatsApp previews contain no names or amounts, and do not count as opens.
- **Who can create or revoke one:** the user sharing it, with someone they share an expense with.
- **Expiry:** works while the balance is not zero, and for 90 days after it reaches zero. A new expense clears the expiry.

### Bank details in the app

Someone who owes you sees your account if you logged an expense they are on, shared a link with them, or turned on **Share my bank account** for them. Otherwise anyone could get a user's bank details by naming them as payer. It can be turned off per person.

### People and accounts

- Everyone on an expense or in a group is a `Person`. An account holder has exactly one. Someone without an account is identified by phone, or by the contact that added them.
- Two users who add the same phone refer to the same person. Neither sees the other's contact name.
- **A contact is private.** Names are shown in this order: your contact name, the account name, the name used on that expense or group.
- **Joining:** verifying a phone sets the account on that phone's `Person`, so history and balances are there at once. Opening a link never does this, because links can be forwarded.
- **Adding a phone later:** only the user who first added that person can. If the phone already belongs to another person, the two are merged.
- **Merging** moves every record to one person and changes no amounts. It is refused if both are on the same expense or in the same group, and the user is told. If a user changes to a phone held by someone they cannot be merged with, the phone is removed from that other person.
- **Correcting a wrong phone** is possible until that person has an account. It moves only records the correcting user created, and only if nobody else added that phone to the same record.
- Two contacts with the same name and no phone are never merged automatically.
- Adding a phone never reveals whether it has an account.
- A user can add up to 30 new people a day, plus up to 200 once when creating a contribution group.
- Deleting an account keeps the `Person`, removes the phone, and shows "Deleted user".

**Access:** a user sees an expense only if they are on it or in its group. Anything else returns `404`.

---

# Part B: Expense groups

Part A's rules for splits, photos, people and privacy apply unless this part says otherwise. Sections 8 and 9 do not apply, except for payment states, photos and reporting.

## 11. Scope

**In:** creating groups, inviting, adding expenses in the app or through a link, running balances, payments at any time, manual settle-up, leaving, handing over and closing.

**Later:** automatic settle-up, Paystack payments, reminders, disputes, recurring expenses, offline sync.

| # | Decision | Choice |
| :- | :--- | :--- |
| B1 | Who settles up | The owner only. Manual only. |
| B2 | Unpaid amounts | Carry forward into the next settle-up. |
| B3 | Payments | At any time, to someone you directly owe in the group. |
| B4 | Simplify payments | On by default. Never needs more payments than paying back directly. |
| B5 | Editing | By the expense's creator or the owner, until settle-up. Then corrections are new expenses. |
| B6 | Joining late | Not added to earlier expenses. |
| B7 | Leaving | Only when owing nobody and owed by nobody. The owner hands over first. |
| B8 | Adding through a link | Needs a phone the owner added, confirmed by code once per device. |

**Example:** a school project group buys materials over a term. Members log each cost as it happens.

---

## 12. Flow and data

```mermaid
flowchart LR
    A["Start a group"] --> B["Invite people"]
    B --> C["Add expenses"]
    C --> D["Running balance"]
    D --> C
    D -->|Owner settles up| E["Final payments"]
    E --> F["Pay and confirm"]
    F -->|Next period| C
    F -->|Finished and all even| G["Closed"]
```

Expenses are added from inside the group, with everyone current preselected and the group's usual split. Logging from the main screen always creates an expense outside groups, unless the user chooses a group.

| Field | Required | Rules |
| :--- | :--- | :--- |
| Group name | Yes | 1 to 60 characters |
| People | Yes | 2 to 50 including the owner |
| Usual split | Default: equal | Equal, or shares with a weight per member. Can be changed on any expense. |
| End date | No | Today or later. Prompts to settle up, and late expenses are still allowed. |
| Emoji, colour | No | From a fixed set |
| Who can add expenses | Default: everyone | Everyone or owner only |
| Simplify payments | Default: on | Off means everyone pays back directly |

A group expense collects the same data as Part A. A payment collects who paid, who received, amount and method.

---

## 13. Members

| Situation | Rule |
| :--- | :--- |
| Invited with an account | Can accept or decline. Until then they see the invitation and any expenses naming them, but cannot add any. |
| Declines | Loses access and cannot be put on new expenses. Existing ones stay on the owner's record. |
| No account | Uses a link. Nothing to accept. |
| Joins late | Not added to earlier expenses. |
| Leaves or is removed | Must owe nobody, be owed by nobody, and have no pending payments. Links are revoked. Expenses naming them lock. History stays. |
| Added again | The same member is restored. |

- Only the owner adds or removes people, changes settings, or creates links.
- The owner can hand over to any member who accepted. They must do this before leaving.
- If the owner deletes their account, the longest-standing accepted member takes over. With none, the group closes and becomes read-only.
- A group, or an expense in it, can be reported. A wrong expense is corrected by its creator or the owner.

### What members see

- **Accepted members** see every expense, every balance in the group and all history, so the numbers can be checked.
- **Link users** see expenses and shares, but only their own balance and payments.
- **Bank details:** a member's account is shown only after they accept the group, and only to people who directly owe them in it.

---

## 14. Adding an expense through a link

1. The owner must have added the person's phone. Without one, the link is view-only and suggests asking the owner to add it.
2. The first time on each device, a code goes to **that saved number only**. The page shows its last 3 digits and never accepts a different number.
3. A correct code sets a secure, http-only cookie for that member, valid for 90 days.
4. They enter amount, name, payer, and an equal or exact split. Photos are app-only.

- The expense is marked **Added by James via link** and appears in the owner's activity.
- Link users cannot edit or delete. The owner can, until settle-up.
- At most 20 expenses a day per member through a link.
- Blocked when only the owner can add. This is checked on every request, not when the link was made.
- Changing the saved phone signs out that member's devices.

---

## 15. Group balances

Every ledger line names a person and a counterparty, which gives two figures in each group:

- **Direct debt:** what A owes B, with expenses in both directions offset.
- **Overall balance:** a member's total across everyone. All balances total 0.

Neither affects the balance between two people outside the group.

**Payments mid-period** can go to anyone you directly owe, up to that amount, including pending payments. Payment states follow section 8. Where the person owed has no account, the **owner** records or decides payments, labelled "marked by [name]".

Group expenses do not lock when someone pays, so an edit can change who owes whom.

---

## 16. Settling up

### Working out the payments

1. Take every direct debt.
2. If **Simplify payments** is on, also calculate a simplified plan: match the person owed most with the person who owes most, pay the smaller amount, and repeat. Ties go to the lowest position.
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
3. In one transaction that locks the group: create the settle-up, freeze its expenses, create the transfers, and, if simplified, post ledger lines that replace direct debts with the transfers. No overall balance changes.
4. An expense saved at the same moment lands in exactly one period.

- Settling up needs at least one unsettled expense or debt. If everyone is even, it closes the period with no transfers.
- Pending payments are shown as a warning and treated as unpaid. If confirmed later they still count, and may leave the receiver owing.
- The frozen record never changes. No receipt or reference ID is created.

### After settling up

Transfers track progress, while the ledger remains the truth.

**Amount due** on a transfer is the smaller of *its amount minus payments towards it* and *the current direct debt*, never below 0.

| Status | Meaning |
| :--- | :--- |
| `UNPAID`, `PENDING`, `PART_PAID` | Nothing counted, a payment waiting, or some counted |
| `PAID` | Payments cover the full amount |
| `WAIVED` | The rest was forgiven |
| `COVERED` | New expenses in the other direction cancelled what was left |
| `CARRIED` | Included in a later settle-up |

**Carry forward:** James owes you ₦2,000 from last week. This week you owe James ₦1,500. The amount due becomes ₦500, and the next settle-up starts from ₦500. The old transfer becomes `CARRIED`, so only one settle-up is ever active.

### Closing

- The owner can close the group when nobody owes anything. With an end date, it closes by itself once that has passed, it has been settled up and nobody owes anything.
- The owner can reopen it. Links stop 90 days after closing, and reopening clears that.
- A group with no expenses can be deleted. Any other group can only be closed.

---

# Part C: Contribution groups

## 17. Two types

| | Fixed target | Fixed amount |
| :--- | :--- | :--- |
| **Example** | Field trip, ₦800,000, 35 members | Birthday surprise, ₦10,000 each |
| **Owner sets** | The target | The amount each |
| **Each part** | Target ÷ contributors, rounded up to a naira | Always the same |
| **When someone joins** | Everyone's part gets smaller, before the lock | The pool grows |
| **Expected pool** | Part × contributors | Part × contributors |

**Rounding:** ₦800,000 ÷ 35 is ₦22,857.14, so each part is ₦22,858. The pool expects ₦800,030, shown as **₦30 above target**. The extra is always less than ₦1 per contributor.

A contribution is **not a debt to another member**. It writes no ledger lines, never appears in "You owe", and never affects any balance.

---

## 18. Flow and data

```mermaid
flowchart LR
    A["Create group"] --> B["Add members"]
    B -->|Fixed target| C["Lock member list"]
    B -->|Fixed amount| D["Open for payments"]
    C --> D
    D --> E["Members pay the owner"]
    E --> F["Owner confirms"]
    F --> E
    F --> G["Owner closes"]
```

| Field | Required | Rules |
| :--- | :--- | :--- |
| Group name | Yes | 1 to 60 characters |
| What it's for | No | Up to 500 characters |
| Type | Yes | Fixed target or fixed amount |
| Target, or amount each | Yes | Whole naira, ₦1 to ₦100,000,000. A part must be at least ₦1. |
| People | Yes | 2 to 200 including the owner, with at least 2 contributors to lock |
| Owner contributes | Default: yes | Their part counts as paid, because they hold the money |
| End date | No | Today or later. Shown to members, and changes nothing by itself. |
| Emoji, colour | No | From a fixed set |

A payment collects amount and method.

---

## 19. Collecting

### Locking a fixed target

1. Before the lock, members see **about ₦22,858, may change**. Nobody can pay, and bank details are hidden.
2. The owner locks the list. The part is fixed, and everyone sees it.
3. The owner can unlock while no payment is pending or counted. Once one is, the list, target and part are final.
4. The lock, unlock and first payment take the same lock, so a payment can never be recorded against an old part.

A fixed amount group has no lock. The amount each is final once a payment is pending or counted, and people can still join.

### Payments

| Situation | Result |
| :--- | :--- |
| The owner records it | `CONFIRMED` |
| A member with an account says they paid | `PENDING` until the owner confirms or rejects |
| A member without an account | The owner records it |

- Part payments are allowed, up to what is left of that member's part, less pending payments.
- The owner can undo a payment, for example after giving money back. A member can withdraw their own pending one. Both stay in history.
- Waivers are not available. An unpaid part stays unpaid.
- **Raised** is the owner's part, if they contribute, plus all counted payments.

### Members

| Situation | Fixed target | Fixed amount |
| :--- | :--- | :--- |
| Added | Before the lock | Any time while open |
| Removed or leaves | Before the lock | While they have no pending or counted payment |
| Drops out after that | Their part shows as unpaid. Nobody else's changes. | Their part stays as it is |
| Declines | Not counted before the lock. After it, shows as declined and unpaid. | Not counted unless they have paid |

- Accepting works as in section 13. Someone who has not accepted is not shown an amount on their main screen.
- **Accepted members** see the amount raised and every member's status.
- **Link users** see the amount raised and their own part, status and payments only.
- **Bank details:** the owner's verified account, shown to members and link users with something left to pay, once collecting is open.
- **Changed account:** if the owner changes it while collecting, the page shows when it changed.
- The owner cannot hand over while any payment is pending or counted, because they hold the money.
- If the owner deletes their account, the group closes and becomes read-only. They are told what they have collected first.
- A contribution group can be reported. Links are view-only.

### Closing

The owner can close at any time, whether or not everyone has paid, and can reopen. Pending payments must be decided first. No payment can be recorded while closed. Links stop 90 days after closing. A group with no payments can be deleted.

---

## 20. Later: Poola holds the pool

Needs a licensed partner. Not part of this release, and nothing is stored for it yet.

- **Joining after payments:** each newcomer's payment is shared back to earlier payers' wallets. This works even after withdrawal. If 35 people pay for ₦800,000 and 5 more join, the newcomers' ₦100,000 gives the first 35 about ₦2,857 each. Everyone ends at ₦20,000 and the pool is still ₦800,000.
- **Refunds go out only as newcomers pay.** Nothing is credited before the money arrives.
- **Leaving locks at withdrawal,** because no incoming money covers that refund.
- **Wallet balances** are customer money, so the partner holds them.
- **Any Poola fee** is undecided.

---

# Shared

## 21. Data model

Relations to `User` are shortened. The final schema is checked against Prisma 7 docs at implementation.

```prisma
enum GroupType {
  EXPENSE
  CONTRIBUTION
}

enum ContributionType {
  FIXED_TARGET
  FIXED_AMOUNT
}

enum ExpenseCategory {
  FOOD
  TRANSPORT
  DATA
  GROCERIES
  RENT
  UTILITIES
  FUN
  OTHER
}

enum SplitType {
  EQUAL
  EXACT
  PERCENTAGE
  SHARES
  FULL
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

enum TransferState {
  ACTIVE
  CARRIED
}

enum ReportReason {
  UNKNOWN_PERSON
  NOT_MINE
  HARASSMENT
  OTHER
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

// Anyone Poola knows about. Account holders have exactly one.
model Person {
  id          String   @id @default(uuid(7))
  userId      String?  @unique
  phoneE164   String?  @unique // only without an account; the user's phone lives on User
  createdById String?  // User who first added them; null if they signed up first
  createdAt   DateTime @default(now())

  contacts     Contact[]
  participants Participant[]
  shares       ExpenseShare[]
}

// A user's private entry for a person.
model Contact {
  id          String   @id @default(uuid(7))
  ownerId     String   // User
  personId    String
  displayName String
  phoneE164   String?  // as the owner typed it
  sharesBank  Boolean  @default(false)
  lastUsedAt  DateTime @default(now())
  createdAt   DateTime @default(now())

  person Person @relation(fields: [personId], references: [id])

  @@unique([ownerId, personId])
  @@unique([ownerId, phoneE164])
}

model Expense {
  id         String          @id @default(uuid(7))
  groupId    String?         // null outside groups
  authorId   String          // Person
  payerId    String          // Person
  viaLink    Boolean         @default(false)
  settleUpId String?         // set = frozen
  totalKobo  BigInt
  splitType  SplitType
  name       String
  category   ExpenseCategory @default(OTHER)
  occurredAt DateTime
  photoKey   String?
  version    Int             @default(1)
  createdAt  DateTime        @default(now())
  updatedAt  DateTime        @updatedAt
  deletedAt  DateTime?

  group    Group?     @relation(fields: [groupId], references: [id])
  settleUp SettleUp?      @relation(fields: [settleUpId], references: [id])
  shares   ExpenseShare[]

  @@index([groupId, settleUpId])
}

model ExpenseShare {
  id              String    @id @default(uuid(7))
  expenseId       String
  personId        String
  displayName     String    // name used on this expense
  position        Int
  shareKobo       BigInt    // only the payer can have 0
  splitValue      Int?      // basis points or weight
  answerableUntil DateTime? // end of the "Not mine" window; null in groups and without an account
  rejectedAt      DateTime? // on the payer's row, the whole expense is out

  expense Expense @relation(fields: [expenseId], references: [id])
  person  Person  @relation(fields: [personId], references: [id])

  @@unique([expenseId, personId])
  @@unique([expenseId, position])
  @@index([personId])
}

model Group {
  id        String    @id @default(uuid(7))
  type      GroupType
  name      String
  purpose   String?
  ownerId   String    // User
  emoji     String?
  color     String?
  endsAt    DateTime?
  closedAt  DateTime?
  version   Int       @default(1) // bumped by every expense, payment, member or setting change
  createdAt DateTime  @default(now())

  // Expense groups
  splitType SplitType @default(EQUAL)
  ownerOnly Boolean   @default(false) // who can add expenses
  simplify  Boolean   @default(true)  // Simplify payments

  // Contribution groups
  contributionType ContributionType?
  targetKobo       BigInt?   // fixed target only
  partKobo         BigInt?   // fixed amount: at creation; fixed target: at the lock
  lockedAt         DateTime? // fixed target only

  participants Participant[]
  expenses     Expense[]
  payments     Payment[]
  settleUps    SettleUp[]

  @@index([ownerId])
}

model Participant {
  id          String    @id @default(uuid(7))
  groupId     String
  personId    String
  displayName String
  position    Int
  weight      Int       @default(1)    // usual split by shares
  contributes Boolean   @default(true) // only the owner can be false
  acceptedAt  DateTime? // set at once for the owner
  declinedAt  DateTime?
  leftAt      DateTime?

  group   Group    @relation(fields: [groupId], references: [id])
  person  Person       @relation(fields: [personId], references: [id])
  devices LinkDevice[]

  @@unique([groupId, personId])
  @@unique([groupId, position])
  @@index([personId])
}

// Outside groups, in expense groups, or into a pool (toId is the owner).
model Payment {
  id           String        @id @default(uuid(7))
  groupId      String?
  fromId       String        // Person who paid
  toId         String        // Person who received
  transferId   String?       // expense groups, when counted towards a transfer
  amountKobo   BigInt
  method       PaymentMethod
  state        PaymentState
  recordedById String        // Person
  decidedById  String?       // Person who confirmed, rejected or reversed
  decidedAt    DateTime?
  createdAt    DateTime      @default(now())

  group    Group? @relation(fields: [groupId], references: [id])
  transfer Transfer?  @relation(fields: [transferId], references: [id])

  @@index([groupId, fromId, toId, state])
  @@index([fromId, toId, state])
}

// Append-only. Lines in a batch always total 0. Contributions write none.
model LedgerLine {
  id             String   @id @default(uuid(7))
  batchId        String
  groupId        String?  // null outside groups
  expenseId      String?
  paymentId      String?
  settleUpId     String?
  personId       String
  counterpartyId String
  amountKobo     BigInt   // + is owed, - owes
  createdAt      DateTime @default(now())

  @@index([personId, counterpartyId, groupId])
  @@index([groupId, personId])
  @@index([batchId])
}

model SettleUp {
  id          String   @id @default(uuid(7))
  groupId     String
  number      Int      // 1, 2, 3 within the group
  createdById String   // Person
  simplified  Boolean  // true if the simplified plan was used
  createdAt   DateTime @default(now())

  group     Group  @relation(fields: [groupId], references: [id])
  expenses  Expense[]
  transfers Transfer[]

  @@unique([groupId, number])
}

// Progress is calculated from payments and the ledger.
model Transfer {
  id         String        @id @default(uuid(7))
  settleUpId String
  fromId     String        // Person
  toId       String        // Person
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

  participant Participant @relation(fields: [participantId], references: [id])

  @@index([participantId])
}

// History of expenses, balances, groups and ajo.
model ActivityEvent {
  id        String   @id @default(uuid(7))
  groupId   String?
  expenseId String?
  paymentId String?
  ajoId     String?
  actorId   String?  // Person; null for the system
  action    String
  before    Json?
  after     Json?
  createdAt DateTime @default(now())

  @@index([groupId, createdAt])
  @@index([expenseId, createdAt])
  @@index([ajoId, createdAt])
}

model Report {
  id         String       @id @default(uuid(7))
  expenseId  String?      // one of expenseId, groupId or ajoId
  groupId    String?
  ajoId      String?
  reporterId String       // User
  reason     ReportReason
  details    String?
  reviewedAt DateTime?
  createdAt  DateTime     @default(now())

  @@unique([expenseId, reporterId])
  @@unique([groupId, reporterId])
  @@unique([ajoId, reporterId])
}

// Remembers a request, so a retry never creates a second record.
model IdempotencyKey {
  id          String   @id @default(uuid(7))
  principal   String   // user or link that sent it
  key         String
  route       String
  requestHash String
  statusCode  Int?
  response    Json?
  createdAt   DateTime @default(now())
  expiresAt   DateTime

  @@unique([principal, key])
  @@index([expiresAt])
}
```

`AccessLink` is in the auth spec.

**Ledger example:** you pay ₦30,000 for you, Billy and Alicia. Each debt adds a pair of lines: Billy `-10,000` and you `+10,000`, then Alicia `-10,000` and you `+10,000`. Your own share needs no lines. When Billy pays, Billy gets `+10,000` and you get `-10,000`. Edits, deletions, "Not mine" and undone payments add lines that reverse the old effect. Amounts are never updated, and merging people changes only who a line names.

### Rules enforced in SQL

- Amounts are above zero, except the payer's share. Expenses and targets are at most ₦100,000,000.
- A payment goes between two different people, and so does a ledger line.
- A `Person` with an account has no phone of its own.
- A contribution group has a contribution type. A fixed target has a target, and a fixed amount has a part. An expense group has none of these.
- An expense, settle-up or transfer payment never belongs to a contribution group (checked in the service).
- A report names exactly one expense, group or ajo, and an activity event at least one subject.
- Each user has at most one current bank account.
- An active user has a verified phone, first name and last name.

---

## 22. API

All routes need an onboarded user unless noted. Bodies are validated with Zod. Amounts are integer kobo. Creating an expense, group, payment or settle-up needs an `Idempotency-Key`. People who are not involved get `404`.

### Accounts and people

| Method & path | Purpose |
| :--- | :--- |
| `GET /v1/banks` | List banks (`@AllowIncompleteOnboarding()`) |
| `POST /v1/users/me/payout-account/resolve` | Look up an account name (`@AllowIncompleteOnboarding()`) |
| `GET`, `PUT /v1/users/me/payout-account` | Read or save it (`@AllowIncompleteOnboarding()`). Changing needs an OTP. |
| `POST /v1/users/me/payout-account/request-otp` | OTP for replacing an account |
| `GET`, `POST /v1/contacts` | List or add |
| `PATCH /v1/contacts/:id` | Rename, add or correct a phone, share bank account |
| `GET /v1/home` | Totals, people and groups |
| `GET /v1/people/:personId` | Balance, expenses and payments with that person |
| `POST /v1/people/:personId/payments` | Record or claim a payment |
| `POST /v1/people/:personId/links` | Share the balance |

### Expenses and payments

| Method & path | Purpose |
| :--- | :--- |
| `POST /v1/expenses` | Create outside groups |
| `GET`, `PATCH`, `DELETE /v1/expenses/:id` | Read, edit, delete |
| `GET /v1/expenses/:id/history` | Edit history |
| `POST`, `DELETE /v1/expenses/:id/photo` | Upload, replace or remove the photo |
| `POST`, `DELETE /v1/expenses/:id/not-mine` | Mark or withdraw |
| `POST /v1/expenses/:id/report` | Report |
| `POST /v1/payments/:id/confirm`, `/reject`, `/reverse` | Decide or undo |

### Groups

| Method & path | Who | Purpose |
| :--- | :--- | :--- |
| `POST`, `GET /v1/groups` | Account holder | Create or list |
| `GET /v1/groups/:id` | Member | Group and your position |
| `PATCH`, `DELETE /v1/groups/:id` | Owner | Settings, or delete when empty |
| `POST /v1/groups/:id/participants` | Owner | Add people |
| `DELETE /v1/groups/:id/participants/:pid` | Owner | Remove |
| `POST /v1/groups/:id/accept`, `/decline`, `/leave` | Member | Respond or leave |
| `POST /v1/groups/:id/owner` | Owner | Hand over |
| `POST /v1/groups/:id/close`, `/reopen` | Owner | Close or reopen |
| `GET /v1/groups/:id/activity` | Member | Recent changes |
| `POST /v1/groups/:id/payments` | Member | Record or claim a payment |
| `POST /v1/groups/:id/links` | Owner | Create a member's link |
| `POST /v1/groups/:id/report` | Invited or accepted member | Report |
| `POST`, `GET /v1/groups/:id/expenses` | Member, expense groups | Add or list |
| `GET /v1/groups/:id/balances` | Member, expense groups | Overall and direct |
| `POST /v1/groups/:id/settle-ups/preview` | Owner, expense groups | Preview |
| `POST`, `GET /v1/groups/:id/settle-ups` | Owner to create, members to read | Settle up, history |
| `POST /v1/groups/:id/lock`, `/unlock` | Owner, fixed target | Lock or unlock the member list |
| `GET /v1/groups/:id/contributions` | Member, contribution groups | Amount raised and statuses |

### Links

| Method & path | Purpose |
| :--- | :--- |
| `DELETE /v1/links/:id` | Revoke, by its creator or the group owner |
| `GET /v1/public/links/:token` | View (`@LinkAccess('VIEW')`) |
| `POST /v1/public/links/:token/otp/request`, `/verify` | Confirm the device, expense groups |
| `POST /v1/public/links/:token/expenses` | Add an expense, with a confirmed device |

### Where it is built

- **Backend modules:** `payout-accounts`, `people`, `expenses`, `payments`, `ledger`, `links`, `groups`, `settle-ups`, `contributions`. The split calculator, netting plan and part calculator are pure functions.
- **Providers:** account lookups sit behind `PaymentsProvider`, photos behind a storage interface.
- **Mobile screens:** bank account, Home, log expense, people and split, person, expense details, record payment, create group, expense group, contribution group, members, settings, settle-up preview and details. A draft expense survives the app closing.
- **Web:** `web/app/s/[token]/page.tsx` for balances and groups.

---

## 23. Acceptance tests

### Expenses and balances
- Shares equal the total for every split type, for 2 to 50 people, over random totals.
- Both people always see the same balance, with opposite signs, after any mix of expenses, edits, deletions, "Not mine", payments and reversals.
- Every ledger batch totals 0.
- The Billy and Alicia example gives ₦4,000 and ₦10,000.
- A group expense or payment never changes a balance outside the group.
- Repeating a create request with the same key makes one record.
- Two simultaneous payments cannot exceed the balance.
- "Not mine" removes one share from both sides, and "I didn't pay this" removes the whole expense. Withdrawing either restores it.
- A creator cannot use "Not mine", and nobody can after 30 days.
- A user cannot read an expense they are not on, or another user's contacts.

### People, links and bank details
- Two users adding one phone get one person, and one balance once that person joins.
- Verifying a phone links the right history, and opening a link never does.
- Merging people changes no amount, and is refused when they share an expense or group.
- A link never shows a balance with anyone else, or another person's payments.
- Naming someone as payer never reveals their bank details.
- A link stops 90 days after the balance reaches zero, and works again after a new expense.
- A new user cannot finish onboarding without a verified account, except by outage deferral.
- A failed photo upload never loses the expense, and stored photos contain no location data.

### Expense groups
- Overall balances total 0 after any mix of expenses, edits, payments, reversals and settle-ups.
- For random groups, the plan keeps every overall balance and never has more payments than direct debts. Include the A, B, C, X, Y case.
- Paying every transfer leaves everyone even when there are no new expenses.
- Adding an expense while settling up puts it in exactly one period.
- Confirming an old preview fails and changes nothing.
- The ₦2,000 and ₦1,500 carry-forward example gives ₦500.
- A frozen expense cannot be edited or deleted by anyone.
- Nobody with a debt, credit or pending payment can leave or be removed.
- A device code is only ever sent to the saved phone, and changing that phone signs out devices.
- A link without a confirmed device, or in an owner-only group, cannot add expenses.
- Only the owner can settle up.

### Contribution groups
- ₦800,000 for 35 people gives ₦22,858 each and ₦30 above target. For any target and count, the extra is under ₦1 per contributor.
- Adding a member before the lock changes every part. A fixed amount group's part never changes.
- No payment can be recorded before the lock, and no unlock can happen after one, including at the same moment.
- A member cannot pay more than their part, including two payments at the same moment.
- A dropped-out member's part stays unpaid and no other part changes.
- Contributions write no ledger lines and never change any balance or total.
- Bank details stay hidden until collecting is open.
- A link user never sees another member's status.
- The owner cannot hand over while a payment is pending or counted.

Screens hold at 360dp and 1.3x text size.
