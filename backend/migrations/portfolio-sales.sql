BEGIN;
SET LOCAL lock_timeout = '5s';
-- A sale uses the same security, trade date and quantity as a purchase.
-- Its exact proceeds are kept separately from the rounded unit price.
ALTER TABLE expense_tracker.holding ADD COLUMN IF NOT EXISTS "receivedCad" numeric(22,2)
 CHECK ("receivedCad" IS NULL OR ("receivedCad" > 0 AND "paidCad" IS NULL
   AND "purchaseDate" IS NOT NULL AND (currency='USD') = ("totalUsd" IS NOT NULL)));

CREATE OR REPLACE FUNCTION expense_tracker.apply_sale_cash()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND OLD."receivedCad" IS NOT NULL THEN
    UPDATE expense_tracker.financial_account
    SET "netActivity" = "netActivity" - OLD."receivedCad"
    WHERE id = OLD."accountId" AND "userId" = OLD."userId";
  END IF;
  IF TG_OP <> 'DELETE' AND NEW."receivedCad" IS NOT NULL THEN
    UPDATE expense_tracker.financial_account
    SET "netActivity" = "netActivity" + NEW."receivedCad"
    WHERE id = NEW."accountId" AND "userId" = NEW."userId";
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS sale_cash ON expense_tracker.holding;
CREATE TRIGGER sale_cash
AFTER INSERT OR UPDATE OF "accountId", "receivedCad", "userId" OR DELETE ON expense_tracker.holding
FOR EACH ROW EXECUTE FUNCTION expense_tracker.apply_sale_cash();

-- Input is chronological, with opening positions first. A sale removes
-- the proportional basis at that time, independent of later purchases.
CREATE OR REPLACE FUNCTION expense_tracker.remaining_basis(trades expense_tracker.holding[])
RETURNS numeric LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  trade expense_tracker.holding;
  units numeric := 0;
  basis numeric := 0;
BEGIN
  FOREACH trade IN ARRAY trades LOOP
    IF trade."receivedCad" IS NULL THEN
      units := units + trade.quantity;
      basis := basis + coalesce(trade."totalUsd", trade.quantity * trade.cost);
    ELSE
      basis := basis * (units - trade.quantity) / units;
      units := units - trade.quantity;
    END IF;
  END LOOP;
  RETURN basis;
END;
$$;
COMMIT;
