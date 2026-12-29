import { spendingByMonth, summarize } from "./balances";

const card = {
  id: 1,
  name: "Visa",
  type: "Credit card" as const,
  openingBalance: 0,
  balance: 123.45,
};
const expense = {
  title: "Shop",
  description: "",
  category: "Food",
  accountId: 1,
  date: "2026-01-03",
  amount: 10.1,
};

test("credit balances do not offset debt on another card", () => {
  const result = summarize([
    {
      id: 1,
      name: "Bank",
      accounts: [
        card,
        { ...card, id: 2, balance: -20 },
        { ...card, id: 3, type: "Savings", balance: 400 },
      ],
    },
  ]);
  expect(result.debt).toBe(123.45);
  expect(result.funds.map((a) => a.id)).toEqual([3]);
});

test("monthly spending includes only card expenses and fills empty months", () => {
  const rows = spendingByMonth(
    [
      expense,
      { ...expense, amount: 0.2 },
      { ...expense, accountId: 2 },
      { ...expense, accountId: null },
    ],
    [card],
    "2026",
    "",
    "",
  );
  expect(rows).toHaveLength(12);
  expect(rows[0].cents).toBe(1030);
  expect(rows[1].cents).toBe(0);
});

test("all years keeps months distinct across year boundaries", () => {
  const rows = spendingByMonth(
    [{ ...expense, date: "2025-12-31" }, expense],
    [card],
    "",
    "",
    "",
  );
  expect(rows.map((r) => r.key)).toEqual(["2025-12", "2026-01"]);
});
