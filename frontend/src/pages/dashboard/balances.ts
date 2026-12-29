import type { Institution } from "../../hooks/accounts";
import type { Expense } from "../../interfaces/Expense";

export function summarize(banks: Institution[]) {
  const accounts = banks.flatMap((bank) =>
    bank.accounts.map((a) => ({ ...a, bank: bank.name })),
  );
  const cards = accounts.filter((a) => a.type === "Credit card");
  return {
    funds: accounts.filter((a) => a.type !== "Credit card"),
    cards,
    debt:
      cards.reduce(
        (sum, a) => sum + Math.max(0, Math.round(a.balance * 100)),
        0,
      ) / 100,
  };
}

export function spendingByMonth(
  expenses: Expense[],
  cards: { id: number }[],
  year: string,
  start: string,
  end: string,
) {
  const ids = new Set(cards.map((c) => c.id));
  const sums = new Map<string, number>();
  for (const expense of expenses) {
    if (expense.accountId == null || !ids.has(expense.accountId)) continue;
    const key = expense.date.slice(0, 7);
    sums.set(key, (sums.get(key) || 0) + Math.round(expense.amount * 100));
  }
  const keys = Array.from(sums.keys()).sort();
  if (!keys.length) return [];
  const first = start.slice(0, 7) || (year ? year + "-01" : keys[0]);
  const last = end.slice(0, 7) || (year ? year + "-12" : keys[keys.length - 1]);
  const number = (date: string) =>
    Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
  const begin = number(first);
  return Array.from({ length: number(last) - begin + 1 }, (_, i) => {
    const n = begin + i;
    const key =
      Math.floor(n / 12) + "-" + String((n % 12) + 1).padStart(2, "0");
    const label = new Date(key + "-01T00:00:00Z").toLocaleString("en-CA", {
      month: "short",
      ...(!year ? { year: "numeric" } : {}),
      timeZone: "UTC",
    });
    return { key, label, cents: sums.get(key) || 0 };
  });
}
