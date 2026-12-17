CREATE TYPE "AjoNumberSource" AS ENUM ('DRAW', 'JOIN_ORDER', 'ASSIGNED', 'PICKED', 'TIMEOUT');
ALTER TYPE "ReportReason" ADD VALUE 'NO_PAYOUT';
ALTER TYPE "ReportReason" ADD VALUE 'PAYMENT_REJECTED';
ALTER TYPE "ReportReason" ADD VALUE 'SUSPECTED_SCAM';

ALTER TABLE "Ajo"
  ADD COLUMN "cancelAfter" TIMESTAMP(3),
  ADD COLUMN "drawnAt" TIMESTAMP(3),
  ADD COLUMN "termsLockedAt" TIMESTAMP(3),
  ADD COLUMN "closedByStaffAt" TIMESTAMP(3);

ALTER TABLE "User"
  ADD COLUMN "isStaff" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "ajoRestrictedAt" TIMESTAMP(3);

ALTER TABLE "AjoMember"
  ADD COLUMN "invitedById" TEXT,
  ADD COLUMN "leftAt" TIMESTAMP(3),
  ADD COLUMN "termsAcceptedAt" TIMESTAMP(3),
  ADD COLUMN "termsSnapshot" JSONB;

ALTER TABLE "AjoCycle"
  ADD COLUMN "assignedAt" TIMESTAMP(3),
  ADD COLUMN "assignedById" TEXT,
  ADD COLUMN "assignedVia" "AjoNumberSource";

ALTER TABLE "AjoPayment"
  ADD COLUMN "amountKobo" BIGINT,
  ADD COLUMN "decidedById" TEXT,
  ADD COLUMN "reference" TEXT,
  ADD COLUMN "rejectReason" TEXT;

ALTER TABLE "AjoPayout"
  ADD COLUMN "decidedById" TEXT,
  ADD COLUMN "recordedById" TEXT,
  ADD COLUMN "reference" TEXT,
  ADD COLUMN "rejectReason" TEXT;

ALTER TABLE "Notification"
  ADD COLUMN "deliverAfter" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "lastError" TEXT;

CREATE TABLE "AjoStaffAction" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "ajoId" TEXT NOT NULL REFERENCES "Ajo"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "staffUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "action" TEXT NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

UPDATE "AjoMember" m SET "invitedById" = p."id"
FROM "Ajo" a JOIN "Person" p ON p."userId" = a."organizerId"
WHERE m."ajoId" = a."id" AND m."invitedById" IS NULL;

UPDATE "AjoPayment" p SET "amountKobo" = c."amountKobo"
FROM "AjoContribution" c WHERE p."contributionId" = c."id" AND p."amountKobo" IS NULL;

UPDATE "AjoPayout" p SET "recordedById" = person."id"
FROM "AjoCycle" c JOIN "Ajo" a ON a."id" = c."ajoId"
JOIN "Person" person ON person."userId" = a."organizerId"
WHERE p."cycleId" = c."id" AND p."recordedById" IS NULL;

ALTER TABLE "AjoMember" ALTER COLUMN "invitedById" SET NOT NULL;
ALTER TABLE "AjoPayment" ALTER COLUMN "amountKobo" SET NOT NULL;
ALTER TABLE "AjoPayout" ALTER COLUMN "recordedById" SET NOT NULL;

DROP INDEX "AjoCycle_opensOn_idx";
CREATE INDEX "Ajo_status_cancelAfter_idx" ON "Ajo"("status", "cancelAfter");
CREATE INDEX "AjoMember_numberDeadline_idx" ON "AjoMember"("numberDeadline");
CREATE INDEX "AjoCycle_opensOn_openedAt_idx" ON "AjoCycle"("opensOn", "openedAt");
CREATE INDEX "Notification_deliverAfter_sentAt_idx" ON "Notification"("deliverAfter", "sentAt");
CREATE INDEX "AjoStaffAction_ajoId_createdAt_idx" ON "AjoStaffAction"("ajoId", "createdAt");

ALTER TABLE "AjoPayment" ADD CONSTRAINT "AjoPayment_rejection_reason" CHECK ("state" <> 'REJECTED' OR nullif(trim("rejectReason"), '') IS NOT NULL);
