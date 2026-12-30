import { useRef, useEffect, useState } from "react";
import { X } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  currentUser,
  getRequest,
  postRequest,
  patchRequest,
  deleteRequest,
} from "../../utils/api";
import { Budget, params, Plan, limit } from "../../hooks/budgets";
import { ExpenseCategoryEnum } from "../../enums/expenseCategoryEnum";
import { labelOf, money, Loading } from "../../components/ui";
import type { Expense } from "../../interfaces/Expense";
import { monthName } from "./BudgetSummary";

export type Action =
  { type: "create" } | { type: "edit" | "delete" | "details"; budget: Budget };
type Props = {
  action: Action;
  period: string;
  account: string;
  plan: Plan;
  close: () => void;
};
function Details({
  period,
  account,
  budget,
}: {
  period: string;
  account: string;
  budget: Budget;
}) {
  const q = useQuery({
    queryKey: ["budget-expenses", currentUser(), period],
    queryFn: async () => {
      const last = new Date(Date.UTC(+period.slice(0, 4), +period.slice(5), 0))
        .toISOString()
        .slice(0, 10);
      return (
        await getRequest<{ data: Expense[] }>(
          "/expenses?startDate=" + period + "-01&endDate=" + last,
        )
      ).data.data;
    },
  });
  if (q.isLoading) return <Loading />;
  if (!q.data) return <p>Could not load expenses.</p>;
  const rows = q.data.filter(
    (e) =>
      (!account || String(e.accountId) === account) &&
      (!budget.category || e.category === budget.category),
  );
  return (
    <>
      {!rows.length && <p>No posted expenses yet.</p>}
      {rows.map((e) => (
        <div className="split budget-line" key={e.id}>
          <div>
            {e.title}
            <small>{e.date}</small>
          </div>
          <strong>{money(e.amount)}</strong>
        </div>
      ))}
    </>
  );
}
export default function BudgetDialog({
  action,
  period,
  account,
  plan,
  close,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const b = action.type === "create" ? undefined : action.budget;
  const deleting = action.type === "delete";
  const taken = (key: string | null) =>
    plan.budgets.some((x) => x.category === key);
  const categories = Object.values(ExpenseCategoryEnum).filter(
    (c) => !taken(c),
  );
  const [category, setCategory] = useState(
    b ? b.category || "" : taken(null) ? categories[0] : "",
  );
  const [amount, setAmount] = useState(b?.amount.toString() || "");
  const overall = plan.budgets.find((x) => !x.category);
  const allocated = plan.budgets.reduce(
    (n, x) =>
      n + (x.category && x.id !== b?.id ? Math.round(limit(x) * 100) : 0),
    0,
  );
  const [rollover, setRollover] = useState(b?.rollover ?? false);
  const proposed =
    Math.round(Number(amount) * 100) +
    (rollover ? Math.round((b?.carried ?? 0) * 100) : 0);
  const exceeds = category
    ? overall && allocated + proposed > Math.round(limit(overall) * 100)
    : allocated > proposed;
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const query = params(period, account);
      const repeating = form.get("repeat") === "yes";
      if (deleting)
        return deleteRequest(
          "/budgets/" + b!.id + query + "&future=" + repeating,
        );
      const settings = {
        amount: Number(amount),
        threshold: Number(form.get("threshold")),
        notes: form.get("notes"),
        rollover: form.has("rollover"),
        repeating,
      };
      return b
        ? patchRequest("/budgets/" + b.id + query, settings)
        : postRequest("/budgets" + query, {
            ...settings,
            category: category || null,
          });
    },
    onSuccess: () => {
      toast.success(deleting ? "Budget removed" : "Budget saved");
      close();
    },
  });
  const title =
    action.type === "details"
      ? (category ? labelOf(category) : "Overall") + " expenses"
      : deleting
        ? "Delete budget?"
        : b
          ? "Edit budget"
          : "Create budget";
  return (
    <dialog className="budget-modal" ref={ref} onCancel={close}>
      <div className="split">
        <h2>{title}</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X size={19} />
        </button>
      </div>
      <p>
        {monthName(period)} · {account ? "Selected account" : "All accounts"}
      </p>
      {action.type === "details" ? (
        <Details period={period} account={account} budget={action.budget} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(new FormData(e.currentTarget));
          }}
        >
          {deleting ? (
            <div>
              Remove the {category ? labelOf(category) : "overall"} limit? Your
              expenses will be kept.
            </div>
          ) : (
            <>
              <label>
                Budget for
                <select
                  disabled={!!b}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {b ? (
                    <option value={category}>
                      {category ? labelOf(category) : "Overall spending"}
                    </option>
                  ) : (
                    <>
                      {!taken(null) && (
                        <option value="">Overall spending</option>
                      )}
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {labelOf(c)}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </label>
              <div className="pair">
                <label>
                  Limit (CAD)
                  <input
                    required
                    type="number"
                    min=".01"
                    max="999999999999.99"
                    step=".01"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label>
                  Alert at (%)
                  <input
                    type="number"
                    name="threshold"
                    required
                    min="1"
                    max="100"
                    defaultValue={b?.threshold ?? 80}
                  />
                </label>
              </div>
              {!!amount && exceeds && (
                <small className="budget-red">
                  Category limits exceed your overall budget.
                </small>
              )}
              <label>
                Notes (optional)
                <input name="notes" maxLength={250} defaultValue={b?.notes} />
              </label>
              <label className="switch">
                Carry unused funds forward
                <input
                  type="checkbox"
                  name="rollover"
                  checked={rollover}
                  onChange={(e) => setRollover(e.target.checked)}
                />
              </label>
            </>
          )}
          <label>
            {b ? "Apply to" : "Repeat"}
            <select name="repeat">
              <option value="no">This month only</option>
              <option value="yes">
                {b ? "This and future months" : "Every month"}
              </option>
            </select>
          </label>
          {save.isError && <span role="alert">{save.error.message}</span>}
          <div className="actions">
            <button type="button" className="btn outline" onClick={close}>
              Cancel
            </button>
            <button
              className={"btn" + (deleting ? " danger" : "")}
              disabled={save.isPending}
            >
              {deleting ? "Delete budget" : "Save budget"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
