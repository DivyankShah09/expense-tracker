import { nextOccurrence } from './recurring-expense.service';
it.each([
  ['daily', 1],
  ['weekly', 7],
  ['bi-weekly', 14],
  ['tri-weekly', 21],
] as const)('advances %s in UTC', (frequency, days) => {
  const start = new Date('2026-12-31T10:00Z');
  expect(nextOccurrence(start, frequency, 31).getTime() - start.getTime()).toBe(
    days * 86400000,
  );
});
it.each([
  ['2026', 28],
  ['2028', 29],
] as const)('preserves the original day across February %s', (year, day) => {
  const feb = nextOccurrence(new Date(year + '-01-31T10:00Z'), 'monthly', 31);
  expect(feb.getUTCDate()).toBe(day);
  expect(nextOccurrence(feb, 'monthly', 31).toISOString().slice(0, 10)).toBe(
    year + '-03-31',
  );
});
it('rejects unsupported frequencies', () =>
  expect(() => nextOccurrence(new Date(), 'never', 1)).toThrow());
