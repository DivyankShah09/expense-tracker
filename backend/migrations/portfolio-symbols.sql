-- Public listing metadata from Questrade only. No user queries or account data.
CREATE TABLE IF NOT EXISTS expense_tracker.market_symbol (
  symbol varchar(24) NOT NULL,
  currency text NOT NULL CHECK (currency IN ('USD','CAD')),
  "symbolId" integer NOT NULL,
  description text NOT NULL,
  exchange text NOT NULL,
  updated timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (symbol, currency)
);
ALTER TABLE expense_tracker.market_symbol ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON expense_tracker.market_symbol FROM PUBLIC;
