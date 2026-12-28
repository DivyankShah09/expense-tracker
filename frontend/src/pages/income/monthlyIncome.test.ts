import { monthlyIncome } from "./monthlyIncome";
test("stacks by source in cents across all twelve months of one year", () => {
  const entry = {
    date: "2026-03-05",
    amount: 46.2,
    title: "Pay",
    description: "Deposit",
    sourceId: 4,
    sourceName: "Atlantic Super Store",
  };
  const { months, sources } = monthlyIncome(
    [
      entry,
      { ...entry, amount: 223.53 },
      { ...entry, sourceId: 7, sourceName: "AGBA", amount: 1684.85 },
      { ...entry, date: "2025-03-05" },
    ],
    "2026",
  );
  expect(months).toHaveLength(12);
  expect(months[2].values).toEqual({ s4: 26973, s7: 168485 });
  expect(months[2].total).toBe(195458);
  expect(months[7].total).toBe(0);
  expect(sources.map((s) => s.name)).toEqual(["Atlantic", "AGBA"]);
});
test("all years keeps months chronological and totals each source in cents", () => {
  const row = {
    date: "2025-01-02",
    amount: 10.05,
    title: "Pay",
    description: "Deposit",
    sourceId: 1,
    sourceName: "Atlantic Super Store",
  };
  const entries = [
    row,
    { ...row, date: "2026-01-02", amount: 3.01 },
    { ...row, sourceId: null, sourceName: null },
  ];
  const all = monthlyIncome(entries, "all");
  expect(all.months).toHaveLength(13);
  expect(all.months[0].total).toBe(2010);
  expect(all.months[12].total).toBe(301);
  expect(all.sources.map((s) => [s.full, s.total])).toEqual([
    ["Atlantic Super Store", 1306],
    ["Unassigned", 1005],
  ]);
  expect(monthlyIncome(entries, "2026").sources.map((s) => s.total)).toEqual([
    301,
  ]);
});
