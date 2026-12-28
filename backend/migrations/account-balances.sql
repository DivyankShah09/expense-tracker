BEGIN;
SET LOCAL lock_timeout = '5s';
-- Pause ledger writes until both triggers and the historical totals are in place.
LOCK TABLE expense_tracker.income, expense_tracker.expense IN SHARE ROW EXCLUSIVE MODE;

ALTER TABLE expense_tracker.financial_account
  ADD COLUMN IF NOT EXISTS "netActivity" numeric(24,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "currentBalance" numeric(24,2) GENERATED ALWAYS AS (
    ("openingBalance" + "netActivity") * CASE WHEN type = 'Credit card' THEN -1 ELSE 1 END
  ) STORED;

-- Reversing OLD and applying NEW covers edits, moves, and clearing an account.
-- Grouping by account avoids unnecessary writes and orders locks for moves.
CREATE OR REPLACE FUNCTION expense_tracker.apply_account_movement()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE
  movement record;
  direction integer := CASE WHEN TG_TABLE_NAME = 'income' THEN 1 ELSE -1 END;
BEGIN
  FOR movement IN
    SELECT owner_id, account_id, sum(delta) AS amount
    FROM (VALUES
      (OLD."userId", OLD."accountId", -OLD.amount),
      (NEW."userId", NEW."accountId", NEW.amount)
    ) AS changes(owner_id, account_id, delta)
    WHERE account_id IS NOT NULL
    GROUP BY owner_id, account_id HAVING sum(delta) <> 0
    ORDER BY owner_id, account_id
  LOOP
    UPDATE expense_tracker.financial_account
    SET "netActivity" = "netActivity" + direction * movement.amount
    WHERE id = movement.account_id AND "userId" = movement.owner_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Linked account unavailable' USING ERRCODE = '23503';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS income_account_balance ON expense_tracker.income;
CREATE TRIGGER income_account_balance
AFTER INSERT OR UPDATE OF amount, "accountId", "userId" OR DELETE ON expense_tracker.income
FOR EACH ROW EXECUTE FUNCTION expense_tracker.apply_account_movement();

DROP TRIGGER IF EXISTS expense_account_balance ON expense_tracker.expense;
CREATE TRIGGER expense_account_balance
AFTER INSERT OR UPDATE OF amount, "accountId", "userId" OR DELETE ON expense_tracker.expense
FOR EACH ROW EXECUTE FUNCTION expense_tracker.apply_account_movement();

-- Replace totals rather than adding them, so rerunning also repairs stale values.
WITH movements AS (
  SELECT "userId", "accountId", amount FROM expense_tracker.income WHERE "accountId" IS NOT NULL
  UNION ALL
  SELECT "userId", "accountId", -amount FROM expense_tracker.expense WHERE "accountId" IS NOT NULL
), balances AS (
  SELECT a.id, coalesce(sum(m.amount), 0) AS net
  FROM expense_tracker.financial_account a
  LEFT JOIN movements m ON m."accountId" = a.id AND m."userId" = a."userId"
  GROUP BY a.id
)
UPDATE expense_tracker.financial_account a SET "netActivity" = b.net
FROM balances b WHERE a.id = b.id AND a."netActivity" IS DISTINCT FROM b.net;
COMMIT;
