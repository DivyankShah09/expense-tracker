import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Wallet,
  ArrowUpRight,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  PageTitle,
  Loading,
  Empty,
  CategoryIcon,
  today,
  money,
  labelOf,
} from "../../components/ui";
import { accountNames, useInstitutions } from "../../hooks/accounts";
import {
  Budget,
  limit,
  params,
  status,
  usage,
  useBudget,
} from "../../hooks/budgets";
import { postRequest } from "../../utils/api";
import { ExpenseCategoryEnum } from "../../enums/expenseCategoryEnum";
import BudgetDialog, { Action } from "./BudgetDialog";
import { monthName, Progress } from "./BudgetSummary";

function Controls({ b, open }: { b: Budget; open: (a: Action) => void }) {
  const name = b.category ? labelOf(b.category) : "overall";
  return (
    <div className="actions">
      {(["edit", "delete"] as const).map((type) => (
        <button
          key={type}
          className="icon"
          aria-label={labelOf(type) + " " + name + " budget"}
          onClick={() => open({ type, budget: b })}
        >
          {type === "edit" ? <Pencil size={16} /> : <Trash2 size={16} />}
        </button>
      ))}
    </div>
  );
}
function CategoryCard({ b, open }: { b: Budget; open: (a: Action) => void }) {
  const remaining = limit(b) - b.spent;
  return (
    <article className="panel budget-card">
      <div className="split">
        <button
          className="actions"
          onClick={() => open({ type: "details", budget: b })}
        >
          <CategoryIcon name={b.category!} />
          <strong>{labelOf(b.category!)}</strong>
          <ArrowUpRight size={15} />
        </button>
        <Controls b={b} open={open} />
      </div>
      <div className="split">
        <span>
          <strong>{money(b.spent)}</strong> of {money(limit(b))}
        </span>
        <b>{Number(usage(b).toFixed(1))}%</b>
      </div>
      <Progress budget={b} />
      <div className={"split" + (remaining < 0 ? " budget-red" : "")}>
        <span>
          {money(Math.abs(remaining))} {remaining < 0 ? "over budget" : "left"}
        </span>
        <strong>{status(b)}</strong>
      </div>
      {(b.repeating || b.rollover || b.notes) && (
        <small>
          {[
            b.repeating ? "Monthly" : "",
            b.rollover ? money(b.carried) + " carried" : "",
            b.notes,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      )}
    </article>
  );
}
export default function Budgets() {
  const [search, setSearch] = useSearchParams();
  const now = today();
  const selected = search.get("period") || "";
  const period =
    /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(selected) && selected < "9999"
      ? selected
      : now.slice(0, 7);
  const account = search.get("accountId") || "";
  const [action, open] = useState<Action>();
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("name");
  const banks = useInstitutions();
  const query = useBudget(period, account);
  const copy = useMutation({
    mutationFn: async () =>
      (
        await postRequest<{ data: { copied: number } }>(
          "/budgets/copy" + params(period, account),
          {},
        )
      ).data.data,
    onSuccess: ({ copied }) =>
      toast.success(
        copied
          ? "Copied " + copied + " budget(s)"
          : "No missing budgets to copy",
      ),
    onError: (e) => toast.error(e.message),
  });
  const change = (p: string, a = account) => {
    if (p >= "1000-01" && p < "9999") setSearch(params(p, a));
  };
  const move = (offset: number) =>
    change(
      new Date(Date.UTC(+period.slice(0, 4), +period.slice(5) - 1 + offset, 1))
        .toISOString()
        .slice(0, 7),
    );
  const data = query.data;
  const budgets = data?.budgets || [];
  const overall = budgets.find((b) => !b.category);
  const categories = budgets.filter((b) => b.category);
  const allocated =
    categories.reduce((sum, b) => sum + Math.round(limit(b) * 100), 0) / 100;
  const available = overall ? limit(overall) : 0;
  const left = available - (data?.spent || 0);
  const days =
    new Date(+period.slice(0, 4), +period.slice(5), 0).getDate() -
    Number(now.slice(8)) +
    1;
  const shown = categories
    .filter(
      (b) =>
        filter === "all" ||
        (filter === "alerts" ? usage(b) >= b.threshold : usage(b) > 100),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.category!.localeCompare(b.category!)
        : sort === "spent"
          ? b.spent - a.spent
          : usage(b) - usage(a),
    );
  return (
    <>
      <PageTitle
        title="Budgets"
        subtitle="Plan your month and see where your money goes."
      >
        <button
          className="btn"
          disabled={
            !data || budgets.length > Object.keys(ExpenseCategoryEnum).length
          }
          onClick={() => open({ type: "create" })}
        >
          <Plus size={18} />
          Create budget
        </button>
      </PageTitle>
      <div className="budget-tools">
        <div className="actions">
          <button
            className="icon"
            aria-label="Previous month"
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </button>
          <input
            aria-label="Budget month"
            type="month"
            min="1000-01"
            max="9998-12"
            value={period}
            onChange={(e) => change(e.target.value)}
          />
          <button
            className="icon"
            aria-label="Next month"
            onClick={() => move(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <select
          aria-label="Budget account"
          value={account}
          onChange={(e) => change(period, e.target.value)}
        >
          <option value="">All accounts</option>
          {Array.from(accountNames(banks.data), ([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <button
          className="btn outline"
          disabled={!data || copy.isPending}
          onClick={() => copy.mutate()}
        >
          <Copy size={16} />
          Copy previous month
        </button>
      </div>
      {query.isLoading ? (
        <Loading />
      ) : !data ? (
        <Empty title="Could not load budgets">
          <button className="text-link" onClick={() => query.refetch()}>
            Try again
          </button>
        </Empty>
      ) : (
        <>
          <div className="budget-grid">
            <section className="panel budget-hero">
              <div className="split">
                <strong>{monthName(period)}</strong>
                <Wallet size={21} />
              </div>
              <div
                className="budget-ring"
                style={{
                  background:
                    "conic-gradient(#c1f690 " +
                    Math.min(100, overall ? usage(overall) : 0) +
                    "%, #ffffff30 0)",
                }}
              >
                <div>
                  <strong>
                    {overall ? Number(usage(overall).toFixed(1)) + "%" : "—"}
                  </strong>
                  <span>Used</span>
                </div>
              </div>
              <div className="split">
                <button
                  className="budget-spent"
                  disabled={!overall}
                  onClick={() =>
                    overall && open({ type: "details", budget: overall })
                  }
                >
                  Total spent {overall && "↗"}
                </button>
                <strong>{money(data.spent)}</strong>
              </div>
              {overall ? (
                <>
                  <div className="split">
                    <span>Monthly limit</span>
                    <strong>{money(available)}</strong>
                  </div>
                  <div className="split budget-left">
                    <span>{left < 0 ? "Over budget" : "Remaining"}</span>
                    <strong>{money(Math.abs(left))}</strong>
                  </div>
                  {period === now.slice(0, 7) && left > 0 && (
                    <small>
                      {money(left / days)} per day for the next {days} days
                    </small>
                  )}
                  <div className="split">
                    <span>
                      {status(overall)}
                      {overall.rollover
                        ? " · " + money(overall.carried) + " carried"
                        : ""}
                    </span>
                    <Controls b={overall} open={open} />
                  </div>
                  {overall.notes && (
                    <small style={{ overflowWrap: "anywhere" }}>
                      {overall.notes}
                    </small>
                  )}
                </>
              ) : (
                <button
                  className="btn outline"
                  onClick={() => open({ type: "create" })}
                >
                  Set overall limit
                </button>
              )}
            </section>
            <section className="panel budget-plot">
              <h2>Budget vs. actual</h2>
              {categories.length ? (
                <>
                  <div className="budget-key">
                    <span>Budget</span>
                    <span>Spent</span>
                  </div>
                  <div style={{ overflowX: "auto", overflowY: "hidden" }}>
                    <div style={{ minWidth: categories.length * 104 }}>
                      <ResponsiveContainer width="100%" height={230}>
                        <BarChart
                          data={categories.map((b) => ({
                            name: labelOf(b.category!),
                            Budget: limit(b),
                            Spent: b.spent,
                          }))}
                        >
                          <CartesianGrid
                            vertical={false}
                            stroke="var(--border)"
                            strokeDasharray="4 4"
                          />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 11, fill: "var(--muted)" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tickFormatter={(v) =>
                              "$" +
                              v.toLocaleString("en", { notation: "compact" })
                            }
                            tick={{ fontSize: 11, fill: "var(--muted)" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            formatter={(v) => money(Number(v))}
                            contentStyle={{
                              background: "var(--card)",
                              borderRadius: 12,
                              border: "1px solid var(--border)",
                            }}
                            cursor={{ fill: "var(--soft)" }}
                          />
                          <Bar
                            dataKey="Budget"
                            fill="#16aa83"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={42}
                          />
                          <Bar
                            dataKey="Spent"
                            fill="#9c80f5"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={42}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="split">
                    <span>Allocated {money(allocated)}</span>
                    {overall && (
                      <strong
                        className={allocated > available ? "budget-red" : ""}
                      >
                        {money(Math.abs(available - allocated))}{" "}
                        {allocated > available
                          ? "overallocated"
                          : "unallocated"}
                      </strong>
                    )}
                  </div>
                </>
              ) : (
                <Empty
                  title={
                    overall ? "Add category limits" : "Create your first budget"
                  }
                >
                  Set a spending limit for a category to compare it with posted
                  expenses.
                </Empty>
              )}
            </section>
          </div>
          {!!categories.length && (
            <>
              <div className="budget-tools">
                <h2>Category budgets</h2>
                <select
                  aria-label="Filter budgets"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="alerts">Near or over limit</option>
                  <option value="over">Over budget</option>
                </select>
                <select
                  aria-label="Sort budgets"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="name">Category A–Z</option>
                  <option value="usage">Highest usage</option>
                  <option value="spent">Most spent</option>
                </select>
              </div>
              <div className="budget-cards">
                {shown.map((b) => (
                  <CategoryCard key={b.id} b={b} open={open} />
                ))}
                {!shown.length && <p>No categories match this filter.</p>}
              </div>
            </>
          )}
          {action && (
            <BudgetDialog
              action={action}
              period={period}
              account={account}
              plan={data}
              close={() => open(undefined)}
            />
          )}
        </>
      )}
    </>
  );
}
