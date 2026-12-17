\set ON_ERROR_STOP on
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '10s';
SET LOCAL TIME ZONE 'UTC';

-- Only the selected Ajo. No bank data, member names, free text or contact information.
SELECT a.id, a.status, a."startsOn", a."startedAt", a."endedAt", a."closedByStaffAt",
       a."amountKobo" * a.slots AS pot_kobo,
       (SELECT count(*) FROM "Report" r WHERE r."ajoId" = a.id AND r."reviewedAt" IS NULL) AS open_reports
FROM "Ajo" a WHERE a.id = :'ajo_id';

-- Aggregate each side separately so multiple transfers never multiply the pot.
SELECT c.number, c."opensOn", c."dueOn", c."openedAt",
       coalesce(m.confirmed, 0) AS confirmed_in_kobo, m.awaiting AS claims_pending,
       coalesce(p.confirmed, 0) AS confirmed_out_kobo, coalesce(p.pending, 0) AS pending_out_kobo
FROM "AjoCycle" c
CROSS JOIN LATERAL (
  SELECT sum(x."amountKobo") FILTER (WHERE x.state = 'CONFIRMED') AS confirmed,
         count(*) FILTER (WHERE x.state = 'PENDING') AS awaiting
  FROM "AjoContribution" k JOIN "AjoPayment" x ON x."contributionId" = k.id
  WHERE k."cycleId" = c.id
) m
CROSS JOIN LATERAL (
  SELECT sum(y."amountKobo") FILTER (WHERE y.state = 'CONFIRMED') AS confirmed,
         sum(y."amountKobo") FILTER (WHERE y.state = 'PENDING') AS pending
  FROM "AjoPayout" y WHERE y."cycleId" = c.id
) p
WHERE c."ajoId" = :'ajo_id' ORDER BY c.number;

SELECT c.number, x.id AS payment_id, x.state, x."createdAt", x."decidedAt"
FROM "AjoCycle" c JOIN "AjoContribution" k ON k."cycleId" = c.id
JOIN "AjoPayment" x ON x."contributionId" = k.id
WHERE c."ajoId" = :'ajo_id' ORDER BY x."createdAt" DESC LIMIT 100;

SELECT action, "createdAt" FROM "AjoStaffAction"
WHERE "ajoId" = :'ajo_id' ORDER BY "createdAt" DESC LIMIT 50;
COMMIT;
