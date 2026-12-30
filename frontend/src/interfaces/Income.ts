import type { Transaction } from "./Transaction";

export interface Income extends Transaction {
  sourceId?: number | null;
  sourceName?: string | null;
}
