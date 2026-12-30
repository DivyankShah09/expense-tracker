BEGIN;
ALTER TABLE expense_tracker.holding ADD COLUMN IF NOT EXISTS "purchaseDate" date;
DROP INDEX IF EXISTS expense_tracker.holding_per_account;
CREATE INDEX IF NOT EXISTS holding_purchases
 ON expense_tracker.holding("userId",symbol,currency,"accountId","purchaseDate");
COMMIT;
