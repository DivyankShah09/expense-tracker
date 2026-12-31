import { TradeRow } from "./TradeRow";
import type { AccountTrade } from "../hooks/transactions";
import { accountMatcher } from "../hooks/accounts";
import { AccountFilter } from "./AccountEditor";
import { useInstitutions, accountNames } from "../hooks/accounts";
import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import {
  Pencil,
  Trash2,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Income } from "../interfaces/Income";
import { useTransactions, useDeleteTransaction } from "../hooks/transactions";

import { toast } from "react-toastify";
import { ExpenseCategoryEnum } from "../enums/expenseCategoryEnum";
import {
  CategoryIcon,
  Confirm,
  Empty,
  Field,
  Loading,
  PageTitle,
  AddLink,
  dateLabel,
  money,
  labelOf,
} from "./ui";

export type Entry = Income & { category?: string };
export const total = (rows: Entry[]) =>
  rows.reduce((sum, row) => sum + Math.round(row.amount * 100), 0) / 100;
export function Activity({
  rows,
  empty = "No transactions yet",
}: {
  rows: (Entry | AccountTrade)[];
  empty?: string;
}) {
  const names = accountNames(useInstitutions().data);
  const [selected, select] = useState<Entry>();
  const deletion = useDeleteTransaction();
  async function remove() {
    if (!selected?.id) return;
    try {
      await deletion.mutateAsync({
        kind: selected.category ? "expenses" : "incomes",
        id: selected.id,
      });
      toast.success("Transaction deleted");
      select(undefined);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }
  if (!rows.length) return <Empty title={empty} />;
  return (
    <div className="rows">
      {rows.map((row) =>
        "asset" in row ? (
          <TradeRow
            key={"trade" + row.id}
            trade={row}
            account={names.get(row.accountId)}
            overview
          />
        ) : (
          <div
            className="transaction"
            key={(row.category ? "e" : "i") + row.id}
          >
            <CategoryIcon name={row.category} />
            <div className="row-name">
              <strong>{row.title}</strong>
              <small>
                {row.sourceName && row.sourceName + " · "}
                {row.description}
              </small>
              {row.accountId && (
                <small
                  className="source-account"
                  title={names.get(row.accountId)}
                >
                  {names.get(row.accountId)}
                </small>
              )}
            </div>
            <span className="row-cat">
              {row.category ? labelOf(row.category) : "Income"}
            </span>
            <time>{dateLabel(row.date)}</time>
            <strong className={"row-price " + (row.category ? "" : "positive")}>
              {row.category ? "−" : "+"}
              {money(row.amount)}
            </strong>
            <div className="row-actions">
              <Link
                className="icon"
                aria-label={"Edit " + row.title}
                to={
                  "/edit-" +
                  (row.category ? "expense" : "income") +
                  "/" +
                  row.id
                }
              >
                <Pencil />
              </Link>
              <button
                className="icon trash"
                aria-label={"Delete " + row.title}
                onClick={() => select(row)}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ),
      )}
      {selected && (
        <Confirm
          title="Delete transaction?"
          detail={
            "This will permanently delete “" +
            selected.title +
            "” (" +
            money(selected.amount) +
            ")."
          }
          onClose={() => select(undefined)}
          onConfirm={remove}
          busy={deletion.isPending}
        />
      )}
    </div>
  );
}
const IncomeChart = lazy(() => import("../pages/income/IncomeChart"));

export function History({ income = false }: { income?: boolean }) {
  const banks = useInstitutions();
  const [account, setAccount] = useState("");
  const [search, setSearch] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [category, setCategory] = useState(""),
    [max, setMax] = useState(""),
    [page, setPage] = useState(0);
  const query = useTransactions(income ? "incomes" : "expenses");
  const entries: Entry[] = query.data || [];
  const matchesAccount = accountMatcher(banks.data || [], account);
  const term = search.trim().toLowerCase();
  const filtered = entries.filter(
    (r) =>
      matchesAccount(r.accountId) &&
      (!category || r.category === category) &&
      (!start || r.date >= start) &&
      (!end || r.date <= end) &&
      (!max || r.amount <= Number(max)) &&
      (r.title + " " + r.description + " " + (r.sourceName || ""))
        .toLowerCase()
        .includes(term),
  );
  const last = Math.max(0, Math.ceil(filtered.length / 12) - 1),
    index = Math.min(page, last);
  return (
    <>
      <PageTitle
        title={income ? "Income" : "Expenses"}
        subtitle={
          income ? "Review money coming in." : "Explore your spending history."
        }
      >
        <AddLink income={income} />
      </PageTitle>
      {income && filtered.length > 0 && (
        <Suspense fallback={<Loading />}>
          <IncomeChart entries={filtered} />
        </Suspense>
      )}
      <section className="panel">
        <div className="split">
          <h2>
            {filtered.length}{" "}
            {filtered.length === 1 ? "transaction" : "transactions"}
          </h2>
          <strong className="sum">{money(total(filtered))}</strong>
        </div>
        <div className="filters" onChange={() => setPage(0)}>
          <label className="search">
            Search
            <span className="control">
              <Search />
              <input
                placeholder={
                  income
                    ? "Title, description or source"
                    : "Title or description"
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </span>
          </label>
          <label>
            Account
            <AccountFilter value={account} onChange={setAccount} />
          </label>
          {!income && (
            <label>
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">All categories</option>
                {Object.values(ExpenseCategoryEnum).map((c) => (
                  <option value={c} key={c}>
                    {labelOf(c)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Field
            label="Max amount"
            type="number"
            min="0"
            step=".01"
            placeholder="No limit"
            value={max}
            onChange={(e) => setMax(e.target.value)}
          />
          <Field
            label="From"
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
          <Field
            label="To"
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
          <button
            className="text-link"
            onClick={() => {
              setSearch("");
              setStart("");
              setEnd("");
              setMax("");
              setAccount("");
              setCategory("");
              setPage(0);
            }}
          >
            Reset
          </button>
        </div>
        {start && end && start > end ? (
          <p role="alert">Choose an end date on or after the start date.</p>
        ) : query.isLoading ? (
          <Loading />
        ) : query.isError ? (
          <Empty title="Could not load transactions" />
        ) : (
          <Activity
            rows={filtered.slice(index * 12, index * 12 + 12)}
            empty={
              entries.length
                ? "No matches. Try different filters."
                : "No transactions yet"
            }
          />
        )}
        {last > 0 && (
          <div className="pager">
            <button
              className="icon"
              aria-label="Previous page"
              disabled={!index}
              onClick={() => setPage(index - 1)}
            >
              <ChevronLeft />
            </button>
            Page {index + 1} of {last + 1}
            <button
              className="icon"
              aria-label="Next page"
              disabled={last === index}
              onClick={() => setPage(index + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </section>
    </>
  );
}
