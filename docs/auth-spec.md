# Poola — Authentication & Authorization Specification

> **Status:** v2 — Core Decisions Locked  
> **Scope:** `backend/` (NestJS 12, Prisma 7, PostgreSQL 18, Redis 8), `mobile/` (Expo SDK 58 / React Native 0.88), `web/` (Next.js 16)

---

## Locked Architectural Decisions

| # | Decision | Choice |
| :- | :--- | :--- |
| 1 | **OTP Channel & Provider** | **WhatsApp-first** (users register with their WhatsApp number) + **Termii DND-route SMS fallback**. |
| 2 | **Phone Requirement** | **Mandatory for all users**, including Google and Apple sign-ups (verified via OTP during onboarding). |
| 3 | **Sign in with Apple** | **Included in MVP** (rendered on iOS for App Store Guideline 4.8 parity). |
| 4 | **Mobile Google Sign-In** | **Native** (`@react-native-google-signin/google-signin`) via Expo Development Build. |
| 5 | **Debtor Web Link Token** | **High-entropy 22-char Base62 token** (`poola.app/s/<22-char>`), stored SHA-256 hashed. |
| 6 | **JWT Signing Algorithm** | **`HS256`** with a 256-bit+ secret (encapsulated in `TokenService` for future asymmetric migration). |
| 7 | **Phone Country Scope** | **Nigeria (`+234`) only** at launch (column remains E.164 for future international expansion). |
| 8 | **API Route Structure** | Clean module split: **`/v1/auth/*`** (sign-in, tokens, sessions, linked identities) and **`/v1/users/me`** (current user profile, phone verification/change, account deletion). |

---

## 1. Goals & Product Alignment

Poola's auth system supports two contrasting access patterns without breaking the core product promise (*"Only you need the app; everyone else gets a link"*):

1. **Creditors (Full Accounts — `mobile/`, later `web/` organiser dashboard):**
   - Unified sign-up & sign-in (no separate Register vs. Login screens, matching `WelcomeScreen`).
   - Fast entry on low-end Android devices and patchy Nigerian mobile networks.
   - WhatsApp-first Nigerian phone identity (`+234…`), plus Google Sign-In and Sign in with Apple (iOS).
   - Persistent, multi-device sessions with immediate revocation and secure token storage.
2. **Debtors / Members (Zero-Account Capability Access — `web/`):**
   - No app download, no password, no sign-up required.
   - Access via a scoped WhatsApp/SMS link (`poola.app/s/<22-char-token>`) to view balances, inspect edit history, add missed items, flag/dispute, snooze/opt out of reminders, and pay.
   - Seamless upgrade path: if a debtor later installs the mobile app with the same WhatsApp number, their existing history links to their new account automatically.
3. **Future-ready (v2/v3):**
   - Clean extension points for **v2** (Pro entitlements, group pot organiser permissions, web dashboard login) and **v3** (step-up verification / KYC tiers once a licensed partner bank is introduced).

---

## 2. Actors, Principals & Trust Boundaries

Every incoming request to the Poola API resolves to one of three principal types:

| Principal | How Authenticated | Primary Surface | Typical Capabilities |
| :--- | :--- | :--- | :--- |
| **`User` (Creditor / Member with account)** | `Authorization: Bearer <access_jwt>` | `mobile/` (MVP), `web/` dashboard (v2) | Full CRUD on own tabs/splits, send reminders, manage payout bank details, manage profile & sessions, act as debtor on tabs they are part of. |
| **`DebtorLink` (Scoped Capability Principal)** | `X-Poola-Link-Token: <token>` (or validated route param) | `web/` debtor view (`/s/[token]`) | Strictly scoped to a single `(tabId, participantId)` or `(splitId, participantId)`: view breakdown & history, add entry (if tab allows), flag/dispute, snooze/opt-out, initiate payment. |
| **`Anonymous`** | None | `web/` landing, auth endpoints, payment webhooks (HMAC-verified separately) | Request/verify OTP, OAuth exchange, refresh session, health checks. |

> [!IMPORTANT]
> **Separate Auth Domains:** Payment webhooks (Paystack) and messaging webhooks (WhatsApp / Termii delivery receipts) use provider-specific **HMAC signature verification** and never share user or debtor auth middleware.

---

## 3. Identity & Account Model

### 3.1 Core Identity Design
- **Canonical User ID:** `UUIDv7` (time-sortable, opaque, safe to expose in APIs and logs).
- **Primary Contact Identifier:** Normalized Nigerian E.164 WhatsApp phone number (`+2348012345678`).
  - Input normalizer accepts `08012345678`, `8012345678`, `2348012345678`, `+2348012345678`.
  - Launch validation enforces `+234` + 10 digits with valid Nigerian mobile prefixes (`70`, `80`, `81`, `90`, `91`).
- **Auth Providers (`AuthIdentity`):** Decoupled from `User` so one account can link multiple sign-in methods:
  - `PHONE` (`providerUserId` = `+234…` E.164 phone number)
  - `GOOGLE` (`providerUserId` = Google immutable `sub` claim)
  - `APPLE` (`providerUserId` = Apple immutable `sub` claim)
- **Shadow Participants & History Claiming:**
  - When a creditor adds "Tobi (`+234803...`)" to a split, Tobi exists as a **Participant** record keyed by normalized phone number, with `userId = null`.
  - The moment Tobi verifies `+234803...`, the backend associates matching unlinked `Participant` records (`userId = tobi.id`) inside a transaction.

### 3.2 Unified Onboarding State Machine
New and returning users start on the same Welcome screen. Because phone verification is mandatory for **all** users, Google/Apple sign-ups pass through a quick WhatsApp number verification step before entering Home:

```mermaid
flowchart TD
    A["Welcome Screen"] --> B{"Choose Method"}
    B -->|Phone| C["Enter WhatsApp Number (+234)"]
    C --> D["Verify 6-digit OTP"]
    D --> E{"Existing User?"}
    E -->|Yes| H["Issue Tokens -> Home"]
    E -->|No| I["Create User + AuthIdentity(PHONE)"]
    I --> J["Complete Profile<br/>(First & Last Name)"]
    J --> K["Claim Shadow Participants -> Home"]

    B -->|Google / Apple| L["Native OS Sign-In"]
    L --> M["Backend Verifies ID Token"]
    M --> N{"Existing Identity?"}
    N -->|Yes & Phone Verified| H
    N -->|Yes & Phone Missing| P["Enter & Verify WhatsApp Number"]
    N -->|No| O["Create Pending User + AuthIdentity<br/>(Pre-fill Name from OAuth)"]
    O --> P
    P --> Q{"Phone Already Belongs<br/>to Another User?"}
    Q -->|Yes| R["Link OAuth Identity to Existing User<br/>& Discard Empty Pending User -> Home"]
    Q -->|No| S["Attach Verified Phone to User"]
    S --> T{"Name Present?"}
    T -->|Yes| K
    T -->|No| J
```

> [!NOTE]
> **Seamless Google/Apple + Existing Phone Merge:** If a user previously signed up with Phone OTP and later taps *Continue with Google* (or *Apple*), they will be asked to verify their WhatsApp number. Once they pass OTP verification, they have proved ownership of **both** the OAuth account and the phone number — so the backend merges the new OAuth identity onto their existing `User` automatically instead of throwing a "Phone number already in use" error.

- **Onboarding Gate:** Until `phoneVerifiedAt != null` and `firstName != null`, the user's JWT carries `"onboarded": false`. App-feature routes (tabs, splits, reminders) require `onboarded: true`, while `/v1/users/me/*` and `/v1/auth/*` remain accessible so the user can finish onboarding.
- **Bank payout details:** Explicitly **not** part of auth/onboarding. Collected later when the creditor sets up receiving payments (verified via Paystack account-name resolution).

---

## 4. Authentication Flows

### 4.1 WhatsApp-First Phone OTP (Primary Flow)

```mermaid
sequenceDiagram
    participant M as Mobile App
    participant API as NestJS API
    participant R as Redis
    participant P as OTP Provider (WhatsApp / Termii SMS)
    participant DB as PostgreSQL

    M->>API: POST /v1/auth/otp/request { phone, channel?: "WHATSAPP" | "SMS" }
    API->>API: Validate & normalize Nigerian E.164 (+234...)
    API->>R: Check rate limits (phone, IP)
    API->>R: Generate 6-digit CSPRNG code, store HMAC-SHA256 hash (TTL 5m, max 5 attempts)
    API->>P: Send via WhatsApp Auth Template (fallback to Termii DND SMS on failure or explicit resend)
    API-->>M: 200 { challengeId, channel, expiresIn: 300, resendAfter: 45 }

    M->>API: POST /v1/auth/otp/verify { challengeId, phone, code, device }
    API->>R: Constant-time hash compare & increment attempts
    alt Invalid or expired
        API-->>M: 401 AUTH_OTP_INVALID / AUTH_OTP_EXPIRED
    else Valid
        API->>R: Delete OTP challenge (single-use)
        API->>DB: Upsert User + AuthIdentity(PHONE) + claim shadow participants
        API->>DB: Create Session (hashed refreshToken, tokenFamilyId)
        API-->>M: 200 { accessToken, refreshToken, user, isNewUser, onboarding }
    end
```

**Delivery Strategy (Nigeria):**
- **Primary:** WhatsApp Authentication Template (Meta WhatsApp Cloud API or Termii WhatsApp) — avoids Nigerian telco DND blocks and reaches users where they already live.
- **Fallback:** Transactional DND-bypass SMS (Termii) if WhatsApp fails to deliver or the user taps *"Didn't get it on WhatsApp? Send via SMS"* after the 45-second resend cooldown.
- **Android UX:** Include the Android SMS Retriever hash in fallback SMS messages so Android auto-fills the code without requesting `READ_SMS` permission (preserving Poola's *"never reads your SMS"* promise).

### 4.2 Native Google Sign-In & Sign in with Apple
1. Mobile invokes native OS sign-in:
   - **Google (Android & iOS):** `@react-native-google-signin/google-signin` → returns Google OIDC `idToken`.
   - **Apple (iOS only):** `expo-apple-authentication` → returns Apple `identityToken`, `nonce`, and (on first login only) `fullName`.
2. Mobile calls `POST /v1/auth/oauth/google` or `POST /v1/auth/oauth/apple` with `{ idToken, nonce?, firstName?, lastName?, device }`.
3. Backend verifies the token signature against Google/Apple JWKS (cached in Redis), plus `iss`, `aud`, `exp`, and `nonce` hash.
4. Backend resolves `AuthIdentity(provider, sub)`:
   - Existing user with verified phone → full session (`onboarded: true`).
   - New user (or unverified phone) → creates/returns `User` with `onboarding: { requiresPhone: true, requiresProfile: !firstName }` and issues tokens (`onboarded: false`).
   - Mobile routes straight to the WhatsApp number verification screen (`POST /v1/users/me/phone/request-otp` → `POST /v1/users/me/phone/verify`).

> [!WARNING]
> **Apple First-Login Name Rule:** Apple only returns `firstName` / `lastName` the **very first time** a user authorizes the app. Mobile must send them in the `POST /v1/auth/oauth/apple` payload, and the backend must persist them immediately so we don't have to ask again.

### 4.3 Session & Token Architecture

| Token | Format | Lifetime | Storage (Client) | Storage (Server) |
| :--- | :--- | :--- | :--- | :--- |
| **Access Token** | Signed JWT (**`HS256`**) | **15 minutes** | In-memory only | Stateless; emergency revocation via Redis `user_revoked_before:<userId>` timestamp |
| **Refresh Token** | 256-bit CSPRNG opaque token (`pl_rt_<base64url>`) | **30 days** (sliding, max 90 days absolute) | `expo-secure-store` (Keychain / Android Keystore) | PostgreSQL `Session` table (**SHA-256 hash only**) |

**Access Token JWT Claims:**
```json
{
  "sub": "019a9c2e-...",
  "sid": "019a9c2f-...",
  "tier": "FREE",
  "onboarded": true,
  "iat": 1795114400,
  "exp": 1795115300
}
```

**Refresh Token Rotation & Reuse Detection:**
```mermaid
sequenceDiagram
    participant M as Mobile App
    participant API as NestJS API
    participant DB as PostgreSQL

    M->>API: POST /v1/auth/refresh { refreshToken }
    API->>DB: Lookup Session by sha256(refreshToken)
    alt Active token
        API->>DB: Mark old token rotated (15s grace window for flaky networks), issue new refreshToken in same family
        API-->>M: 200 { accessToken, refreshToken }
    else Token already rotated (past 15s grace) -> REUSE DETECTED
        API->>DB: Revoke ENTIRE token family
        API-->>M: 401 AUTH_SESSION_REVOKED
    end
```

> [!TIP]
> **15-second flaky-network grace window:** On patchy Nigerian mobile data, a client may send `/refresh`, lose connection before receiving the response, and retry. A 15-second grace window on the just-rotated token prevents accidental logouts while still catching stolen token reuse.

---

## 5. Debtor Web View Access (Capability-Link Auth)

Debtors never create an account. Their access is governed by a **22-character Base62 Capability Token** (128 bits of CSPRNG entropy) embedded in the WhatsApp/SMS URL:

- **URL format:** `https://poola.app/s/7kP9mQx2vR4nL8wZ1tBcDf`
- **Storage:** Only `SHA-256(token)` is stored in `DebtorAccessLink.tokenHash`.
- **Scope:** Strictly scoped to one `(participantId, tabId | splitId)` and an explicit `scopes` array (`VIEW`, `ADD_ENTRY`, `DISPUTE`, `SNOOZE`, `PAY`).
- **Privacy headers (`web/`):** `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow` on `/s/*`.
- **Revocation & Expiry:** Creditors can revoke/regenerate a link at any time; settled links remain read-only for 90 days so debtors can revisit their record.
- **Forbidden for debtor links:** Cannot edit/delete creditor entries, cannot mark themselves "paid outside app", cannot change split ratios, cannot view creditor's other tabs, cannot trigger reminders.

---

## 6. Authorization Model (RBAC + Resource Ownership)

### 6.1 Permission Matrix

| Resource / Action | Creditor (Owner) | Authenticated Participant | Debtor via Capability Link | v2 Organiser (Pot) |
| :--- | :---: | :---: | :---: | :---: |
| Create split / loan / tab | Yes | Yes (own) | No | Yes |
| Edit / delete entry (logged in audit history) | Yes | Own added entries only | No | Yes |
| Add entry to ongoing tab | Yes | Yes | If tab allows | No (fixed levy) |
| Settle up / trigger netting | Yes | No | No | Yes |
| Mark "Paid outside app" | Yes | No | No | Yes |
| Pay via Paystack / view bank details | N/A | Yes (own share) | Yes (own share) | N/A |
| Flag / dispute an entry | Resolve dispute | Yes (own share) | Yes (own share) | Resolve dispute |
| Configure reminder tone & schedule | Yes | No | No | Yes |
| Snooze / opt out of reminders | No | Yes (for self) | Yes (for self) | No |
| Revoke / regenerate debtor link | Yes | No | No | Yes |
| Export statements / CSV (v2 Pro) | Pro tier | No | No | Organiser |
| Manage own profile, phone, sessions, linked logins | Yes | Yes | No | Yes |

### 6.2 NestJS Guard & Decorator Pipeline
1. **Global `JwtAuthGuard` (Secure by Default):** Every route requires a valid `User` JWT and `onboarded: true`, unless overridden by a decorator:
   - `@Public()` — skips JWT auth (OTP, OAuth, refresh, health).
   - `@AllowIncompleteOnboarding()` — allows valid JWT with `onboarded: false` (used on `/v1/users/me`, `/v1/users/me/phone/*`, `/v1/auth/logout`, `/v1/auth/refresh`).
   - `@DebtorLinkAccess(requiredScope)` — skips JWT auth, validates `DebtorAccessLink` token & scope, attaches `req.debtorLink`.
   - `@RequireTier('PRO')` — future v2 entitlement guard.
2. **Parameter Decorators:** `@CurrentUser()` and `@CurrentDebtorLink()`.
3. **Service-Layer Ownership Checks:** Every query is explicitly scoped by `actor.userId` or `actor.participantId` to prevent IDOR.

---

## 7. Prisma Data Model (`backend/prisma/schema.prisma`)

```prisma
enum AuthProvider {
  PHONE
  GOOGLE
  APPLE
}

enum UserStatus {
  ACTIVE
  SUSPENDED
  DELETED
}

enum PlanTier {
  FREE
  PRO
}

model User {
  id              String       @id @default(uuid(7))
  firstName       String?
  lastName        String?
  phoneE164       String?      @unique // Normalized +234... (null only before OAuth phone verification)
  phoneVerifiedAt DateTime?
  email           String?      @unique
  emailVerifiedAt DateTime?
  status          UserStatus   @default(ACTIVE)
  planTier        PlanTier     @default(FREE)
  defaultTone     String       @default("FRIENDLY") // FRIENDLY | NEUTRAL | FIRM | PIDGIN
  createdAt       DateTime     @default(now())
  updatedAt       DateTime     @updatedAt
  deletedAt       DateTime?

  identities      AuthIdentity[]
  sessions        Session[]
  auditLogs       AuthAuditLog[]
}

model AuthIdentity {
  id             String       @id @default(uuid(7))
  userId         String
  provider       AuthProvider
  providerUserId String       // +234... E.164, Google sub, or Apple sub
  email          String?
  createdAt      DateTime     @default(now())
  lastUsedAt     DateTime     @default(now())

  user           User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerUserId])
  @@index([userId])
}

model Session {
  id               String    @id @default(uuid(7))
  userId           String
  tokenFamilyId    String    // Groups rotated refresh tokens for reuse detection
  refreshTokenHash String    @unique // SHA-256 hex
  replacedById     String?
  rotatedAt        DateTime? // Supports 15s flaky-network grace window
  revokedAt        DateTime?
  revokedReason    String?
  expiresAt        DateTime
  absoluteExpiryAt DateTime  // Max 90d regardless of sliding refresh
  deviceName       String?
  devicePlatform   String?   // "android" | "ios" | "web"
  appVersion       String?
  ipAddress        String?
  lastUsedAt       DateTime  @default(now())
  createdAt        DateTime  @default(now())

  user             User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, revokedAt])
  @@index([tokenFamilyId])
}

model DebtorAccessLink {
  id            String    @id @default(uuid(7))
  tokenHash     String    @unique // SHA-256 of 22-char Base62 token
  participantId String    // FK to future Participant model
  tabId         String?
  splitId       String?
  scopes        String[]  // ["VIEW", "ADD_ENTRY", "DISPUTE", "SNOOZE", "PAY"]
  expiresAt     DateTime?
  revokedAt     DateTime?
  lastOpenedAt  DateTime?
  openCount     Int       @default(0)
  createdAt     DateTime  @default(now())

  @@index([participantId])
  @@index([tabId])
}

model AuthAuditLog {
  id        String   @id @default(uuid(7))
  userId    String?
  event     String   // OTP_REQUESTED, LOGIN_SUCCESS, LOGIN_FAILED, ACCOUNT_MERGED, TOKEN_REUSE_DETECTED, LOGOUT, ACCOUNT_DELETED
  provider  String?
  ipAddress String?
  userAgent String?
  metadata  Json?
  createdAt DateTime @default(now())

  user      User?    @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([userId, createdAt])
}
```

---

## 8. API Contract (`backend/`)

All request bodies validated with Zod via NestJS 12 `StandardSchemaValidationPipe`.

### 8.1 `AuthModule` — `/v1/auth/*`

| Method & Path | Guard | Purpose |
| :--- | :--- | :--- |
| `POST /v1/auth/otp/request` | `@Public()` | Request WhatsApp/SMS OTP for Nigerian phone number |
| `POST /v1/auth/otp/verify` | `@Public()` | Verify OTP, upsert user, claim shadow participants, issue tokens |
| `POST /v1/auth/oauth/google` | `@Public()` | Verify Google ID token, issue tokens (with onboarding status) |
| `POST /v1/auth/oauth/apple` | `@Public()` | Verify Apple ID token, persist first-login name, issue tokens |
| `POST /v1/auth/refresh` | `@Public()` | Rotate refresh token (with 15s grace window & reuse detection) |
| `POST /v1/auth/logout` | `@AllowIncompleteOnboarding()` | Revoke current session |
| `POST /v1/auth/logout-all` | `JwtAuthGuard` | Revoke all sessions + set Redis `user_revoked_before` |
| `GET /v1/auth/sessions` | `JwtAuthGuard` | List active sessions/devices |
| `DELETE /v1/auth/sessions/:id` | `JwtAuthGuard` | Revoke a specific session |
| `POST /v1/auth/identities/google` | `JwtAuthGuard` | Link Google login to current user |
| `POST /v1/auth/identities/apple` | `JwtAuthGuard` | Link Apple login to current user |
| `DELETE /v1/auth/identities/:provider` | `JwtAuthGuard` | Unlink a provider (blocked if last remaining method) |

### 8.2 `UsersModule` — `/v1/users/me/*`

| Method & Path | Guard | Purpose |
| :--- | :--- | :--- |
| `GET /v1/users/me` | `@AllowIncompleteOnboarding()` | Fetch current user profile, onboarding state, linked providers, plan tier |
| `PATCH /v1/users/me` | `@AllowIncompleteOnboarding()` | Update `firstName`, `lastName`, `defaultTone` |
| `POST /v1/users/me/phone/request-otp` | `@AllowIncompleteOnboarding()` | Request WhatsApp/SMS OTP to complete onboarding or change phone number |
| `POST /v1/users/me/phone/verify` | `@AllowIncompleteOnboarding()` | Verify phone (merges into existing account if triggered during OAuth onboarding, claims shadow participants, returns fresh `onboarded: true` tokens) |
| `DELETE /v1/users/me` | `JwtAuthGuard` | Soft-delete & anonymize user PII while preserving counterparty financial records |

### 8.3 Debtor Web View — `/v1/public/links/:token/*`

| Method & Path | Guard | Purpose |
| :--- | :--- | :--- |
| `GET /v1/public/links/:token` | `@DebtorLinkAccess('VIEW')` | Validate link, increment `openCount`, return scoped tab/split breakdown & allowed scopes |
| `POST /v1/public/links/:token/entries` | `@DebtorLinkAccess('ADD_ENTRY')` | Add missed entry |
| `POST /v1/public/links/:token/disputes` | `@DebtorLinkAccess('DISPUTE')` | Flag/dispute an entry |
| `POST /v1/public/links/:token/snooze` | `@DebtorLinkAccess('SNOOZE')` | Snooze reminder or opt out |
| `POST /v1/public/links/:token/pay` | `@DebtorLinkAccess('PAY')` | Initiate Paystack checkout or fetch creditor's verified transfer details |

---

## 9. Security, Rate Limiting & Abuse Prevention (Redis 8)

Using `@nestjs/throttler` backed by Redis 8:

| Action | Limit | Window | Notes |
| :--- | :--- | :--- | :--- |
| `POST /auth/otp/request` (per phone) | 3 requests | 10 minutes | 45s resend cooldown; 10/day hard cap per phone |
| `POST /auth/otp/request` (per IP) | 10 requests | 15 minutes | Prevents OTP pumping |
| `POST /auth/otp/verify` (per challenge) | 5 attempts | 5 minutes | Challenge invalidated on 5th failure |
| `POST /auth/oauth/*` (per IP) | 20 requests | 15 minutes | Brute-force protection |
| `GET /public/links/:token` (per IP) | 60 requests | 1 minute | Prevents link probing |

- **Nigeria-only `+234` validation** eliminates international SMS pumping by construction.
- **Constant-time comparison** (`crypto.timingSafeEqual`) for OTP and token hashes.
- **Zero user enumeration** on `/auth/otp/request`.
- **Ledger-safe account deletion:** Scrubs PII (`phoneE164`, `email`), revokes sessions, removes `AuthIdentity` rows, sets display name to `"Deleted user"` — never hard-deletes shared financial history.

---

## 10. Mobile (`mobile/`) & Web (`web/`) Integration

### Mobile (`Expo SDK 58` / `Expo Router`)
- **Packages:** `expo-secure-store`, `@react-native-google-signin/google-signin`, `expo-apple-authentication`.
- **Build setup:** Requires an **Expo Development Build** (`npx expo run:android|ios` or `eas build --profile development`). Update `mobile/app.json` with final `scheme`, `android.package`, and `ios.bundleIdentifier`.
- **Auth Flow Screens (`src/app/(auth)/`):**
  1. `WelcomeScreen` (Phone primary CTA, Google button, Apple button on iOS).
  2. `PhoneScreen` (`+234` prefix, *"Enter your WhatsApp number"*).
  3. `OtpScreen` (6-digit code, 45s countdown, *"Send via SMS instead"* fallback).
  4. `ProfileScreen` (First & Last name — skipped if already populated by Google/Apple).
- **Offline Tolerance:** On app boot, hydrate `refreshToken` from `expo-secure-store`. If `/auth/refresh` fails due to network offline (not `401`), keep the user in the app with cached state rather than logging them out.

### Web (`Next.js 16`)
- Debtor view at `web/app/s/[token]/page.tsx` (Server Component fetches from NestJS with `cache: 'no-store'`).
- Set `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow` for `/s/:path*` in `web/next.config.ts`.
