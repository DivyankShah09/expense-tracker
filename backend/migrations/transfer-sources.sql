BEGIN;
ALTER TABLE expense_tracker.foreign_transfer ADD COLUMN IF NOT EXISTS "institutionId" integer;
ALTER TABLE expense_tracker.foreign_transfer DROP CONSTRAINT IF EXISTS transfer_owned_institution;
ALTER TABLE expense_tracker.foreign_transfer ADD CONSTRAINT transfer_owned_institution
  FOREIGN KEY ("userId","institutionId") REFERENCES expense_tracker.institution ("userId",id);
CREATE INDEX IF NOT EXISTS transfer_owner_institution ON expense_tracker.foreign_transfer ("userId","institutionId")
  WHERE "institutionId" IS NOT NULL;
-- Earlier versions linked transfers to income sources. Never discard populated links.
LOCK TABLE expense_tracker.foreign_transfer IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'expense_tracker' AND table_name = 'foreign_transfer'
               AND column_name = 'sourceId') THEN
    IF EXISTS (SELECT 1 FROM expense_tracker.foreign_transfer WHERE "sourceId" IS NOT NULL) THEN
      RAISE EXCEPTION 'Review existing transfer source links before removing sourceId';
    END IF;
    ALTER TABLE expense_tracker.foreign_transfer DROP COLUMN "sourceId";
  END IF;
END $$;
COMMIT;
