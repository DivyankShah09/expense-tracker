import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Income } from "../../interfaces/Income";
import { money } from "../../components/ui";
import { monthlyIncome } from "./monthlyIncome";
import "./incomeChart.css";

const axis = {
  tickLine: false,
  axisLine: false,
  tick: { fill: "var(--muted)", fontSize: 12 },
};
const compact = new Intl.NumberFormat("en-CA", {
  notation: "compact",
  maximumFractionDigits: 1,
});
export default function IncomeChart({ entries }: { entries: Income[] }) {
  const [narrow, setNarrow] = useState(false);
  const [picked, pick] = useState("");
  const years = Array.from(new Set(entries.map((t) => t.date.slice(0, 4))))
    .sort()
    .reverse();
  const year = picked === "all" || years.includes(picked) ? picked : years[0];
  const { months, sources, annual } = monthlyIncome(entries, year);
  const all = year === "all";
  const period = all ? "All years" : year;
  return (
    <section className="panel income-chart" aria-label="Income by source">
      <div className="split">
        <h2>{annual ? "Yearly" : "Monthly"} income by source</h2>
        <select
          aria-label="Income chart year"
          value={year}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="all">All years</option>
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </div>
      <div className="income-layout">
        <div className="income-plot">
          <div className="income-key">
            {sources
              .slice()
              .reverse()
              .map((s) => (
                <span key={s.key}>
                  <i style={{ background: s.color }} />
                  {s.name}
                </span>
              ))}
          </div>
          <ResponsiveContainer
            width="100%"
            height={narrow ? 260 : 320}
            onResize={(width) => setNarrow(width < 650)}
          >
            <BarChart
              data={months}
              accessibilityLayer
              margin={{ top: 8, right: 6, bottom: 8, left: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis
                {...axis}
                dataKey="month"
                interval={all ? "preserveStartEnd" : 0}
                minTickGap={12}
                angle={-45}
                textAnchor="end"
                height={narrow && !all ? 46 : 82}
                tickMargin={10}
                tickFormatter={(v) => (narrow && !all ? v.slice(0, 3) : v)}
              />
              <YAxis
                {...axis}
                width={54}
                tickFormatter={(v) => "$" + compact.format(v / 100)}
              />
              <Tooltip
                cursor={{ fill: "var(--soft)" }}
                content={({ active, payload }) => {
                  const item: (typeof months)[number] | undefined =
                    payload?.[0]?.payload;
                  return active && item ? (
                    <div className="income-tip">
                      <strong>
                        {item.month} {all ? "" : year}
                      </strong>
                      {sources.map((s) =>
                        item.values[s.key] ? (
                          <div key={s.key}>
                            <i style={{ background: s.color }} />
                            {s.name}
                            <b>{money(item.values[s.key] / 100)}</b>
                          </div>
                        ) : null,
                      )}
                      <div>
                        Total<b>{money(item.total / 100)}</b>
                      </div>
                    </div>
                  ) : null;
                }}
              />
              {sources.map((s) => (
                <Bar
                  key={s.key}
                  name={s.name}
                  dataKey={(row) => row.values[s.key] || 0}
                  stackId="income"
                  fill={s.color}
                  maxBarSize={60}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className="income-totals">
          <caption>Source totals · {period}</caption>
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">Income (CAD)</th>
            </tr>
          </thead>
          <tbody>
            {[...sources]
              .sort((a, b) => b.total - a.total)
              .map((s) => (
                <tr key={s.key}>
                  <th scope="row">
                    <span>
                      <i style={{ background: s.color }} />
                      {s.full}
                    </span>
                  </th>
                  <td>{money(s.total / 100)}</td>
                </tr>
              ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td>
                {money(sources.reduce((sum, s) => sum + s.total, 0) / 100)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
