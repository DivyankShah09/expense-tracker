import type { Transaction } from "./Transaction";

export interface Expense extends Transaction {
  category: string;
}
