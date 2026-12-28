import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from "recharts";
import type { Transfer } from "./Transfers";

const route = (t: Transfer) =>
  [t.recipientCountry, t.originCurrency, t.recipientCurrency].join("/");
const axis = {
  axisLine: false,
  tickLine: false,
  tick: { fill: "var(--muted)", fontSize: 11 },
};
const tip = {
  background: "var(--card)",
  color: "var(--ink)",
  border: "1px solid var(--border)",
  borderRadius: 12,
};
// Stable across sorting, filtering, currency changes and new transfers.
export function reasonColor(id: number | null) {
  if (id === null) return "#84919e";
  const hue = Math.round((154 + (id - 1) * 137.508) % 360);
  return "hsl(" + hue + " 66% 48%)";
}
const compact = new Intl.NumberFormat("en", { notation: "compact" });
export function totals(rows: Transfer[], currency: string, received = false) {
  const sums = new Map<number | null, { category: string; sum: number }>();
  for (const t of rows)
    if ((received ? t.recipientCurrency : t.originCurrency) === currency) {
      const group = sums.get(t.reasonId) ?? {
        category: t.reason || "Unassigned",
        sum: 0,
      };
      group.sum += Math.round(
        Number(received ? t.recipientAmount : t.originAmount) * 10000,
      );
      sums.set(t.reasonId, group);
    }
  return Array.from(sums, ([reasonId, { category, sum }]) => ({
    reasonId,
    category,
    amount: sum / 10000,
  })).sort(
    (a, b) => b.amount - a.amount || a.category.localeCompare(b.category),
  );
}
export function TransferCharts({
  rows,
  name,
}: {
  rows: Transfer[];
  name: (code: string) => string;
}) {
  const [choice, setChoice] = useState(""),
    [destination, setDestination] = useState("");
  const options = (["origin", "recipient"] as const).flatMap((side) =>
    Array.from(new Set(rows.map((t) => t[`${side}Currency`])))
      .sort()
      .map((currency) => ({
        currency,
        received: side === "recipient",
        value: side + ":" + currency,
      })),
  );
  const active = options.find((o) => o.value === choice) ?? options[0];
  const currency = active?.currency;
  const routes = Array.from(new Set(rows.map(route))).sort();

  const selected = routes.includes(destination) ? destination : routes[0];
  const data = totals(rows, currency, active?.received);
  const points = rows
    .filter((t) => route(t) === selected)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
    .map((t) => ({ date: t.date, rate: Number(t.rate) }));
  return (
    <div className="fx-layout">
      <section className="panel">
        <div className="fx-title">
          <h2>{active?.received ? "Received" : "Sent"} by reason</h2>
          <select
            aria-label="Chart currency"
            value={active?.value || ""}
            onChange={(e) => setChoice(e.target.value)}
          >
            {options.map((c) => (
              <option key={c.value} value={c.value}>
                {c.currency} {c.received ? "received" : "sent"}
              </option>
            ))}
          </select>
        </div>
        {data.length ? (
          <div className="fx-scroll">
            <div style={{ minWidth: data.length * 59 + 52 }}>
              <ResponsiveContainer width="100%" height={248}>
                <BarChart data={data} margin={{ top: 14, right: 8, bottom: 6 }}>
                  <CartesianGrid
                    vertical={false}
                    stroke="var(--border)"
                    strokeDasharray="4 4"
                  />
                  <XAxis
                    {...axis}
                    dataKey="category"
                    interval={0}
                    tickMargin={10}
                    tickFormatter={(v) =>
                      v.length > 9 ? v.slice(0, 8) + "…" : v
                    }
                  />
                  <YAxis
                    {...axis}
                    width={48}
                    tickFormatter={(v) => compact.format(v)}
                  />
                  <Tooltip
                    contentStyle={tip}
                    cursor={{ fill: "var(--soft)" }}
                    formatter={(v) => [
                      Number(v).toLocaleString("en-CA", {
                        maximumFractionDigits: 4,
                        minimumFractionDigits: 2,
                      }),
                      currency,
                    ]}
                  />
                  <Bar
                    dataKey="amount"
                    radius={[7, 7, 0, 0]}
                    maxBarSize={48}
                    isAnimationActive={false}
                  >
                    {data.map((d) => (
                      <Cell
                        key={d.reasonId ?? "none"}
                        fill={reasonColor(d.reasonId)}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <p>No matching amounts</p>
        )}
      </section>
      <section className="panel">
        <div className="fx-title">
          <h2>Exchange rate</h2>
          <select
            aria-label="Rate destination and currencies"
            value={selected || ""}
            onChange={(e) => setDestination(e.target.value)}
          >
            {routes.map((r) => {
              const [country, a, b] = r.split("/");
              return (
                <option key={r} value={r}>
                  {name(country)} · {a} → {b}
                </option>
              );
            })}
          </select>
        </div>
        {points.length ? (
          <ResponsiveContainer width="100%" height={248}>
            <LineChart data={points} margin={{ top: 14, right: 22, bottom: 6 }}>
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="4 4"
              />
              <XAxis
                {...axis}
                dataKey="date"
                tickMargin={10}
                minTickGap={28}
                tickFormatter={(v) =>
                  new Date(v + "T00:00:00Z").toLocaleDateString("en", {
                    month: "short",
                    year: "2-digit",
                    timeZone: "UTC",
                  })
                }
              />
              <YAxis
                {...axis}
                width={48}
                domain={["auto", "auto"]}
                tickFormatter={(v) => compact.format(v)}
              />
              <Tooltip
                contentStyle={tip}
                formatter={(v) => [Number(v).toFixed(2), "Rate"]}
              />
              <Line
                type="linear"
                dataKey="rate"
                stroke="var(--green)"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "var(--card)" }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p>No matching rates</p>
        )}
      </section>
    </div>
  );
}
