import { Link } from "react-router-dom";
import { ArrowUpRight, CreditCard, Landmark, Wallet } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Institution } from "../../hooks/accounts";
import type { Expense } from "../../interfaces/Expense";
import { money } from "../../components/ui";
import { summarize, spendingByMonth } from "./balances";
import "./balances.css";

type Props = {
  banks: Institution[];
  expenses: Expense[];
  year: string;
  month: string;
  start: string;
  end: string;
};
const compact = new Intl.NumberFormat("en-CA", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const axis = {
  tickLine: false,
  axisLine: false,
  tick: { fill: "var(--muted)", fontSize: 11 },
};

export function BalanceOverview({
  banks,
  expenses,
  year,
  month,
  start,
  end,
}: Props) {
  const { funds, cards, debt } = summarize(banks);
  const data = spendingByMonth(expenses, cards, year, start, end);
  const total = data.reduce((sum, row) => sum + row.cents, 0) / 100;
  if (!funds.length && !cards.length)
    return (
      <Link to="/accounts" className="panel add-bank">
        <Landmark />
        Add an account to track balances
        <ArrowUpRight />
      </Link>
    );
  return (
    <div className="balance-overview">
      <section className="panel wallet-panel">
        <div className="split">
          <h2>Current balances</h2>
          <Link className="text-link" to="/accounts">
            Accounts <ArrowUpRight size={16} />
          </Link>
        </div>
        <p>All accounts · Independent of date filters</p>
        <div className="balance-list">
          {[...funds, ...cards].map((a) => {
            const card = a.type === "Credit card";
            const Icon = card
              ? CreditCard
              : a.type === "Savings"
                ? Wallet
                : Landmark;
            const detail =
              a.name.toLowerCase() === a.type.toLowerCase()
                ? a.name
                : a.name + " · " + a.type;
            return (
              <div
                key={a.id}
                className={"balance-item" + (card ? " card-item" : "")}
              >
                <span className="balance-symbol">
                  <Icon size={17} />
                </span>
                <div>
                  <strong>{a.bank}</strong>
                  <small>{detail}</small>
                </div>
                <div>
                  <strong>
                    {money(card ? Math.abs(a.balance) : a.balance)}
                  </strong>
                  {card && (
                    <small>
                      {a.balance < 0 ? "Overpayment" : "Amount owed"}
                    </small>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {!!cards.length && (
          <div className="debt-strip">
            <span>Outstanding card debt</span>
            <strong>{money(debt)}</strong>
          </div>
        )}
      </section>
      <section className="panel card-spending">
        <div className="split">
          <h2>Credit card spending</h2>
          <span className="balance-symbol">
            <CreditCard size={18} />
          </span>
        </div>
        <p>
          Monthly purchases ·{" "}
          {start || end ? "Custom dates" : year || "All years"}
        </p>
        {data.length ? (
          <>
            <div className="card-total">
              {money(total)} <small>period total</small>
            </div>
            <ResponsiveContainer width="100%" height={215}>
              <BarChart
                data={data}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                  strokeDasharray="4 4"
                />
                <XAxis
                  {...axis}
                  dataKey="label"
                  interval="preserveStartEnd"
                  minTickGap={10}
                  tickMargin={8}
                />
                <YAxis
                  {...axis}
                  width={50}
                  tickFormatter={(v) => "$" + compact.format(v / 100)}
                />
                <Tooltip
                  cursor={{ fill: "var(--soft)" }}
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                  }}
                  itemStyle={{ color: "var(--ink)" }}
                  formatter={(v) => [money(Number(v) / 100), "Purchases"]}
                />
                <Bar
                  dataKey="cents"
                  maxBarSize={38}
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                >
                  {data.map((d) => (
                    <Cell
                      key={d.key}
                      fill={
                        month && d.key.slice(5) === month
                          ? "var(--green)"
                          : "#9280df"
                      }
                      opacity={month && d.key.slice(5) !== month ? 0.45 : 1}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </>
        ) : (
          <div className="card-empty">
            <CreditCard size={30} />
            <strong>
              {cards.length
                ? "No card purchases in this period"
                : "No credit cards yet"}
            </strong>
            <small>
              {cards.length
                ? "Expenses linked to a credit card appear here."
                : "Add a credit card under Accounts to track purchases."}
            </small>
          </div>
        )}
      </section>
    </div>
  );
}
