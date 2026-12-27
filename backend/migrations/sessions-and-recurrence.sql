BEGIN;
CREATE TABLE IF NOT EXISTS expense_tracker.session (
  id uuid PRIMARY KEY,
  "userId" integer NOT NULL REFERENCES expense_tracker."user"(id) ON DELETE CASCADE,
  version integer NOT NULL,
  "refreshHash" varchar(64) NOT NULL UNIQUE,
  "expiresAt" timestamptz NOT NULL
);
ALTER TABLE expense_tracker.session ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON expense_tracker.session FROM PUBLIC;
CREATE INDEX IF NOT EXISTS session_owner ON expense_tracker.session ("userId");
CREATE INDEX IF NOT EXISTS session_expiry ON expense_tracker.session ("expiresAt");

ALTER TABLE expense_tracker.recurring_expense
  ADD COLUMN IF NOT EXISTS "billingDay" integer CHECK ("billingDay" BETWEEN 1 AND 31),
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
UPDATE expense_tracker.recurring_expense SET "billingDay" = EXTRACT(DAY FROM "nextDate") WHERE "billingDay" IS NULL;
ALTER TABLE expense_tracker.recurring_expense ALTER COLUMN "billingDay" SET NOT NULL;
ALTER TABLE expense_tracker.expense
  ADD COLUMN IF NOT EXISTS "scheduleId" integer REFERENCES expense_tracker.recurring_expense(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "scheduledDate" date;
CREATE UNIQUE INDEX IF NOT EXISTS one_expense_per_occurrence
 ON expense_tracker.expense ("scheduleId","scheduledDate");
COMMIT;
