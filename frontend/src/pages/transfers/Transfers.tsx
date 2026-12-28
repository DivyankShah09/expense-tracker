import { useState, FormEvent } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ArrowRight, Pencil, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import {
  currentUser,
  getRequest,
  postRequest,
  patchRequest,
  deleteRequest,
} from "../../utils/api";
import { SavedChoice } from "../../components/IncomeSourceField";
import {
  Field,
  PageTitle,
  Loading,
  Empty,
  Confirm,
  today,
} from "../../components/ui";
import { conversion } from "./rate";
import "./transfers.css";

type Country = {
  code: string;
  name: string;
  currencies: { currency: string; digits: number }[];
};
type Side = { country: string; currency: string; amount: string };
type Transfer = {
  id: number;
  date: string;
  originCountry: string;
  recipientCountry: string;
  originCurrency: string;
  recipientCurrency: string;
  originAmount: string;
  recipientAmount: string;
  rate: string;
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
    <form className="panel fx-editor" onSubmit={submit}>
      <h2>{row ? "Edit transfer" : "New transfer"}</h2>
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
      <SavedChoice reason initial={row?.reasonId} />
      {from.amount && to.amount && !rate && (
        <span role="alert">Enter two positive amounts.</span>
      )}
      {save.isError && <span role="alert">{save.error.message}</span>}
      <div className="actions">
        {row && (
          <button
            type="button"
            className="btn outline"
            disabled={save.isPending}
            onClick={done}
          >
            Cancel
          </button>
        )}
        <button className="btn" disabled={save.isPending}>
          {save.isPending ? "Saving…" : row ? "Save changes" : "Save transfer"}
        </button>
      </div>
    </form>
  );
}

export default function Transfers() {
  const options = useList<Country>(path + "/countries"),
    history = useList<Transfer>(path);
  const [editing, edit] = useState<Transfer>(),
    [version, reset] = useState(0),
    [selected, select] = useState<Transfer>();
  const done = () => {
    edit(undefined);
    reset((v) => v + 1);
  };
  const remove = useMutation({
    mutationFn: (id: number) => deleteRequest(path + "/" + id),
    onSuccess: (_, id) => {
      if (editing?.id === id) done();
      select(undefined);
      toast.success("Transfer deleted");
    },
    onError: (e) => {
      select(undefined);
      toast.error(e.message);
    },
  });
  const name = (code: string) =>
    options.data?.find((c) => c.code === code)?.name || code;
  return (
    <>
      <PageTitle
        title="Foreign transfers"
        subtitle="Record money sent abroad and the amount received. These records stay separate from income and expenses."
      />
      <div className="fx-layout">
        {options.data ? (
          <Editor
            key={editing?.id ? "edit" + editing.id : "new" + version}
            countries={options.data}
            row={editing}
            done={done}
          />
        ) : options.isError ? (
          <button className="btn" onClick={() => options.refetch()}>
            Retry loading countries
          </button>
        ) : (
          <Loading />
        )}
        <section className="panel">
          <h2>Transfer history</h2>
          {history.isLoading ? (
            <Loading />
          ) : history.isError ? (
            <button className="text-link" onClick={() => history.refetch()}>
              Retry loading transfers
            </button>
          ) : !history.data?.length ? (
            <Empty title="No transfers yet" />
          ) : (
            history.data.map((t) => (
              <article className="fx-row" key={t.id}>
                <div>
                  <small>
                    {t.date} {t.reason && " · " + t.reason}
                  </small>
                  <strong>
                    {name(t.originCountry)} <ArrowRight size={15} />{" "}
                    {name(t.recipientCountry)}
                  </strong>
                  <div>
                    {t.originAmount} {t.originCurrency} → {t.recipientAmount}{" "}
                    {t.recipientCurrency}
                  </div>
                  <small>
                    1 {t.originCurrency} = {t.rate} {t.recipientCurrency}
                  </small>
                </div>
                <button
                  className="icon"
                  aria-label={"Edit transfer " + t.date}
                  onClick={() => {
                    edit(t);
                    window.scrollTo(0, 0);
                  }}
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
              </article>
            ))
          )}
        </section>
      </div>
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
