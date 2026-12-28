import { IncomeSourceField } from "./IncomeSourceField";
import { AccountEditor, AccountOptions } from "./AccountEditor";
import { useInstitutions } from "../hooks/accounts";
import { FormEvent, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import { ArrowDownLeft, ArrowUpRight, Repeat2 } from "lucide-react";
import { useGetExpenseById } from "../hooks/expense/getExpenseHook";
import { useGetIncomeById } from "../hooks/income/getIncomeHook";
import {
  useAddExpense,
  useAddRecurringExpense,
} from "../hooks/expense/addExpenseHook";
import { useAddIncome } from "../hooks/income/addIncomeHook";
import { useUpdateExpenseById } from "../hooks/expense/updateExpenseHook";
import { useUpdateIncomeById } from "../hooks/income/updateIncomeHook";
import { ExpenseCategoryEnum } from "../enums/expenseCategoryEnum";
import { ExpenseFrequencyEnum } from "../enums/expenseFrequencyEnum";
import { Back, Field, labelOf, Loading, Empty, today } from "./ui";

export function TransactionForm({ income = false }: { income?: boolean }) {
  const { id } = useParams();
  const banks = useInstitutions();
  const [adding, setAdding] = useState(false);
  const [picked, pick] = useState<string>();
  const expenseData = useGetExpenseById(id, !!id && !income),
    incomeData = useGetIncomeById(id, !!id && income);
  const query = income ? incomeData : expenseData;
  const navigate = useNavigate();
  const add = useAddExpense(),
    earn = useAddIncome(),
    repeat = useAddRecurringExpense(),
    update = useUpdateExpenseById(),
    edit = useUpdateIncomeById();
  const [recurring, setRecurring] = useState(false);
  const [error, setError] = useState("");
  const busy = [add, earn, repeat, update, edit].some((m) => m.isPending);
  const type = income ? "income" : "expense",
    title = (id ? "Edit " : "Add ") + type;
  const back = income ? "/list-all-incomes" : "/list-all-expenses";
  const data = query.data?.data;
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
    const expense = { ...base, category: get("category") };
    setError("");
    try {
      if (income) {
        const entry = { ...base, sourceId: Number(get("sourceId")) || null };
        if (id) await edit.mutateAsync({ ...entry, id: Number(id) });
        else await earn.mutateAsync(entry);
      } else if (id) await update.mutateAsync({ ...expense, id: Number(id) });
      else if (recurring)
        await repeat.mutateAsync({ ...expense, frequency: get("frequency") });
      else await add.mutateAsync(expense);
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
        <form key={id || type} onSubmit={submit}>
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
                  defaultValue={expenseData.data?.data.category || ""}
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
              initial={incomeData.data?.data.sourceId}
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
