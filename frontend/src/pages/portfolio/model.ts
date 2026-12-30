export type Holding = {
  id: number;
  symbol: string;
  accountId: number | null;
  kind: "Stock" | "ETF";
  currency: "CAD" | "USD";
  quantity: string;
  cost: string;
  invested: string;
  value: string | null;
  gain: string | null;
  price: string | null;
  delayed: boolean | null;
  tradeTime: string | null;
  quotedAt: string | null;
};
export type Portfolio = { connected: boolean; holdings: Holding[] };
export function totals(rows: Holding[]) {
  const sum = (key: "invested" | "value" | "gain") =>
    rows.reduce((total, row) => total + Math.round(Number(row[key]) * 100), 0) /
    100;
  const missing = rows.filter((row) => row.price == null).length;
  return {
    invested: sum("invested"),
    value: missing ? null : sum("value"),
    gain: missing ? null : sum("gain"),
    missing,
  };
}
export const priceLabel = (row: Holding) =>
  row.price == null
    ? "Awaiting price"
    : row.delayed === true
      ? "Delayed"
      : row.delayed === false
        ? "Snapshot"
        : "Delay unknown";
