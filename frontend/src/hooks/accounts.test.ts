import {
  convertOpeningBalance,
  accountMatcher,
  accountNames,
  Institution,
} from "./accounts";
const banks: Institution[] = [
  {
    id: 1,
    name: "Maple Bank",
    accounts: [
      {
        balance: 0,
        openingBalance: 0,
        id: 10,
        type: "Chequing",
        name: "Chequing",
      },
      {
        balance: 0,
        openingBalance: 0,
        id: 11,
        type: "Credit card",
        name: "Visa",
      },
    ],
  },
  {
    id: 2,
    name: "Wealthsimple",
    accounts: [
      {
        balance: 0,
        openingBalance: 0,
        id: 20,
        type: "TFSA",
        name: "Investments",
      },
    ],
  },
];
test("distinguishes account nicknames, types and institutions", () => {
  expect(Array.from(accountNames(banks).values())).toEqual([
    "Maple Bank · Chequing",
    "Maple Bank · Visa (Credit card)",
    "Wealthsimple · Investments (TFSA)",
  ]);
});
test("filters by institution, account and unassigned transactions", () => {
  const ids = [10, 11, 20, null, undefined];
  expect(ids.filter(accountMatcher(banks, ""))).toEqual(ids);
  expect(ids.filter(accountMatcher(banks, "bank:1"))).toEqual([10, 11]);
  expect(ids.filter(accountMatcher(banks, "20"))).toEqual([20]);
  expect(ids.filter(accountMatcher(banks, "none"))).toEqual([null, undefined]);
});

test("card opening debt round-trips through the signed ledger", () => {
  const stored = convertOpeningBalance("Credit card", 571.71);
  expect(stored).toBe(-571.71);
  expect(convertOpeningBalance("Credit card", stored)).toBe(571.71);
  expect(convertOpeningBalance("Credit card", -20)).toBe(20);
  expect(convertOpeningBalance("Chequing", 571.71)).toBe(571.71);
});
