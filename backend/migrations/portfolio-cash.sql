BEGIN;
SET LOCAL lock_timeout = '5s';
-- NULL paidCad marks pre-migration positions already reflected in opening cash.
ALTER TABLE expense_tracker.holding
  ADD COLUMN IF NOT EXISTS "paidCad" numeric(22,2) CHECK ("paidCad" >= 0),
  ADD COLUMN IF NOT EXISTS "totalUsd" numeric(22,2) CHECK ("totalUsd" > 0);

CREATE OR REPLACE FUNCTION expense_tracker.apply_purchase_cash()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND OLD."paidCad" IS NOT NULL THEN
    UPDATE expense_tracker.financial_account
    SET "netActivity" = "netActivity" + OLD."paidCad"
    WHERE id = OLD."accountId" AND "userId" = OLD."userId";
  END IF;
  IF TG_OP <> 'DELETE' AND NEW."paidCad" IS NOT NULL THEN
    UPDATE expense_tracker.financial_account
    SET "netActivity" = "netActivity" - NEW."paidCad"
    WHERE id = NEW."accountId" AND "userId" = NEW."userId";
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS purchase_cash ON expense_tracker.holding;
CREATE TRIGGER purchase_cash
AFTER INSERT OR UPDATE OF "accountId", "paidCad", "userId" OR DELETE ON expense_tracker.holding
FOR EACH ROW EXECUTE FUNCTION expense_tracker.apply_purchase_cash();
COMMIT;
