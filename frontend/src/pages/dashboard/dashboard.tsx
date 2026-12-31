import { BudgetSummary } from "../budgets/BudgetSummary";
import { accountMatcher, useInstitutions } from "../../hooks/accounts";
import { AccountFilter } from "../../components/AccountEditor";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  CalendarDays,
  ArrowRight,
} from "lucide-react";
import { useTransactions, useAccountTrades } from "../../hooks/transactions";

import { displayName } from "../../utils/api";
import {
  AddLink,
  PageTitle,
  Loading,
  Field,
  money,
  today,
  Empty,
} from "../../components/ui";
import { Activity, Entry, total } from "../../components/Activity";
import { Insights } from "../../components/chart/Insights";
import { BalanceOverview } from "./BalanceOverview";
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleString("en-CA", { month: "long" }),
);
export default function Dashboard() {
  const current = today().slice(0, 4);
  const [year, setYear] = useState(current),
    [month, setMonth] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState("");
  const selectedYear = year || undefined;
  const minDate = year ? year + "-01-01" : undefined;
  const maxDate = year ? year + "-12-31" : undefined;
  const expenses = useTransactions("expenses", selectedYear),
    incomes = useTransactions("incomes", selectedYear);
  const [account, setAccount] = useState("");
  const banks = useInstitutions(true);
  const matchesAccount = accountMatcher(banks.data || [], account);
  const trades = useAccountTrades(selectedYear);
  const inRange = (r: Pick<Entry, "date" | "accountId">) =>
    matchesAccount(r.accountId) &&
    (!start || r.date >= start) &&
    (!end || r.date <= end);
  const periodExpenses = (expenses.data || []).filter(inRange);
  const matchesMonth = (r: Pick<Entry, "date">) =>
    !month || r.date.slice(5, 7) === month;
  const spent = periodExpenses.filter(matchesMonth),
    earned = (incomes.data || []).filter(inRange).filter(matchesMonth);
  const latest = [
    ...spent,
    ...earned,
    ...(trades.data ?? []).filter(inRange).filter(matchesMonth),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  const incoming = total(earned),
    outgoing = total(spent);
  const reset = () => {
    setStart("");
    setEnd("");
  };
  return (
    <>
      <PageTitle
        title="Overview"
        subtitle={
          "Hello " +
          displayName().split(" ")[0] +
          ", here’s your financial summary."
        }
      >
        <AddLink income />
        <AddLink />
      </PageTitle>
      <div className="period">
        <label>
          <CalendarDays />
          <select
            aria-label="Year"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setMonth("");
              reset();
            }}
          >
            <option value="">All years</option>
            {Array.from({ length: 22 }, (_, i) => Number(current) + 1 - i).map(
              (y) => (
                <option key={y}>{y}</option>
              ),
            )}
          </select>
        </label>
        <label>
          <select
            aria-label="Month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              reset();
            }}
          >
            <option value="">All months</option>
            {months.map((label, i) => (
              <option key={label} value={String(i + 1).padStart(2, "0")}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="scope">
          <AccountFilter value={account} onChange={setAccount} />
        </label>
        <details>
          <summary>{start || end ? "Custom dates" : "Filter dates"}</summary>
          <div className="range panel">
            <Field
              label="From"
              type="date"
              min={minDate}
              max={maxDate}
              value={start}
              onChange={(e) => {
                setMonth("");
                setStart(e.target.value);
              }}
            />
            <Field
              label="To"
              type="date"
              min={minDate}
              max={maxDate}
              value={end}
              onChange={(e) => {
                setMonth("");
                setEnd(e.target.value);
              }}
            />
            <button className="text-link" onClick={reset}>
              Reset dates
            </button>
            <button
              className="btn"
              onClick={(e) =>
                e.currentTarget.closest("details")?.removeAttribute("open")
              }
            >
              Done
            </button>
          </div>
        </details>
        {(start || end) && (
          <button className="text-link" onClick={reset}>
            {start || minDate || "First transaction"} –{" "}
            {end || maxDate || "Last transaction"} ×
          </button>
        )}
      </div>
      {start && end && start > end ? (
        <p role="alert">Choose an end date on or after the start date.</p>
      ) : expenses.isLoading || incomes.isLoading ? (
        <Loading />
      ) : expenses.isError || incomes.isError ? (
        <Empty title="Could not load your overview">
          <button
            className="text-link"
            onClick={() => {
              expenses.refetch();
              incomes.refetch();
            }}
          >
            Try again
          </button>
        </Empty>
      ) : (
        <>
          <div className="metrics">
            {[
              {
                label: "Net balance",
                value:
                  (Math.round(incoming * 100) - Math.round(outgoing * 100)) /
                  100,
                icon: Wallet,
                caption: "Income minus expenses",
              },
              {
                label: "Total income",
                value: incoming,
                icon: ArrowDownLeft,
                caption: earned.length + " incoming",
                to: "/list-all-incomes",
              },
              {
                label: "Total expenses",
                value: outgoing,
                icon: ArrowUpRight,
                caption: spent.length + " outgoing",
                to: "/list-all-expenses",
              },
            ].map(({ label, value, icon: Icon, caption, to }) => (
              <section className="panel metric" key={label}>
                <div className="split">
                  <span>{label}</span>
                  <span className="badge">
                    <Icon />
                  </span>
                </div>
                <strong>{money(value)}</strong>
                {to ? (
                  <Link to={to}>
                    {caption} <ArrowRight />
                  </Link>
                ) : (
                  <small>{caption}</small>
                )}
              </section>
            ))}
          </div>
          <BudgetSummary
            period={(year || current) + "-" + (month || today().slice(5, 7))}
            account={account}
          />
          {banks.isError ? (
            <Empty title="Could not load balances">
              <button className="text-link" onClick={() => banks.refetch()}>
                Try again
              </button>
            </Empty>
          ) : banks.data ? (
            <BalanceOverview
              banks={banks.data}
              expenses={periodExpenses}
              year={year}
              month={month}
              start={start}
              end={end}
            />
          ) : (
            <Loading />
          )}
          <Insights allYears={!year} expenses={spent} incomes={earned} />
          <section className="panel">
            <div className="split">
              <h2>Recent transactions</h2>
              <div className="actions">
                <Link className="text-link" to="/list-all-expenses">
                  Expenses <ArrowUpRight />
                </Link>
                <Link className="text-link" to="/list-all-incomes">
                  Income <ArrowUpRight />
                </Link>
              </div>
            </div>
            {trades.isError && (
              <button className="text-link" onClick={() => trades.refetch()}>
                Retry loading investment transactions
              </button>
            )}
            <Activity rows={latest} />
          </section>
        </>
      )}
    </>
  );
}
