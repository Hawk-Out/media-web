-- Run this ONCE, right after `npx prisma db push --accept-data-loss` has moved your database to v4.
-- It only changes data; it doesn't drop anything. Safe to run again.

-- 1. Everyone who joined before v4 already proved their email with the old sign-in code,
--    so mark their email as verified. (Without this, someone still waiting for approval would
--    be asked for a new email code when they next sign in.)
UPDATE "User" SET "emailVerifiedAt" = "createdAt" WHERE "emailVerifiedAt" IS NULL;

-- 2. Optional: tasks marked "Done" before v4 are shown as "Completed" already, so this isn't
--    needed. Run it only if you want the database itself to say COMPLETED.
-- UPDATE "Task" SET "status" = 'COMPLETED' WHERE "status" = 'DONE';
