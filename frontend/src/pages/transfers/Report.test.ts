import { filtered } from "./Report";
import { totals, reasonColor } from "./TransferCharts";
const first = {
  id: 1,
  originCountry: "CA",
  recipientCountry: "IN",
  originCurrency: "CAD",
  recipientCurrency: "INR",
  originAmount: "100",
  recipientAmount: "6010",
  rate: "60.10",
  reason: "Loan",
  reasonId: 1,
  date: "2025-01-01",
};
const rows = [
  first,
  { ...first, id: 2, originAmount: "20", date: "2026-01-02" },
  { ...first, id: 3, originCurrency: "USD", reason: null, reasonId: null },
];
test("groups reasons without adding different currencies", () => {
  expect(totals(rows, "CAD")).toEqual([
    { reasonId: 1, category: "Loan", amount: 120 },
  ]);
  expect(totals(rows, "USD")).toEqual([
    { reasonId: null, category: "Unassigned", amount: 100 },
  ]);
});
test("combines date, country, reason, currency, search and numeric constraints", () => {
  const name = (v: string) => (v === "IN" ? "India" : v);
  expect(
    filtered(
      rows,
      {
        search: "india",
        start: first.date,
        end: first.date,
        reason: "Loan",
        originCurrency: "CAD",
        recipientCountry: "India",
        rateMax: "60.1",
        originAmountMin: "100",
      },
      "date",
      -1,
      name,
    ),
  ).toEqual([first]);
  expect(filtered(rows, {}, "originAmount", 1, name)[0].id).toBe(2);
  expect(filtered(rows, {}, "originAmount", -1, name)[0].originAmount).toBe(
    "100",
  );
});

test("reason colors stay distinct and follow the same reason after filtering", () => {
  const group = [
    first,
    { ...first, reasonId: 2, reason: "Savings", originAmount: "200" },
  ];
  const colors = totals(group, "CAD").map((t) => reasonColor(t.reasonId));
  expect(new Set(colors).size).toBe(2);
  expect(colors[1]).toBe(reasonColor(totals([first], "CAD")[0].reasonId));
});

test("received totals use recorded recipient amounts across origins and isolate currencies", () => {
  const other = { ...first, recipientCurrency: "CAD", recipientAmount: "5.25" };
  expect(totals([...rows, other], "INR", true).map((t) => t.amount)).toEqual([
    12020, 6010,
  ]);
  expect(totals([...rows, other], "CAD", true)[0].amount).toBe(5.25);
  expect(totals([...rows, other], "CAD")[0].amount).toBe(220);
});
