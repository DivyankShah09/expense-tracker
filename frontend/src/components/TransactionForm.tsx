import { BudgetPreview } from "../pages/budgets/BudgetSummary";
import { IncomeSourceField } from "./IncomeSourceField";
import { AccountEditor, AccountOptions } from "./AccountEditor";
import { useInstitutions } from "../hooks/accounts";
import { FormEvent, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import { ArrowDownLeft, ArrowUpRight, Repeat2 } from "lucide-react";
import { useTransaction, useSaveTransaction } from "../hooks/transactions";
import { ExpenseCategoryEnum } from "../enums/expenseCategoryEnum";
import { ExpenseFrequencyEnum } from "../enums/expenseFrequencyEnum";
import { Back, Field, labelOf, Loading, Empty, today } from "./ui";

export function TransactionForm({ income = false }: { income?: boolean }) {
  const { id } = useParams();
  const banks = useInstitutions();
  const [adding, setAdding] = useState(false);
  const [picked, pick] = useState<string>();
  const kind = income ? "incomes" : "expenses";
  const query = useTransaction(kind, id);
  const navigate = useNavigate();
  const save = useSaveTransaction(kind, id);
  const [recurring, setRecurring] = useState(false);
  const [error, setError] = useState("");
  const busy = save.isPending;
  const type = income ? "income" : "expense",
    title = (id ? "Edit " : "Add ") + type;
  const back = income ? "/list-all-incomes" : "/list-all-expenses";
  const data = query.data;
  const [preview, setPreview] = useState<{
    period: string;
    category: string;
    amount: number;
  }>();
  const original = data && "category" in data ? data : undefined;
  const budgetFields = preview ?? {
    period: (data?.date || today()).slice(0, 7),
    category: original?.category || "",
    amount: data?.amount || 0,
  };
  const selected = picked ?? String(data?.accountId ?? "");
  if (id && query.isLoading) return <Loading />;
  if (id && !data)
    return (
      <Empty title="Transaction unavailable">
        <Back to={back} label={"Back to " + type} />
      </Empty>
    );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const get = (k: string) => String(form.get(k) || "").trim();
    const base = {
      title: get("title"),
      description: get("description"),
      amount: Number(get("amount")),
      date: get("date"),
      accountId: selected ? Number(selected) : null,
    };
    const fields = income
      ? { ...base, sourceId: Number(get("sourceId")) || null }
      : {
          ...base,
          category: get("category"),
          ...(!id && recurring ? { frequency: get("frequency") } : {}),
        };
    setError("");
    try {
      await save.mutateAsync(fields);
      toast.success(
        recurring
          ? "Recurring expense scheduled"
          : id
            ? "Changes saved"
            : "Transaction added",
      );
      navigate(recurring ? "/recurring-expenses" : id ? back : "/dashboard");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="form-wrap">
      <Back
        to={id ? back : "/dashboard"}
        label={id ? "Back to transactions" : "Overview"}
      />
      <section className="panel editor">
        <div className="form-head">
          <span className={"badge " + (income ? "" : "tint1")}>
            {income ? <ArrowDownLeft /> : <ArrowUpRight />}
          </span>
          <h1>{title}</h1>
        </div>
        <form
          key={id || type}
          onSubmit={submit}
          onChange={(e) => {
            if (
              income ||
              !["category", "date", "amount"].includes(
                (e.target as HTMLInputElement).name,
              )
            )
              return;
            const fields = new FormData(e.currentTarget);
            setPreview({
              period: String(fields.get("date")).slice(0, 7),
              category: String(fields.get("category")),
              amount: Number(fields.get("amount")),
            });
          }}
        >
          <label className="amount">
            Amount
            <span>
              <b>$</b>
              <input
                required
                type="number"
                name="amount"
                min="0.01"
                max="999999999999.99"
                step="0.01"
                inputMode="decimal"
                placeholder="0.00"
                defaultValue={data?.amount}
              />
            </span>
          </label>
          <Field
            name="title"
            label="Title"
            placeholder={income ? "e.g. Salary" : "e.g. Weekly groceries"}
            defaultValue={data?.title}
            maxLength={100}
            required
          />
          <div className={income ? "" : "pair"}>
            <Field
              name="date"
              label="Date"
              type="date"
              defaultValue={data?.date || today()}
              required
            />
            {!income && (
              <label>
                Category
                <select
                  name="category"
                  defaultValue={data && "category" in data ? data.category : ""}
                  required
                >
                  <option value="" disabled>
                    Select category
                  </option>
                  {Object.values(ExpenseCategoryEnum).map((v) => (
                    <option value={v} key={v}>
                      {labelOf(v)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {income && (
            <IncomeSourceField
              key={id}
              initial={data && "sourceId" in data ? data.sourceId : undefined}
            />
          )}
          <div className="account-field">
            <div>
              <label htmlFor="account">Financial account (optional)</label>
              <button
                type="button"
                className="text-link"
                onClick={() => setAdding(true)}
              >
                + Add account
              </button>
            </div>
            <select
              id="account"
              value={selected}
              onChange={(e) => pick(e.target.value)}
              disabled={banks.isPending || banks.isError}
            >
              <option value="">
                {banks.isPending
                  ? "Loading accounts…"
                  : banks.isError
                    ? "Accounts unavailable"
                    : "Unassigned"}
              </option>
              <AccountOptions institutions={banks.data || []} />
            </select>
            {banks.isError && (
              <button
                type="button"
                className="text-link"
                onClick={() => banks.refetch()}
              >
                Retry loading accounts
              </button>
            )}
          </div>
          {!income && !recurring && (
            <>
              <BudgetPreview {...budgetFields} original={original} />
              {selected && (
                <BudgetPreview
                  {...budgetFields}
                  original={original}
                  account={selected}
                />
              )}
            </>
          )}
          <label>
            Description
            <textarea
              required
              name="description"
              maxLength={500}
              defaultValue={data?.description}
              placeholder="Add a short description"
              rows={3}
            />
          </label>
          {!income && !id && (
            <>
              <label className="switch">
                <Repeat2 />
                Recurring expense
                <input
                  type="checkbox"
                  checked={recurring}
                  onChange={(e) => setRecurring(e.target.checked)}
                />
              </label>
              {recurring && (
                <label>
                  Frequency
                  <select name="frequency" defaultValue="monthly">
                    {Object.values(ExpenseFrequencyEnum).map((v) => (
                      <option key={v} value={v}>
                        {labelOf(v)}
                      </option>
                    ))}
                  </select>
                  <small>
                    Past dates also create expenses for missed occurrences.
                  </small>
                </label>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <Link className="btn outline" to={id ? back : "/dashboard"}>
              Cancel
            </Link>
            <button className="btn" disabled={busy}>
              {busy ? "Saving…" : id ? "Save changes" : title}
            </button>
          </div>
        </form>
      </section>
      {adding && (
        <AccountEditor
          target={{ kind: "account" }}
          onClose={() => setAdding(false)}
          onSave={(key) => {
            setAdding(false);
            if (key) pick(String(key));
          }}
        />
      )}
    </div>
  );
}
