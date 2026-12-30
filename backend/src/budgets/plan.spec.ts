import { Rule, summarize } from './plan';
const base: Rule = {
  id: 1,
  period: '2024-12',
  category: null,
  amount: 10000,
  rollover: true,
  repeating: true,
  threshold: 80,
  notes: '',
};
const result = (rules: Rule[]) =>
  summarize(
    rules,
    [
      { period: '2024-12', category: 'grocery', spent: 12500 },
      { period: '2025-01', category: 'grocery', spent: 2001 },
      { period: '2025-01', category: 'bills', spent: 1499 },
    ],
    '2025-03',
    '2024-12',
  );
it('does not carry debt, includes empty months and keeps overall and category limits separate', () => {
  const plan = result([base, { ...base, id: 2, category: 'grocery' }]);
  expect(plan.budgets.map((b) => b.carried)).toEqual([165, 179.99]);
});
it('skipping one month resets carry and resumes the earlier series', () => {
  expect(
    result([
      base,
      { ...base, id: 2, period: '2025-02', repeating: false, amount: null },
    ]).budgets[0],
  ).toMatchObject({ id: 1, carried: 0 });
});
