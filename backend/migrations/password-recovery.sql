BEGIN;
ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS "sessionVersion" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "resetHash" varchar(64),
  ADD COLUMN IF NOT EXISTS "resetExpiresAt" timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_reset_hash" ON "user" ("resetHash");
COMMIT;
