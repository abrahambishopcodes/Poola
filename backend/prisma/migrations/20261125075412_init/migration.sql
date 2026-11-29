-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ONBOARDING', 'ACTIVE', 'SUSPENDED', 'DELETED');

-- CreateEnum
CREATE TYPE "PlanTier" AS ENUM ('FREE', 'PRO');

-- CreateEnum
CREATE TYPE "ReminderTone" AS ENUM ('FRIENDLY', 'NEUTRAL', 'FIRM', 'PIDGIN');

-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('PHONE', 'GOOGLE', 'APPLE');

-- CreateEnum
CREATE TYPE "DevicePlatform" AS ENUM ('ANDROID', 'IOS', 'WEB');

-- CreateEnum
CREATE TYPE "PayoutType" AS ENUM ('BANK_ACCOUNT');

-- CreateEnum
CREATE TYPE "ExpenseCategory" AS ENUM ('FOOD', 'TRANSPORT', 'DATA', 'GROCERIES', 'RENT', 'UTILITIES', 'FUN', 'OTHER');

-- CreateEnum
CREATE TYPE "SplitType" AS ENUM ('EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES', 'FULL');

-- CreateEnum
CREATE TYPE "GroupType" AS ENUM ('EXPENSE', 'CONTRIBUTION');

-- CreateEnum
CREATE TYPE "ContributionType" AS ENUM ('FIXED_TARGET', 'FIXED_AMOUNT');

-- CreateEnum
CREATE TYPE "TransferState" AS ENUM ('ACTIVE', 'CARRIED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('TRANSFER', 'CASH', 'OTHER', 'WAIVER');

-- CreateEnum
CREATE TYPE "PaymentState" AS ENUM ('PENDING', 'CONFIRMED', 'SELF_MARKED', 'REJECTED', 'REVERSED');

-- CreateEnum
CREATE TYPE "LinkScope" AS ENUM ('VIEW', 'ADD_EXPENSE', 'DISPUTE', 'SNOOZE', 'PAY');

-- CreateEnum
CREATE TYPE "AjoStatus" AS ENUM ('SETUP', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AjoFrequency" AS ENUM ('DAILY', 'WEEKLY', 'BIWEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "AjoNumberMethod" AS ENUM ('RANDOM', 'JOIN_ORDER', 'ORGANIZER_ASSIGNS', 'MEMBERS_PICK');

-- CreateEnum
CREATE TYPE "AjoMemberStatus" AS ENUM ('INVITED', 'JOINED', 'DECLINED', 'LEFT');

-- CreateEnum
CREATE TYPE "AjoPaymentState" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED', 'REVERSED');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('UNKNOWN_PERSON', 'NOT_MINE', 'HARASSMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('AJO_INVITATION', 'AJO_NUMBER_NEEDED', 'AJO_NUMBER_GIVEN', 'AJO_CHANGED', 'AJO_CYCLE_OPEN', 'AJO_DUE_SOON', 'AJO_LATE', 'AJO_PAYMENT_CLAIMED', 'AJO_PAYMENT_DECIDED', 'AJO_PAYOUT_SENT', 'AJO_PAYOUT_DECIDED', 'ACCOUNT_CHANGED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "phoneE164" TEXT,
    "phoneVerifiedAt" TIMESTAMP(3),
    "email" TEXT,
    "emailVerifiedAt" TIMESTAMP(3),
    "payoutDeferredAt" TIMESTAMP(3),
    "status" "UserStatus" NOT NULL DEFAULT 'ONBOARDING',
    "planTier" "PlanTier" NOT NULL DEFAULT 'FREE',
    "defaultTone" "ReminderTone" NOT NULL DEFAULT 'FRIENDLY',
    "mutedTypes" "NotificationType"[] DEFAULT ARRAY[]::"NotificationType"[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthIdentity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" "AuthProvider" NOT NULL,
    "providerUserId" TEXT NOT NULL,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenFamilyId" TEXT NOT NULL,
    "refreshTokenHash" TEXT NOT NULL,
    "replacedById" TEXT,
    "rotatedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "revokedReason" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "absoluteExpiryAt" TIMESTAMP(3) NOT NULL,
    "deviceName" TEXT,
    "devicePlatform" "DevicePlatform",
    "appVersion" TEXT,
    "ipAddress" TEXT,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthAuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "event" TEXT NOT NULL,
    "provider" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Person" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "phoneE164" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "phoneE164" TEXT,
    "sharesBank" BOOLEAN NOT NULL DEFAULT false,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayoutAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "PayoutType" NOT NULL DEFAULT 'BANK_ACCOUNT',
    "bankCode" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountNumberEnc" TEXT NOT NULL,
    "accountLast4" TEXT NOT NULL,
    "accountName" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "replacedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayoutAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "groupId" TEXT,
    "authorId" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "viaLink" BOOLEAN NOT NULL DEFAULT false,
    "settleUpId" TEXT,
    "totalKobo" BIGINT NOT NULL,
    "splitType" "SplitType" NOT NULL,
    "name" TEXT NOT NULL,
    "category" "ExpenseCategory" NOT NULL DEFAULT 'OTHER',
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "photoKey" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpenseShare" (
    "id" TEXT NOT NULL,
    "expenseId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "shareKobo" BIGINT NOT NULL,
    "splitValue" INTEGER,
    "answerableUntil" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),

    CONSTRAINT "ExpenseShare_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Group" (
    "id" TEXT NOT NULL,
    "type" "GroupType" NOT NULL,
    "name" TEXT NOT NULL,
    "purpose" TEXT,
    "ownerId" TEXT NOT NULL,
    "emoji" TEXT,
    "color" TEXT,
    "endsAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "splitType" "SplitType" NOT NULL DEFAULT 'EQUAL',
    "ownerOnly" BOOLEAN NOT NULL DEFAULT false,
    "simplify" BOOLEAN NOT NULL DEFAULT true,
    "contributionType" "ContributionType",
    "targetKobo" BIGINT,
    "partKobo" BIGINT,
    "lockedAt" TIMESTAMP(3),

    CONSTRAINT "Group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Participant" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "contributes" BOOLEAN NOT NULL DEFAULT true,
    "acceptedAt" TIMESTAMP(3),
    "declinedAt" TIMESTAMP(3),
    "leftAt" TIMESTAMP(3),

    CONSTRAINT "Participant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SettleUp" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "createdById" TEXT NOT NULL,
    "simplified" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SettleUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transfer" (
    "id" TEXT NOT NULL,
    "settleUpId" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "state" "TransferState" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "Transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "groupId" TEXT,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "transferId" TEXT,
    "amountKobo" BIGINT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "state" "PaymentState" NOT NULL,
    "recordedById" TEXT NOT NULL,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerLine" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "groupId" TEXT,
    "expenseId" TEXT,
    "paymentId" TEXT,
    "settleUpId" TEXT,
    "personId" TEXT NOT NULL,
    "counterpartyId" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessLink" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "personId" TEXT,
    "participantId" TEXT,
    "scopes" "LinkScope"[],
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lastOpenedAt" TIMESTAMP(3),
    "openCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccessLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LinkDevice" (
    "id" TEXT NOT NULL,
    "participantId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LinkDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ajo" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "organizerId" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "slots" INTEGER NOT NULL,
    "frequency" "AjoFrequency" NOT NULL,
    "startsOn" DATE NOT NULL,
    "weekdays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "daysToPay" INTEGER,
    "numberMethod" "AjoNumberMethod" NOT NULL,
    "status" "AjoStatus" NOT NULL DEFAULT 'SETUP',
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Ajo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AjoMember" (
    "id" TEXT NOT NULL,
    "ajoId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "hands" INTEGER NOT NULL DEFAULT 1,
    "status" "AjoMemberStatus" NOT NULL DEFAULT 'INVITED',
    "joinPosition" INTEGER,
    "numberDeadline" TIMESTAMP(3),
    "joinedAt" TIMESTAMP(3),

    CONSTRAINT "AjoMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AjoCycle" (
    "id" TEXT NOT NULL,
    "ajoId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "recipientId" TEXT,
    "opensOn" DATE,
    "dueOn" DATE,
    "openedAt" TIMESTAMP(3),

    CONSTRAINT "AjoCycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AjoContribution" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,

    CONSTRAINT "AjoContribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AjoPayment" (
    "id" TEXT NOT NULL,
    "contributionId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "state" "AjoPaymentState" NOT NULL,
    "recordedById" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AjoPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AjoPayout" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "amountKobo" BIGINT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "state" "AjoPaymentState" NOT NULL,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AjoPayout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityEvent" (
    "id" TEXT NOT NULL,
    "groupId" TEXT,
    "expenseId" TEXT,
    "paymentId" TEXT,
    "ajoId" TEXT,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "expenseId" TEXT,
    "groupId" TEXT,
    "ajoId" TEXT,
    "reporterId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "details" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "readAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushDevice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" "DevicePlatform" NOT NULL,
    "disabledAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdempotencyKey" (
    "id" TEXT NOT NULL,
    "principal" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "statusCode" INTEGER,
    "response" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_phoneE164_key" ON "User"("phoneE164");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "AuthIdentity_userId_idx" ON "AuthIdentity"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AuthIdentity_provider_providerUserId_key" ON "AuthIdentity"("provider", "providerUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_refreshTokenHash_key" ON "Session"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "Session_tokenFamilyId_idx" ON "Session"("tokenFamilyId");

-- CreateIndex
CREATE INDEX "AuthAuditLog_userId_createdAt_idx" ON "AuthAuditLog"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Person_userId_key" ON "Person"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Person_phoneE164_key" ON "Person"("phoneE164");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_ownerId_personId_key" ON "Contact"("ownerId", "personId");

-- CreateIndex
CREATE UNIQUE INDEX "Contact_ownerId_phoneE164_key" ON "Contact"("ownerId", "phoneE164");

-- CreateIndex
CREATE INDEX "PayoutAccount_userId_replacedAt_idx" ON "PayoutAccount"("userId", "replacedAt");

-- CreateIndex
CREATE INDEX "Expense_groupId_settleUpId_idx" ON "Expense"("groupId", "settleUpId");

-- CreateIndex
CREATE INDEX "ExpenseShare_personId_idx" ON "ExpenseShare"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "ExpenseShare_expenseId_personId_key" ON "ExpenseShare"("expenseId", "personId");

-- CreateIndex
CREATE UNIQUE INDEX "ExpenseShare_expenseId_position_key" ON "ExpenseShare"("expenseId", "position");

-- CreateIndex
CREATE INDEX "Group_ownerId_idx" ON "Group"("ownerId");

-- CreateIndex
CREATE INDEX "Participant_personId_idx" ON "Participant"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "Participant_groupId_personId_key" ON "Participant"("groupId", "personId");

-- CreateIndex
CREATE UNIQUE INDEX "Participant_groupId_position_key" ON "Participant"("groupId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "SettleUp_groupId_number_key" ON "SettleUp"("groupId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Transfer_settleUpId_fromId_toId_key" ON "Transfer"("settleUpId", "fromId", "toId");

-- CreateIndex
CREATE INDEX "Payment_groupId_fromId_toId_state_idx" ON "Payment"("groupId", "fromId", "toId", "state");

-- CreateIndex
CREATE INDEX "Payment_fromId_toId_state_idx" ON "Payment"("fromId", "toId", "state");

-- CreateIndex
CREATE INDEX "Payment_transferId_idx" ON "Payment"("transferId");

-- CreateIndex
CREATE INDEX "LedgerLine_personId_counterpartyId_groupId_idx" ON "LedgerLine"("personId", "counterpartyId", "groupId");

-- CreateIndex
CREATE INDEX "LedgerLine_groupId_personId_idx" ON "LedgerLine"("groupId", "personId");

-- CreateIndex
CREATE INDEX "LedgerLine_batchId_idx" ON "LedgerLine"("batchId");

-- CreateIndex
CREATE INDEX "LedgerLine_expenseId_idx" ON "LedgerLine"("expenseId");

-- CreateIndex
CREATE INDEX "LedgerLine_paymentId_idx" ON "LedgerLine"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "AccessLink_tokenHash_key" ON "AccessLink"("tokenHash");

-- CreateIndex
CREATE INDEX "AccessLink_createdById_personId_idx" ON "AccessLink"("createdById", "personId");

-- CreateIndex
CREATE INDEX "AccessLink_participantId_idx" ON "AccessLink"("participantId");

-- CreateIndex
CREATE UNIQUE INDEX "LinkDevice_tokenHash_key" ON "LinkDevice"("tokenHash");

-- CreateIndex
CREATE INDEX "LinkDevice_participantId_idx" ON "LinkDevice"("participantId");

-- CreateIndex
CREATE INDEX "Ajo_organizerId_idx" ON "Ajo"("organizerId");

-- CreateIndex
CREATE INDEX "AjoMember_personId_status_idx" ON "AjoMember"("personId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AjoMember_ajoId_personId_key" ON "AjoMember"("ajoId", "personId");

-- CreateIndex
CREATE INDEX "AjoCycle_opensOn_idx" ON "AjoCycle"("opensOn");

-- CreateIndex
CREATE UNIQUE INDEX "AjoCycle_ajoId_number_key" ON "AjoCycle"("ajoId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "AjoContribution_cycleId_memberId_key" ON "AjoContribution"("cycleId", "memberId");

-- CreateIndex
CREATE INDEX "AjoPayment_contributionId_state_idx" ON "AjoPayment"("contributionId", "state");

-- CreateIndex
CREATE INDEX "AjoPayout_cycleId_state_idx" ON "AjoPayout"("cycleId", "state");

-- CreateIndex
CREATE INDEX "ActivityEvent_groupId_createdAt_idx" ON "ActivityEvent"("groupId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityEvent_expenseId_createdAt_idx" ON "ActivityEvent"("expenseId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityEvent_ajoId_createdAt_idx" ON "ActivityEvent"("ajoId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Report_expenseId_reporterId_key" ON "Report"("expenseId", "reporterId");

-- CreateIndex
CREATE UNIQUE INDEX "Report_groupId_reporterId_key" ON "Report"("groupId", "reporterId");

-- CreateIndex
CREATE UNIQUE INDEX "Report_ajoId_reporterId_key" ON "Report"("ajoId", "reporterId");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PushDevice_token_key" ON "PushDevice"("token");

-- CreateIndex
CREATE INDEX "PushDevice_userId_idx" ON "PushDevice"("userId");

-- CreateIndex
CREATE INDEX "IdempotencyKey_expiresAt_idx" ON "IdempotencyKey"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "IdempotencyKey_principal_key_key" ON "IdempotencyKey"("principal", "key");

-- AddForeignKey
ALTER TABLE "AuthIdentity" ADD CONSTRAINT "AuthIdentity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthAuditLog" ADD CONSTRAINT "AuthAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Person" ADD CONSTRAINT "Person_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutAccount" ADD CONSTRAINT "PayoutAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_settleUpId_fkey" FOREIGN KEY ("settleUpId") REFERENCES "SettleUp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseShare" ADD CONSTRAINT "ExpenseShare_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseShare" ADD CONSTRAINT "ExpenseShare_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Group" ADD CONSTRAINT "Group_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participant" ADD CONSTRAINT "Participant_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participant" ADD CONSTRAINT "Participant_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SettleUp" ADD CONSTRAINT "SettleUp_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SettleUp" ADD CONSTRAINT "SettleUp_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_settleUpId_fkey" FOREIGN KEY ("settleUpId") REFERENCES "SettleUp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_toId_fkey" FOREIGN KEY ("toId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "Transfer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_toId_fkey" FOREIGN KEY ("toId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_counterpartyId_fkey" FOREIGN KEY ("counterpartyId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_settleUpId_fkey" FOREIGN KEY ("settleUpId") REFERENCES "SettleUp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessLink" ADD CONSTRAINT "AccessLink_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessLink" ADD CONSTRAINT "AccessLink_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessLink" ADD CONSTRAINT "AccessLink_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LinkDevice" ADD CONSTRAINT "LinkDevice_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "Participant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ajo" ADD CONSTRAINT "Ajo_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoMember" ADD CONSTRAINT "AjoMember_ajoId_fkey" FOREIGN KEY ("ajoId") REFERENCES "Ajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoMember" ADD CONSTRAINT "AjoMember_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoCycle" ADD CONSTRAINT "AjoCycle_ajoId_fkey" FOREIGN KEY ("ajoId") REFERENCES "Ajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoCycle" ADD CONSTRAINT "AjoCycle_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "AjoMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoContribution" ADD CONSTRAINT "AjoContribution_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "AjoCycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoContribution" ADD CONSTRAINT "AjoContribution_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "AjoMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoPayment" ADD CONSTRAINT "AjoPayment_contributionId_fkey" FOREIGN KEY ("contributionId") REFERENCES "AjoContribution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoPayment" ADD CONSTRAINT "AjoPayment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AjoPayout" ADD CONSTRAINT "AjoPayout_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "AjoCycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_ajoId_fkey" FOREIGN KEY ("ajoId") REFERENCES "Ajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_ajoId_fkey" FOREIGN KEY ("ajoId") REFERENCES "Ajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules Prisma can't express (docs/bills-spec.md section 21, docs/ajo-spec.md sections 4 to 7).
-- Prisma doesn't manage these. Keep them when changing a table they cover.

-- Accounts and people
ALTER TABLE "User" ADD CONSTRAINT "User_active_is_complete" CHECK (
  "status" <> 'ACTIVE'
  OR ("phoneE164" IS NOT NULL AND "phoneVerifiedAt" IS NOT NULL AND "firstName" IS NOT NULL AND "lastName" IS NOT NULL)
);
ALTER TABLE "Person" ADD CONSTRAINT "Person_account_has_no_phone" CHECK ("userId" IS NULL OR "phoneE164" IS NULL);
CREATE UNIQUE INDEX "PayoutAccount_one_current" ON "PayoutAccount"("userId") WHERE "replacedAt" IS NULL;

-- Expenses: totals are 1 to 100,000,000 naira
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_total_range" CHECK ("totalKobo" BETWEEN 100 AND 10000000000);
ALTER TABLE "ExpenseShare" ADD CONSTRAINT "ExpenseShare_not_negative" CHECK ("shareKobo" >= 0);

-- Groups: targets and parts are whole naira, 1 to 100,000,000
ALTER TABLE "Group" ADD CONSTRAINT "Group_type_fields" CHECK (
  CASE
    WHEN "type" = 'EXPENSE' THEN
      "contributionType" IS NULL AND "targetKobo" IS NULL AND "partKobo" IS NULL AND "lockedAt" IS NULL
    WHEN "contributionType" = 'FIXED_TARGET' THEN
      "targetKobo" IS NOT NULL AND ("partKobo" IS NULL) = ("lockedAt" IS NULL)
    WHEN "contributionType" = 'FIXED_AMOUNT' THEN
      "targetKobo" IS NULL AND "partKobo" IS NOT NULL AND "lockedAt" IS NULL
    ELSE FALSE
  END
);
ALTER TABLE "Group" ADD CONSTRAINT "Group_target_range" CHECK ("targetKobo" BETWEEN 100 AND 10000000000 AND "targetKobo" % 100 = 0);
ALTER TABLE "Group" ADD CONSTRAINT "Group_part_range" CHECK ("partKobo" BETWEEN 100 AND 10000000000 AND "partKobo" % 100 = 0);
ALTER TABLE "Participant" ADD CONSTRAINT "Participant_weight_range" CHECK ("weight" BETWEEN 1 AND 100);
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_amount_positive" CHECK ("amountKobo" > 0);
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_two_people" CHECK ("fromId" <> "toId");

-- Payments and balances
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amount_positive" CHECK ("amountKobo" > 0);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_two_people" CHECK ("fromId" <> "toId");
ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_amount_not_zero" CHECK ("amountKobo" <> 0);
ALTER TABLE "LedgerLine" ADD CONSTRAINT "LedgerLine_two_people" CHECK ("personId" <> "counterpartyId");

-- Links, reports and activity
ALTER TABLE "AccessLink" ADD CONSTRAINT "AccessLink_one_subject" CHECK (num_nonnulls("personId", "participantId") = 1);
ALTER TABLE "Report" ADD CONSTRAINT "Report_one_subject" CHECK (num_nonnulls("expenseId", "groupId", "ajoId") = 1);
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_has_subject" CHECK (num_nonnulls("groupId", "expenseId", "paymentId", "ajoId") >= 1);

-- Ajo: whole naira, at least 100 naira a hand
ALTER TABLE "Ajo" ADD CONSTRAINT "Ajo_amount_range" CHECK ("amountKobo" >= 10000 AND "amountKobo" % 100 = 0);
ALTER TABLE "Ajo" ADD CONSTRAINT "Ajo_slots_range" CHECK ("slots" BETWEEN 3 AND 30);
ALTER TABLE "Ajo" ADD CONSTRAINT "Ajo_schedule" CHECK (
  CASE
    WHEN "frequency" = 'DAILY' THEN
      "daysToPay" IS NULL
      AND "weekdays" IS NOT NULL
      AND array_position("weekdays", NULL) IS NULL
      AND "weekdays" <@ ARRAY[1, 2, 3, 4, 5, 6, 7]
      AND cardinality("weekdays") >= 3
      -- no day twice
      AND cardinality("weekdays") =
        ("weekdays" @> ARRAY[1])::int + ("weekdays" @> ARRAY[2])::int + ("weekdays" @> ARRAY[3])::int
        + ("weekdays" @> ARRAY[4])::int + ("weekdays" @> ARRAY[5])::int + ("weekdays" @> ARRAY[6])::int
        + ("weekdays" @> ARRAY[7])::int
    ELSE
      "daysToPay" IS NOT NULL AND "daysToPay" BETWEEN 1 AND 6
      AND coalesce(cardinality("weekdays"), 0) = 0
  END
);
ALTER TABLE "AjoMember" ADD CONSTRAINT "AjoMember_hands_range" CHECK ("hands" BETWEEN 1 AND 3);
ALTER TABLE "AjoCycle" ADD CONSTRAINT "AjoCycle_number_range" CHECK ("number" BETWEEN 1 AND 30);
ALTER TABLE "AjoContribution" ADD CONSTRAINT "AjoContribution_amount_positive" CHECK ("amountKobo" > 0);
ALTER TABLE "AjoPayment" ADD CONSTRAINT "AjoPayment_no_waiver" CHECK ("method" <> 'WAIVER');
ALTER TABLE "AjoPayout" ADD CONSTRAINT "AjoPayout_amount_positive" CHECK ("amountKobo" > 0);
ALTER TABLE "AjoPayout" ADD CONSTRAINT "AjoPayout_no_waiver" CHECK ("method" <> 'WAIVER');
CREATE UNIQUE INDEX "AjoPayment_one_open" ON "AjoPayment"("contributionId") WHERE "state" IN ('PENDING', 'CONFIRMED');
