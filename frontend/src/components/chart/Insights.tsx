import { timeline } from "./timeline";
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { Empty, money, labelOf } from "../ui";
import { Entry, total } from "../Activity";
const colors = [
  "#14a479",
  "#a28aec",
  "#f4b748",
  "#fa8976",
  "#59a9e1",
  "#a4cc63",
  "#e685bd",
  "#8e7654",
  "#62999a",
  "#7584cb",
];
export function Insights({
  expenses,
  incomes,
  allYears = false,
}: {
  expenses: Entry[];
  incomes: Entry[];
  allYears?: boolean;
}) {
  const [bars, setBars] = useState(false);
  const { labels, indexOfDate, annual } = timeline(
    allYears ? [...expenses, ...incomes].map((e) => e.date) : [],
  );
  const trend = labels.map(
    (month) =>
      ({ month, Income: 0, Expenses: 0 }) as Record<string, string | number>,
  );
  const categories = new Map<string, number>();
  function add(entry: Entry) {
    const m = trend[indexOfDate(entry.date)],
      key = entry.category ? "Expenses" : "Income";
    m[key] = Number(m[key]) + entry.amount;
    if (entry.category) {
      const category = labelOf(entry.category);
      m[category] = Number(m[category] || 0) + entry.amount;
      categories.set(category, (categories.get(category) || 0) + entry.amount);
    }
  }
  expenses.forEach(add);
  incomes.forEach(add);
  const groups = Array.from(categories).sort((a, b) => b[1] - a[1]);
  const spending = total(expenses);
  let angle = 0;
  const slices = groups.map(([, value], i) => {
    const start = angle;
    angle += (value / spending) * 360;
    return colors[i] + " " + start + "deg " + angle + "deg";
  });
  const axes = (
    <>
      <CartesianGrid
        vertical={false}
        stroke="var(--border)"
        strokeDasharray="4 5"
      />
      <XAxis
        dataKey="month"
        axisLine={false}
        tickLine={false}
        dy={8}
        interval={allYears ? "preserveStartEnd" : "preserveEnd"}
        minTickGap={8}
        tick={{ fill: "var(--muted)", fontSize: 11 }}
      />
      <YAxis
        axisLine={false}
        tickLine={false}
        width={50}
        tick={{ fill: "var(--muted)", fontSize: 11 }}
        tickFormatter={(n) =>
          "$" + Intl.NumberFormat("en", { notation: "compact" }).format(n)
        }
      />
      <Tooltip
        formatter={(v: number) => money(v)}
        cursor={{ fill: "var(--soft)" }}
        contentStyle={{
          borderRadius: 14,
          color: "var(--ink)",
          background: "var(--card)",
          border: "1px solid var(--border)",
        }}
      />
    </>
  );
  return (
    <div className="insights">
      <section className="panel">
        <div className="split">
          <h2>
            {bars
              ? annual
                ? "Yearly categories"
                : "Monthly categories"
              : "Cash flow"}
          </h2>
          <div className="segments">
            <button aria-pressed={!bars} onClick={() => setBars(false)}>
              Cash flow
            </button>
            <button aria-pressed={bars} onClick={() => setBars(true)}>
              Categories
            </button>
          </div>
        </div>
        <div className="legend">
          {(bars ? groups.map(([n]) => n) : ["Income", "Expenses"]).map(
            (n, i) => (
              <span key={n}>
                <i style={{ background: colors[i] }} />
                {n}
              </span>
            ),
          )}
        </div>
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%">
            {bars ? (
              <BarChart data={trend}>
                {axes}
                {groups.map(([n], i) => (
                  <Bar
                    stackId="category"
                    key={n}
                    dataKey={n}
                    fill={colors[i]}
                    maxBarSize={25}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            ) : (
              <AreaChart
                data={trend}
                margin={{ left: 0, right: 14, top: 8, bottom: 0 }}
              >
                {axes}
                {["Income", "Expenses"].map((n, i) => (
                  <defs key={n}>
                    <linearGradient
                      id={"shade" + i}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={colors[i]}
                        stopOpacity={0.26}
                      />
                      <stop
                        offset="100%"
                        stopColor={colors[i]}
                        stopOpacity={0.01}
                      />
                    </linearGradient>
                  </defs>
                ))}
                {["Income", "Expenses"].map((n, i) => (
                  <Area
                    dot={trend.length === 1}
                    type="monotone"
                    dataKey={n}
                    key={n}
                    stroke={colors[i]}
                    strokeWidth={2.6}
                    fill={"url(#shade" + i + ")"}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>
      <section className="panel spending">
        <h2>Spending by category</h2>
        {spending ? (
          <>
            <div
              className="ring"
              style={{ background: "conic-gradient(" + slices.join(",") + ")" }}
            >
              <div>
                <small>Expenses</small>
                <strong>{money(spending)}</strong>
              </div>
            </div>
            <div className="breakdown">
              {groups.map(([name, value], i) => (
                <div key={name}>
                  <i style={{ background: colors[i] }} />
                  <span>{name}</span>
                  <small>{((value / spending) * 100).toFixed(1)}%</small>
                  <strong>{money(value)}</strong>
                </div>
              ))}
            </div>
          </>
        ) : (
          <Empty title="No spending in this period">
            <p>Expenses will appear here by category.</p>
          </Empty>
        )}
      </section>
    </div>
  );
}
