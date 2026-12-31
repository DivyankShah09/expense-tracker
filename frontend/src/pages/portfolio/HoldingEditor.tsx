import { SymbolSearch } from "./SymbolSearch";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { X } from "lucide-react";
import { postRequest, patchRequest } from "../../utils/api";
import { EditorState } from "./model";
import { today } from "../../components/ui";

export function HoldingEditor({
  editor,
  connected,
  accounts,
  close,
  saved,
}: {
  editor: EditorState;
  connected: boolean;
  accounts: Map<number, string>;
  close: () => void;
  saved: () => void;
}) {
  const { security: row, purchase } = editor;
  const [currency, setCurrency] = useState(row?.currency ?? "CAD");
  const [kind, setKind] = useState(row?.kind ?? "Stock");
  const legacy = purchase?.paidCad === null;
  const [useTotal, setUseTotal] = useState(!purchase || !!purchase.totalUsd);
  const usd = currency === "USD";
  const total = usd && useTotal;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const input = {
        ...Object.fromEntries(form),
        purchaseDate: form.get("purchaseDate") || null,
        accountId: Number(form.get("accountId")) || null,
      };
      return purchase
        ? patchRequest("/portfolio/" + purchase.id, input)
        : postRequest("/portfolio", input);
    },
    onSuccess: saved,
  });
  return (
    <dialog ref={ref} className="holding-editor" onCancel={close}>
      <div className="split">
        <h2>{purchase ? "Edit purchase" : "Add purchase"}</h2>
        <button className="icon" onClick={close} aria-label="Close">
          <X size={18} />
        </button>
      </div>
      <p>
        {legacy
          ? "This earlier purchase is excluded from cash balances."
          : "The linked investment account will be debited in CAD. Unassigned purchases leave cash unchanged."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
      >
        <label>
          Investment account
          <select name="accountId" defaultValue={row?.accountId ?? ""}>
            <option value="">Unassigned</option>
            {Array.from(accounts, ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <SymbolSearch
          connected={connected}
          initial={row?.symbol}
          currency={currency}
          onPick={(item) => {
            setCurrency(item.currency);
            setKind(item.kind);
          }}
        />
        <div className="pair">
          <label>
            Type
            <select
              name="kind"
              value={kind}
              onChange={(e) =>
                setKind(e.target.value === "ETF" ? "ETF" : "Stock")
              }
            >
              <option>Stock</option>
              <option>ETF</option>
            </select>
          </label>
          <label>
            Trading currency
            <select
              name="currency"
              value={currency}
              onChange={(e) =>
                setCurrency(e.target.value === "USD" ? "USD" : "CAD")
              }
            >
              <option>CAD</option>
              <option>USD</option>
            </select>
          </label>
        </div>
        <label>
          Purchase date
          <input
            type="date"
            name="purchaseDate"
            required={!purchase || purchase.purchaseDate !== null}
            defaultValue={purchase ? (purchase.purchaseDate ?? "") : today()}
          />
        </label>
        <div className="pair">
          <label>
            Shares or units
            <input
              type="number"
              required
              min="0.00000001"
              max="999999999.99999999"
              step="0.00000001"
              name="quantity"
              defaultValue={purchase?.quantity}
              placeholder="10.5"
            />
          </label>
          <label>
            {total ? "Total amount (USD)" : `Price per unit (${currency})`}
            <input
              key={total ? "total" : currency}
              type="number"
              required
              min={total ? "0.01" : "0"}
              max={total ? "999999999999.99" : "999999999.999999"}
              step={total ? "0.01" : "0.000001"}
              name={total ? "totalUsd" : "cost"}
              defaultValue={
                currency === row?.currency
                  ? total
                    ? (purchase?.totalUsd ?? undefined)
                    : purchase?.cost
                  : undefined
              }
              placeholder="125.00"
            />
          </label>
        </div>
        {usd && (
          <button
            type="button"
            className="btn outline"
            onClick={() => setUseTotal(!useTotal)}
          >
            {total
              ? "Enter USD price per unit instead"
              : "Enter USD total instead"}
          </button>
        )}
        {usd && !legacy && (
          <label>
            Total paid (CAD)
            <input
              type="number"
              name="paidCad"
              required
              min="0.01"
              max="999999999999.99"
              step="0.01"
              defaultValue={
                row?.currency === "USD"
                  ? (purchase?.paidCad ?? undefined)
                  : undefined
              }
              placeholder="0.00"
            />
            <small>
              Use the full CAD charge from your broker, including conversion
              fees.
            </small>
          </label>
        )}
        {save.isError && <span role="alert">{save.error.message}</span>}
        <div className="actions">
          <button type="button" className="btn outline" onClick={close}>
            Cancel
          </button>
          <button className="btn" disabled={save.isPending}>
            Save purchase
          </button>
        </div>
      </form>
    </dialog>
  );
}
