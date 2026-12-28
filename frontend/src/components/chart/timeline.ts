const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const monthNumber = (date: string) =>
  Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;

export function timeline(dates: string[]) {
  if (!dates.length)
    return {
      labels: months,
      annual: false,
      indexOfDate: (date: string) => Number(date.slice(5, 7)) - 1,
    };
  let first = Infinity,
    last = -Infinity;
  for (const date of dates) {
    const month = monthNumber(date);
    first = Math.min(first, month);
    last = Math.max(last, month);
  }
  // Keep long histories readable without rendering thousands of monthly bars.
  const annual = last - first >= 120;
  const bucket = (month: number) => (annual ? Math.floor(month / 12) : month);
  const start = bucket(first);
  const labels = Array.from({ length: bucket(last) - start + 1 }, (_, i) => {
    const period = start + i;
    return annual
      ? String(period)
      : months[period % 12] + " " + Math.floor(period / 12);
  });
  return {
    labels,
    annual,
    indexOfDate: (date: string) => bucket(monthNumber(date)) - start,
  };
}
