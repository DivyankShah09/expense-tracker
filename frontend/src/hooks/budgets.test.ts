import { Budget, limit, usage, status, params } from "./budgets";

const plan: Budget = {
  id: 1,
  period: "2026-12",
  amount: 80,
  carried: 20,
  spent: 0,
  category: null,
  threshold: 80,
  notes: "",
  rollover: true,
  repeating: true,
};
test.each([
  [0, "Comfortable"],
  [60, "On track"],
  [79.99, "On track"],
  [80, "Near limit"],
  [100, "Limit reached"],
  [100.01, "Over budget"],
] as const)("status at %s dollars", (spent, expected) => {
  expect(status({ ...plan, spent })).toBe(expected);
});
test("uses the effective limit and custom alert threshold", () => {
  const b = { ...plan, amount: 99.99, carried: 0.01, spent: 45, threshold: 45 };
  expect(limit(b)).toBe(100);
  expect(usage(b)).toBe(45);
  expect(status(b)).toBe("Near limit");
});
test("separates overall and account-scoped requests", () => {
  expect(params(plan.period)).toBe("?period=2026-12");
  expect(params(plan.period, "17")).toBe("?period=2026-12&accountId=17");
});
