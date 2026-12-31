export type Purchase = {
  id: number;
  paidCad: string | null;
  totalUsd: string | null;
  purchaseDate: string | null;
  quantity: string;
  cost: string;
  invested: string;
};
export type Security = {
  symbol: string;
  accountId: number | null;
  kind: "Stock" | "ETF";
  currency: "CAD" | "USD";
};
export type PurchaseRow = Security & Purchase;
export type EditorState = { security?: Security; purchase?: Purchase };
export type Sale = {
  id: number;
  date: string;
  quantity: string;
  receivedCad: string;
  totalUsd: string | null;
};
export type Holding = Security & {
  description?: string;
  exchange?: string;
  id: number;
  purchases: Purchase[];
  sales: Sale[];
  quantity: string;
  cost: string | null;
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

// Match the ledger's date/id order. Both bases shrink proportionally on sale.
export function inCad(h: Holding) {
  const trades = [
    ...h.purchases.map((p) => ({ ...p, date: p.purchaseDate ?? "" })),
    ...h.sales,
  ].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  let units = 0n,
    usd = 0,
    cad = 0;
  for (const trade of trades) {
    const [whole, fraction = ""] = trade.quantity.split(".");
    const quantity = BigInt(whole + fraction.padEnd(8, "0"));
    if ("receivedCad" in trade) {
      const remaining = Number(units - quantity) / Number(units);
      units -= quantity;
      cad = units === 0n ? 0 : cad * remaining;
      usd *= remaining;
    } else {
      units += quantity;
      cad += trade.paidCad === null ? NaN : Number(trade.paidCad);
      usd +=
        trade.totalUsd === null
          ? Number(trade.quantity) * Number(trade.cost)
          : Number(trade.totalUsd);
    }
  }
  if (!Number.isFinite(cad) || usd <= 0) return null;
  const rate = cad / usd;
  const price = h.price === null ? null : Number(h.price) * rate;
  const value = price === null ? null : price * Number(h.quantity);
  return {
    ...h,
    rate,
    price: price?.toString() ?? null,
    cost: String(cad / Number(h.quantity)),
    invested: cad.toFixed(2),
    value: value?.toFixed(2) ?? null,
    gain: value === null ? null : (value - cad).toFixed(2),
  };
}

// A fully closed position has no remaining basis. Include every round trip.
export function soldTotals(rows: Holding[], currency: Security["currency"]) {
  let cost = 0,
    proceeds = 0,
    missingCost = false;
  const cents = (amount: string) => Math.round(Number(amount) * 100);
  for (const row of rows) {
    for (const purchase of row.purchases) {
      const amount =
        currency === "USD"
          ? (purchase.totalUsd ?? purchase.invested)
          : (purchase.paidCad ??
            (row.currency === "CAD" ? purchase.invested : null));
      if (amount === null) missingCost = true;
      else cost += cents(amount);
    }
    for (const sale of row.sales) {
      proceeds += cents(currency === "USD" ? sale.totalUsd! : sale.receivedCad);
    }
  }
  return {
    cost: missingCost ? null : cost / 100,
    proceeds: proceeds / 100,
    gain: missingCost ? null : (proceeds - cost) / 100,
  };
}

export type Scope = "Overall" | "CAD" | "US";

export function performance(h: Holding, currency: Security["currency"]) {
  const closed = h.quantity === "0";
  const shown = !closed && currency !== h.currency ? inCad(h) : h;
  const invested = closed ? 0 : shown ? Number(shown.invested) : null;
  const unrealized = closed
    ? 0
    : shown?.gain == null
      ? null
      : Number(shown.gain);
  const trades = soldTotals([h], currency);
  // All purchases less the remaining basis gives the cost of the units sold,
  // even when a position has been reopened or partially sold.
  const realized = !h.sales.length
    ? 0
    : trades.cost === null || invested === null
      ? null
      : (Math.round(trades.proceeds * 100) -
          Math.round(trades.cost * 100) +
          Math.round(invested * 100)) /
        100;
  return { closed, shown, invested, unrealized, realized, ...trades };
}

export function portfolioSummary(
  rows: Holding[],
  scope: Scope,
  usCurrency: Security["currency"] = "USD",
) {
  const currency = scope === "US" ? usCurrency : "CAD";
  const positions = rows
    .filter(
      (h) =>
        scope === "Overall" || h.currency === (scope === "US" ? "USD" : "CAD"),
    )
    .map((h) => performance(h, currency));
  const sum = (key: "invested" | "unrealized" | "realized" | "value") => {
    let cents = 0;
    for (const p of positions) {
      const amount = key === "value" ? (p.closed ? 0 : p.shown?.value) : p[key];
      if (amount == null) return null;
      cents += Math.round(Number(amount) * 100);
    }
    return cents / 100;
  };
  return {
    currency,
    invested: sum("invested"),
    unrealized: sum("unrealized"),
    realized: sum("realized"),
    value: sum("value"),
  };
}
