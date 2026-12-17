ALTER TABLE "PushDevice" ADD COLUMN "sessionId" TEXT;
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "PushDevice_sessionId_idx" ON "PushDevice"("sessionId");

-- Old installations have no proof of session ownership. Re-enable on registration.
UPDATE "PushDevice" SET "disabledAt" = CURRENT_TIMESTAMP WHERE "disabledAt" IS NULL;

-- Keep registration and revocation atomic across every session writer, including token reuse.
CREATE FUNCTION sync_push_session() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."revokedAt" IS NOT NULL THEN
    UPDATE "PushDevice" SET "disabledAt" = NEW."revokedAt"
      WHERE "sessionId" = NEW.id AND "disabledAt" IS NULL;
  ELSIF NEW."rotatedAt" IS NOT NULL THEN
    UPDATE "PushDevice" SET "sessionId" = NEW."replacedById"
      WHERE "sessionId" = NEW.id AND "disabledAt" IS NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER push_session_change AFTER UPDATE OF "revokedAt", "rotatedAt" ON "Session"
  FOR EACH ROW EXECUTE FUNCTION sync_push_session();

CREATE TABLE "PushDelivery" (
  "notificationId" TEXT NOT NULL REFERENCES "Notification"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "deviceId" TEXT NOT NULL REFERENCES "PushDevice"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "ticketId" TEXT NOT NULL,
  "checkAfter" TIMESTAMP(3),
  "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "error" TEXT,
  CONSTRAINT "PushDelivery_pkey" PRIMARY KEY ("notificationId", "deviceId")
);
CREATE INDEX "PushDelivery_checkAfter_idx" ON "PushDelivery"("checkAfter");
CREATE INDEX "PushDelivery_deviceId_idx" ON "PushDelivery"("deviceId");
