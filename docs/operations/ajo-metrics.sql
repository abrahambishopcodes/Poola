\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL TIME ZONE 'UTC';

-- All-time counts and current backlog. One row per Ajo in this denominator.
SELECT count(*) AS created, count("startedAt") AS started,
       count(*) FILTER (WHERE status = 'SETUP' AND "startsOn" < (now() AT TIME ZONE 'Africa/Lagos')::date) AS past_start,
       round(100.0 * count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "Report" r WHERE r."ajoId" = a.id))
             / nullif(count(*), 0), 2) AS reported_pct
FROM "Ajo" a;

-- Closed due dates only. Count a confirmed member claim by its original submission time.
SELECT round(100.0 * count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM "AjoPayment" p WHERE p."contributionId" = k.id AND p.state = 'CONFIRMED'
         AND (p."createdAt" + interval '1 hour')::date <= c."dueOn"))
       / nullif(count(*), 0), 2) AS on_time_pct
FROM "AjoContribution" k JOIN "AjoCycle" c ON c.id = k."cycleId"
JOIN "Ajo" a ON a.id = c."ajoId"
JOIN "AjoMember" m ON m.id = k."memberId"
JOIN "Person" person ON person.id = m."personId"
WHERE person."userId" IS DISTINCT FROM a."organizerId" AND a.status <> 'CANCELLED'
  AND c."dueOn" < (now() AT TIME ZONE 'Africa/Lagos')::date;

SELECT avg("decidedAt" - "createdAt") FILTER (WHERE state = 'CONFIRMED') AS confirmation_delay,
       round(100.0 * count(*) FILTER (WHERE state = 'REJECTED') / nullif(count(*), 0), 2) AS rejection_pct
FROM "AjoPayment" WHERE "decidedById" IS DISTINCT FROM "recordedById" AND "decidedAt" IS NOT NULL;

SELECT avg(first_sent - opened) AS first_payout_delay FROM (
  SELECT c."openedAt" AS opened, min(p."createdAt") AS first_sent FROM "AjoCycle" c
  JOIN "AjoPayout" p ON p."cycleId" = c.id AND p.state = 'CONFIRMED'
  GROUP BY c.id
) totals;
COMMIT;
