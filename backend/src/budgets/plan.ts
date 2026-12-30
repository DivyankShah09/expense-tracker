export type Rule = {
  id: number;
  category: string | null;
  period: string;
  amount: number | null;
  repeating: boolean;
  rollover: boolean;
  threshold: number;
  notes: string;
};
export type Spending = { period: string; category: string; spent: number };
export function shift(period: string, offset: number) {
  const date = new Date(period + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

// Rules arrive in ascending period order. Walk them once even for long rollover histories.
function timeline(rules: Rule[]) {
  let index = 0;
  const series = new Map<string | null, Rule>();
  return (period: string) => {
    const overrides = new Map<string | null, Rule>();
    while (index < rules.length && rules[index].period <= period) {
      const r = rules[index++];
      if (r.repeating) series.set(r.category, r);
      else if (r.period === period) overrides.set(r.category, r);
    }
    const active = new Map([...series, ...overrides]);
    return [...active.values()].filter(
      (r): r is Rule & { amount: number } => r.amount !== null,
    );
  };
}
export function effective(rules: Rule[], period: string) {
  return timeline(rules)(period);
}

export function summarize(
  rules: Rule[],
  spending: Spending[],
  period: string,
  first: string,
) {
  const totals = new Map<string, number>();
  for (const s of spending) {
    totals.set(s.period + s.category, s.spent);
    totals.set(s.period, (totals.get(s.period) || 0) + s.spent);
  }
  const activeAt = timeline(rules);
  let carry = new Map<string | null, number>();
  for (let m = first; m < period; m = shift(m, 1)) {
    const active = activeAt(m);
    const next = new Map<string | null, number>();
    for (const r of active) {
      if (!r.rollover) continue;
      const unused =
        r.amount +
        (carry.get(r.category) || 0) -
        (totals.get(m + (r.category || '')) || 0);
      next.set(r.category, Math.max(0, unused));
    }
    carry = next;
  }
  return {
    spent: (totals.get(period) || 0) / 100,
    budgets: activeAt(period).map((r) => ({
      ...r,
      amount: r.amount / 100,
      period,
      carried: r.rollover ? (carry.get(r.category) || 0) / 100 : 0,
      spent: (totals.get(period + (r.category || '')) || 0) / 100,
    })),
  };
}
