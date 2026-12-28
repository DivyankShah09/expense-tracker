import { AccountEditor } from "../../components/AccountEditor";
import { useInstitutions } from "../../hooks/accounts";
import { useState, FormEvent, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { toast } from "react-toastify";
import {
  currentUser,
  getRequest,
  postRequest,
  patchRequest,
  deleteRequest,
} from "../../utils/api";
import { SavedChoice } from "../../components/IncomeSourceField";
import { Field, PageTitle, Loading, Confirm, today } from "../../components/ui";
import { conversion } from "./rate";
import { Report } from "./Report";
import "./transfers.css";

type Country = {
  code: string;
  name: string;
  currencies: { currency: string; digits: number }[];
};
type Side = { country: string; currency: string; amount: string };
export type Transfer = {
  id: number;
  date: string;
  originCountry: string;
  recipientCountry: string;
  originCurrency: string;
  recipientCurrency: string;
  originAmount: string;
  recipientAmount: string;
  rate: string;
  institutionId?: number | null;
  institutionName?: string | null;
  reasonId: number | null;
  reason: string | null;
};
const path = "/transfers";
function useList<T>(url: string) {
  return useQuery({
    queryKey: [url, currentUser()],
    queryFn: async () => (await getRequest<{ data: T[] }>(url)).data.data,
  });
}

function Amount({
  label,
  value,
  change,
  countries,
  other,
}: {
  label: string;
  value: Side;
  change: (s: Side) => void;
  countries: Country[];
  other: string;
}) {
  const choices =
    countries.find((c) => c.code === value.country)?.currencies || [];
  const digits =
    choices.find((c) => c.currency === value.currency)?.digits ?? 2;
  return (
    <div className="fx-side">
      <label>
        {label} country
        <select
          required
          value={value.country}
          onChange={(e) => {
            const country = e.target.value;
            change({
              ...value,
              country,
              currency:
                countries.find((c) => c.code === country)?.currencies[0]
                  .currency || "",
            });
          }}
        >
          <option value="" disabled>
            Select country
          </option>
          {countries.map((c) => (
            <option key={c.code} value={c.code} disabled={c.code === other}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      {choices.length > 1 && (
        <label>
          {label} currency
          <select
            value={value.currency}
            onChange={(e) => change({ ...value, currency: e.target.value })}
          >
            {choices.map((c) => (
              <option key={c.currency}>{c.currency}</option>
            ))}
          </select>
        </label>
      )}
      <Field
        label={
          (label === "Origin" ? "Amount sent" : "Amount received") +
          (value.currency ? " (" + value.currency + ")" : "")
        }
        required
        inputMode="decimal"
        placeholder="0.00"
        maxLength={17}
        pattern={
          digits ? "[0-9]{1,12}([.][0-9]{1," + digits + "})?" : "[0-9]{1,12}"
        }
        title={"Up to " + digits + " decimal places"}
        value={value.amount}
        onChange={(e) => change({ ...value, amount: e.target.value })}
      />
    </div>
  );
}

function Editor({
  countries,
  row,
  done,
}: {
  countries: Country[];
  row?: Transfer;
  done: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const banks = useInstitutions();
  const [bank, setBank] = useState(String(row?.institutionId ?? ""));
  const [adding, setAdding] = useState(false);
  const [from, setFrom] = useState({
    country: row?.originCountry || "CA",
    currency: row?.originCurrency || "CAD",
    amount: row?.originAmount || "",
  });
  const [to, setTo] = useState({
    country: row?.recipientCountry || "",
    currency: row?.recipientCurrency || "",
    amount: row?.recipientAmount || "",
  });
  const rate = conversion(from.amount, to.amount);
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const body = {
        date: form.get("date"),
        originCountry: from.country,
        originCurrency: from.currency,
        originAmount: from.amount,
        recipientCountry: to.country,
        recipientCurrency: to.currency,
        recipientAmount: to.amount,
        institutionId: Number(form.get("institutionId")),
        reasonId: Number(form.get("reasonId")) || null,
      };
      if (row) await patchRequest(path + "/" + row.id, body);
      else await postRequest(path, body);
    },
    onSuccess: () => {
      done();
      toast.success("Transfer saved");
    },
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!save.isPending && rate) save.mutate(new FormData(e.currentTarget));
  }
  return (
    <dialog
      ref={ref}
      className="fx-modal"
      aria-labelledby="fx-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!save.isPending) done();
      }}
    >
      <form className="fx-editor" onSubmit={submit}>
        <div className="split">
          <h2 id="fx-heading">{row ? "Edit transfer" : "Add transfer"}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Close"
            disabled={save.isPending}
            onClick={done}
          >
            <X />
          </button>
        </div>
        <Field
          label="Date"
          name="date"
          type="date"
          required
          defaultValue={row?.date || today()}
        />
        <div className="fx-pair">
          <Amount
            label="Origin"
            value={from}
            change={setFrom}
            countries={countries}
            other={to.country}
          />
          <Amount
            label="Recipient"
            value={to}
            change={setTo}
            countries={countries}
            other={from.country}
          />
        </div>
        <div className="fx-rate">
          <span>Conversion rate</span>
          <output aria-live="polite">
            {rate && to.currency
              ? "1 " + from.currency + " = " + rate + " " + to.currency
              : "Received ÷ sent"}
          </output>
        </div>
        <div className="account-field">
          <div>
            <label htmlFor="institutionId">Financial institution</label>
            <button
              type="button"
              className="text-link"
              onClick={() => setAdding(true)}
            >
              + Add institution
            </button>
          </div>
          <select
            id="institutionId"
            name="institutionId"
            required
            value={bank}
            onChange={(e) => setBank(e.target.value)}
          >
            <option value="" disabled>
              {banks.isLoading
                ? "Loading institutions…"
                : "Select an institution"}
            </option>
            {banks.data?.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
          {banks.isError && (
            <button
              type="button"
              className="text-link"
              onClick={() => banks.refetch()}
            >
              Retry loading institutions
            </button>
          )}
        </div>
        <SavedChoice reason initial={row?.reasonId} />
        {from.amount && to.amount && !rate && (
          <span role="alert">Enter two positive amounts.</span>
        )}
        {save.isError && <span role="alert">{save.error.message}</span>}
        <div className="actions">
          <button
            type="button"
            className="btn outline"
            disabled={save.isPending}
            onClick={done}
          >
            Cancel
          </button>

          <button className="btn" disabled={save.isPending}>
            {save.isPending
              ? "Saving…"
              : row
                ? "Save changes"
                : "Save transfer"}
          </button>
        </div>
      </form>
      {adding && (
        <AccountEditor
          target={{ kind: "institution" }}
          onClose={() => setAdding(false)}
          onSave={(id) => {
            if (id) setBank(String(id));
            setAdding(false);
          }}
        />
      )}
    </dialog>
  );
}

export default function Transfers() {
  const options = useList<Country>(path + "/countries"),
    history = useList<Transfer>(path);
  const [editing, edit] = useState<Transfer | "new">(),
    [selected, select] = useState<Transfer>();
  const remove = useMutation({
    mutationFn: (id: number) => deleteRequest(path + "/" + id),
    onSuccess: () => {
      select(undefined);
      toast.success("Transfer deleted");
    },
    onError: (e) => {
      select(undefined);
      toast.error(e.message);
    },
  });
  const names = new Map(options.data?.map((c) => [c.code, c.name]));
  return (
    <>
      <PageTitle
        title="Foreign transfers"
        subtitle="Track what you sent abroad and how your exchange rates changed."
      >
        <button
          className="btn"
          disabled={!options.data}
          onClick={() => edit("new")}
        >
          <Plus />
          Add transfer
        </button>
      </PageTitle>
      {editing && options.data && (
        <Editor
          countries={options.data}
          row={editing === "new" ? undefined : editing}
          done={() => edit(undefined)}
        />
      )}
      {history.isError || options.isError ? (
        <button
          className="text-link"
          onClick={() => {
            options.refetch();
            history.refetch();
          }}
        >
          Retry loading transfers
        </button>
      ) : history.data && options.data ? (
        <Report
          rows={history.data}
          name={(code) => names.get(code) || code}
          edit={edit}
          remove={select}
        />
      ) : (
        <Loading />
      )}
      {selected && (
        <Confirm
          title="Delete transfer?"
          detail={
            selected.date +
            " · " +
            selected.originAmount +
            " " +
            selected.originCurrency +
            " → " +
            selected.recipientAmount +
            " " +
            selected.recipientCurrency
          }
          busy={remove.isPending}
          onClose={() => select(undefined)}
          onConfirm={() => remove.mutate(selected.id)}
        />
      )}
    </>
  );
}
