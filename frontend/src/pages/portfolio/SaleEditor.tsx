import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { X } from "lucide-react";
import { today } from "../../components/ui";
import { postRequest } from "../../utils/api";
import { Holding } from "./model";

export function SaleEditor({
  holding,
  account,
  close,
  saved,
}: {
  holding: Holding;
  account?: string;
  close: () => void;
  saved: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [quantity, setQuantity] = useState("");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const save = useMutation({
    mutationFn: (form: FormData) =>
      postRequest(`/portfolio/${holding.id}/sell`, Object.fromEntries(form)),
    onSuccess: saved,
  });
  return (
    <dialog
      ref={ref}
      className="holding-editor"
      aria-labelledby="sale-title"
      onCancel={close}
    >
      <div className="split">
        <h2 id="sale-title">Sell {holding.symbol}</h2>
        <button className="icon" aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <p>
        {account || (holding.accountId ? "Linked account" : "Unassigned")} ·{" "}
        {holding.quantity} units available
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
      >
        <label>
          Sale date
          <input type="date" name="date" required defaultValue={today()} />
        </label>
        <div>
          <div className="split">
            <label htmlFor="sale-units">Shares or units sold</label>
            <button
              type="button"
              className="text-link"
              onClick={() => setQuantity(holding.quantity)}
            >
              Sell all
            </button>
          </div>
          <input
            id="sale-units"
            type="number"
            name="quantity"
            required
            min="0.00000001"
            step="0.00000001"
            max={holding.quantity}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="0"
          />
        </div>
        {holding.currency === "USD" && (
          <label>
            Total sale value (USD)
            <input
              type="number"
              name="totalUsd"
              required
              min="0.01"
              step="0.01"
              max="999999999999.99"
              placeholder="0.00"
            />
          </label>
        )}
        <label>
          Total received (CAD)
          <input
            type="number"
            name="receivedCad"
            required
            min="0.01"
            step="0.01"
            max="999999999999.99"
            placeholder="0.00"
          />
          <small>
            {holding.accountId
              ? "Enter the net amount after fees. This amount will be added to your account."
              : "Unassigned sales leave account balances unchanged."}
          </small>
        </label>
        <small>
          This records a completed sale. No order will be sent to your broker.
        </small>
        {save.isError && <span role="alert">{save.error.message}</span>}
        <div className="actions">
          <button className="btn outline" type="button" onClick={close}>
            Cancel
          </button>
          <button className="btn" disabled={save.isPending}>
            Record sale
          </button>
        </div>
      </form>
    </dialog>
  );
}
