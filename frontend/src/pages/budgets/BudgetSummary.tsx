import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import {
  Budget,
  limit,
  params,
  usage,
  useBudget,
  status,
} from "../../hooks/budgets";
import { money, labelOf } from "../../components/ui";
import type { Expense } from "../../interfaces/Expense";
import "./budgets.css";

export function Progress({ budget: b }: { budget: Budget }) {
  const percent = usage(b);
  return (
    <div className="budget-track" data-state={status(b)}>
      <div style={{ width: Math.min(100, percent) + "%" }} />
    </div>
  );
}
export const monthName = (period: string) =>
  new Date(period + "-01T12:00:00").toLocaleDateString("en-CA", {
    month: "long",
    year: "numeric",
  });
export function BudgetSummary({
  period,
  account,
}: {
  period: string;
  account: string;
}) {
  const scope = /^\d+$/.test(account) ? account : "";
  const { data } = useBudget(period, scope);
  if (!data) return null;
  const overall = data.budgets.find((b) => !b.category);
  const alerts = data.budgets.filter(
    (b) => b.category && usage(b) >= b.threshold,
  ).length;
  return (
    <Link
      className="panel budget-widget"
      to={"/budgets" + params(period, scope)}
    >
      <div className="split">
        <strong>
          {monthName(period)} · {scope ? "Account" : "All accounts"} budget
        </strong>
        <ArrowRight size={17} />
      </div>
      {overall ? (
        <>
          <Progress budget={overall} />
          <span>
            {money(data.spent)} of {money(limit(overall))} ·{" "}
            {money(Math.abs(limit(overall) - data.spent))}{" "}
            {data.spent > limit(overall) ? "over budget" : "remaining"}
          </span>
        </>
      ) : (
        <span>
          {data.budgets.length
            ? data.budgets.length + " category budgets"
            : "Set a monthly budget"}
        </span>
      )}
      {!!alerts && <small> · {alerts} at or above the alert threshold</small>}
    </Link>
  );
}

export function BudgetPreview({
  period,
  category,
  amount,
  account = "",
  original,
}: {
  period: string;
  category: string;
  amount: number;
  account?: string;
  original?: Expense;
}) {
  const { data } = useBudget(period, account);
  if (!data) return null;
  return (
    <>
      {data.budgets
        .filter((b) => !b.category || b.category === category)
        .map((b) => {
          const replacing =
            original &&
            original.date.startsWith(period) &&
            (!account || String(original.accountId) === account) &&
            (!b.category || original.category === category);
          const remaining =
            limit(b) - b.spent + (replacing ? original.amount : 0) - amount;
          return (
            <div key={b.id} className="budget-preview">
              <strong>
                {account ? "Account" : "All accounts"} ·{" "}
                {b.category ? labelOf(b.category) : "Overall"} budget
              </strong>
              <small>
                {money(limit(b))} limit · {money(b.spent)} spent
              </small>
              <span className={remaining < -0.005 ? "budget-red" : ""}>
                {money(Math.abs(remaining))}{" "}
                {remaining < -0.005 ? "over budget" : "remaining"} after this
                expense
              </span>
            </div>
          );
        })}
    </>
  );
}
