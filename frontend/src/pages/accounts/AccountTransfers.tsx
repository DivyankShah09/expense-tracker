import { TradeRow } from "../../components/TradeRow";
import { useAccountTrades } from "../../hooks/transactions";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownLeft,
  Banknote,
  CreditCard,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import { Institution, accountNames } from "../../hooks/accounts";
import { AccountOptions } from "../../components/AccountEditor";
import {
  Confirm,
  Field,
  Loading,
  dateLabel,
  money,
  today,
} from "../../components/ui";
import {
  currentUser,
  getRequest,
  postRequest,
  patchRequest,
  deleteRequest,
} from "../../utils/api";

const path = "/account-transfers";
const types = {
  internal: { label: "Between my accounts", icon: ArrowLeftRight },
  sent: { label: "Sent to someone", icon: ArrowUpRight },
  received: { label: "Received from someone", icon: ArrowDownLeft },
  payment: { label: "Credit card payment", icon: CreditCard },
  atm: { label: "ATM deposit", icon: Banknote },
};
type Kind = keyof typeof types;
type Transfer = {
  id: number;
  kind: Kind;
  amount: number;
  date: string;
  fromAccountId: number | null;
  toAccountId: number | null;
  party: string | null;
  note: string;
};
type Props = { banks: Institution[]; close: () => void };

function Editor({
  banks,
  close,
  row,
  cardId,
}: { row?: Transfer; cardId?: number } & Props) {
  const eligible = banks.map((b) => ({
    ...b,
    accounts: b.accounts.filter((a) => a.type !== "Credit card"),
  }));
  const cards = banks.map((b) => ({
    ...b,
    accounts: b.accounts.filter((a) => a.type === "Credit card"),
  }));
  const payment = cardId != null || row?.kind === "payment";
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const canMove = eligible.reduce((n, b) => n + b.accounts.length, 0) > 1;
  const [kind, choose] = useState<Kind>(
    payment ? "payment" : (row?.kind ?? (canMove ? "internal" : "sent")),
  );
  const [from, setFrom] = useState(String(row?.fromAccountId ?? ""));
  const [to, setTo] = useState(String(cardId ?? row?.toAccountId ?? ""));
  const card = cards
    .flatMap((b) => b.accounts)
    .find((a) => a.id === Number(to));
  const outgoing = payment || kind === "sent" || kind === "internal";
  const incoming = kind !== "sent";
  const same = kind === "internal" && !!from && from === to;
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const input = {
        kind,
        date: form.get("date"),
        amount: Number(form.get("amount")),
        fromAccountId: outgoing ? Number(from) : null,
        toAccountId: incoming ? Number(to) : null,
        party: form.get("party"),
        note: form.get("note"),
      };
      if (row) await patchRequest(path + "/" + row.id, input);
      else await postRequest(path, input);
    },
    onSuccess: () => {
      close();
      toast.success(payment ? "Payment recorded" : "Transfer recorded");
    },
  });
  return (
    <dialog
      className="account-editor movement-dialog"
      aria-labelledby="movement-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!save.isPending) close();
      }}
    >
      <div className="split">
        <h2 id="movement-title">
          {payment
            ? row
              ? "Edit card payment"
              : "Pay credit card"
            : row
              ? "Edit transfer"
              : "Record transfer"}
        </h2>
        <button
          className="icon"
          aria-label="Close"
          disabled={save.isPending}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!same && !save.isPending)
            save.mutate(new FormData(e.currentTarget));
        }}
      >
        {!payment && (
          <label>
            Transfer type
            <select
              value={kind}
              onChange={(e) => choose(e.target.value as Kind)}
            >
              <optgroup label="Internal">
                <option value="internal" disabled={!canMove}>
                  Between my accounts
                </option>
              </optgroup>
              <optgroup label="External">
                {(["sent", "received", "atm"] as const).map((k) => (
                  <option key={k} value={k}>
                    {types[k].label}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
        )}
        {!payment && !canMove && (
          <small>Add a second account to record internal transfers.</small>
        )}
        <div className="movement-fields">
          <Field
            type="date"
            label="Date"
            name="date"
            required
            defaultValue={row?.date || today()}
          />
          <Field
            type="number"
            name="amount"
            label="Amount (CAD)"
            placeholder="0.00"
            min="0.01"
            max="999999999999.99"
            step="0.01"
            required
            defaultValue={row?.amount}
          />
        </div>
        {outgoing && (
          <label>
            From account
            <select
              required
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            >
              <option value="">Select account</option>
              <AccountOptions institutions={eligible} />
            </select>
          </label>
        )}
        {(kind === "sent" || kind === "received") && (
          <Field
            name="party"
            label={kind === "sent" ? "Recipient name" : "Sender name"}
            required
            maxLength={100}
            pattern=".*\S.*"
            defaultValue={row?.party || ""}
          />
        )}
        {incoming && (
          <label>
            {payment ? "Credit card" : "To account"}
            <select required value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">
                {payment ? "Select card" : "Select account"}
              </option>
              <AccountOptions institutions={payment ? cards : eligible} />
            </select>
          </label>
        )}
        {payment && card && (
          <small>
            {card.balance < 0 ? "Credit balance" : "Amount owed"} ·{" "}
            {money(Math.abs(card.balance))}
          </small>
        )}
        {same && <span role="alert">Select two different accounts.</span>}
        <Field
          name="note"
          label="Note (optional)"
          maxLength={500}
          defaultValue={row?.note}
        />
        <small>
          This updates your records only. No money is sent. Transfers are
          excluded from income and spending reports.
        </small>
        {save.isError && <span role="alert">{save.error.message}</span>}
        <div className="actions">
          <button
            type="button"
            className="btn outline"
            onClick={close}
            disabled={save.isPending}
          >
            Cancel
          </button>
          <button className="btn" disabled={same || save.isPending}>
            {save.isPending
              ? "Saving…"
              : row
                ? "Save changes"
                : payment
                  ? "Record payment"
                  : "Save transfer"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function AccountTransfers({
  banks,
  adding,
  close,
}: Props & { adding?: "transfer" | number }) {
  const [editing, edit] = useState<Transfer>(),
    [selected, select] = useState<Transfer>();
  const [account, filter] = useState(""),
    [kind, choose] = useState(""),
    [page, go] = useState(0);
  const names = accountNames(banks);
  const trades = useAccountTrades();
  const history = useQuery({
    queryKey: [path, currentUser()],
    queryFn: async () =>
      (await getRequest<{ data: Transfer[] }>(path)).data.data,
  });
  const remove = useMutation({
    mutationFn: (id: number) => deleteRequest(path + "/" + id),
    onSuccess: () => {
      select(undefined);
      toast.success("Transfer reversed");
    },
    onError: (e) => {
      select(undefined);
      toast.error(e.message);
    },
  });
  const rows = [...(history.data || []), ...(trades.data || [])]
    .filter(
      (t) =>
        (!kind || kind === t.kind) &&
        (!account ||
          !names.has(+account) ||
          ("asset" in t
            ? t.accountId === +account
            : [t.fromAccountId, t.toAccountId].includes(+account))),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const last = Math.max(0, Math.ceil(rows.length / 10) - 1),
    index = Math.min(page, last);
  const route = (t: Transfer) => {
    const label = (id: number) => names.get(id) ?? "Account";
    return (
      (t.fromAccountId ? label(t.fromAccountId) : t.party || "ATM") +
      " → " +
      (t.toAccountId ? label(t.toAccountId) : t.party)
    );
  };
  return (
    <section className="panel movements">
      <div className="split">
        <h2>Account transactions</h2>
        <small>{rows.length} records</small>
      </div>
      <div className="movement-fields">
        <label>
          Account
          <select
            value={names.has(+account) ? account : ""}
            onChange={(e) => {
              filter(e.target.value);
              go(0);
            }}
          >
            <option value="">All accounts</option>
            <AccountOptions institutions={banks} />
          </select>
        </label>
        <label>
          Type
          <select
            value={kind}
            onChange={(e) => {
              choose(e.target.value);
              go(0);
            }}
          >
            <option value="">All transactions</option>
            <option value="purchase">Investment purchases</option>
            <option value="sale">Investment sales</option>
            {Object.entries(types).map(([key, t]) => (
              <option key={key} value={key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {trades.isError && (
        <button className="text-link" onClick={() => trades.refetch()}>
          Retry loading investment transactions
        </button>
      )}
      {history.isLoading || trades.isLoading ? (
        <Loading />
      ) : history.isError ? (
        <button className="text-link" onClick={() => history.refetch()}>
          Retry loading transfers
        </button>
      ) : !rows.length ? (
        <p>
          {history.data?.length || trades.data?.length
            ? "No matching transactions"
            : "No account transactions yet"}
        </p>
      ) : (
        rows.slice(index * 10, index * 10 + 10).map((t) => {
          if ("asset" in t)
            return (
              <TradeRow
                key={"trade" + t.id}
                trade={t}
                account={names.get(t.accountId)}
              />
            );
          const Icon = types[t.kind].icon;
          return (
            <article key={t.id} className="movement">
              <span className="badge">
                <Icon />
              </span>
              <div>
                <small>
                  {dateLabel(t.date)} · {types[t.kind].label}
                </small>
                <strong>{route(t)}</strong>
                {t.note && <small>{t.note}</small>}
              </div>
              <strong>
                {t.kind === "internal" || t.kind === "payment"
                  ? ""
                  : t.kind === "sent"
                    ? "−"
                    : "+"}
                {money(t.amount)}
              </strong>
              <div className="row-actions">
                <button
                  className="icon"
                  aria-label={"Edit transfer " + t.date}
                  onClick={() => edit(t)}
                >
                  <Pencil />
                </button>
                <button
                  className="icon trash"
                  aria-label={"Delete transfer " + t.date}
                  onClick={() => select(t)}
                >
                  <Trash2 />
                </button>
              </div>
            </article>
          );
        })
      )}
      {last > 0 && (
        <div className="pager">
          <button
            className="text-link"
            disabled={!index}
            onClick={() => go(index - 1)}
          >
            Previous
          </button>
          Page {index + 1} of {last + 1}
          <button
            className="text-link"
            disabled={index === last}
            onClick={() => go(index + 1)}
          >
            Next
          </button>
        </div>
      )}
      {(adding || editing) && (
        <Editor
          banks={banks}
          row={editing}
          cardId={typeof adding === "number" ? adding : undefined}
          close={() => {
            edit(undefined);
            close();
          }}
        />
      )}
      {selected && (
        <Confirm
          title={
            selected.kind === "payment" ? "Delete payment?" : "Delete transfer?"
          }
          detail={
            money(selected.amount) +
            " · " +
            route(selected) +
            ". This reverses the balance changes in your records."
          }
          busy={remove.isPending}
          onClose={() => select(undefined)}
          onConfirm={() => remove.mutate(selected.id)}
        />
      )}
    </section>
  );
}
