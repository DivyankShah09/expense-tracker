import { useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { X } from "lucide-react";
import { postRequest, patchRequest } from "../../utils/api";
import { EditorState } from "./model";
import { today } from "../../components/ui";

export function HoldingEditor({
  editor,
  accounts,
  close,
  saved,
}: {
  editor: EditorState;
  accounts: Map<number, string>;
  close: () => void;
  saved: () => void;
}) {
  const { security: row, purchase } = editor;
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
        Enter only the units bought in this purchase. This won’t change your
        cash balance or spending.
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
        <div className="pair">
          <label>
            Type
            <select name="kind" defaultValue={row?.kind}>
              <option>Stock</option>
              <option>ETF</option>
            </select>
          </label>
          <label>
            Trading currency
            <select name="currency" defaultValue={row?.currency}>
              <option>CAD</option>
              <option>USD</option>
            </select>
          </label>
        </div>
        <label>
          Ticker symbol
          <input
            name="symbol"
            style={{ textTransform: "uppercase" }}
            required
            maxLength={24}
            pattern="[A-Za-z0-9][A-Za-z0-9.\\-]*"
            defaultValue={row?.symbol}
            placeholder="VFV.TO or AAPL"
          />
        </label>
        <small>
          Use the exact Questrade ticker, including the exchange suffix for
          Canadian listings.
        </small>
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
            Purchase price per unit
            <input
              type="number"
              required
              min="0"
              max="999999999.999999"
              step="0.000001"
              name="cost"
              defaultValue={purchase?.cost}
              placeholder="125.00"
            />
          </label>
        </div>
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
