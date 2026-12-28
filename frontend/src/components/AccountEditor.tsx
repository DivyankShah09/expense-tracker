import { InstitutionPicker } from "./InstitutionPicker";
import { useEffect, useRef, useState, FormEvent } from "react";
import { X, Landmark } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import {
  Account,
  Institution,
  accountTypes,
  accountLabel,
  institutionsPath,
  useInstitutions,
} from "../hooks/accounts";
import { postRequest, patchRequest } from "../utils/api";
import { Field } from "./ui";

export type EditorTarget =
  | { kind: "institution"; institution?: Institution }
  | { kind: "account"; institution?: Institution; account?: Account };

export function AccountEditor({
  target,
  onClose,
  onSave,
}: {
  target: EditorTarget;
  onClose: () => void;
  onSave: (id?: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const institutions = useInstitutions();
  const modifyingBank = target.kind === "institution" && target.institution;
  const account = target.kind === "account" ? target.account : undefined;
  const [bank, setBank] = useState(String(target.institution?.id || ""));
  const [include, setInclude] = useState(true);
  const showAccount = target.kind === "account" || (!modifyingBank && include);
  const title =
    target.kind === "institution"
      ? modifyingBank
        ? "Rename institution"
        : "Add institution"
      : account
        ? "Edit account"
        : "Add account";
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const name = String(form.get("institution") || "").trim();
      const type = String(form.get("accountType"));
      const details = {
        name: String(form.get("accountName") || "").trim() || type,
        type,
        openingBalance: Number(form.get("openingBalance") || 0),
      };
      if (modifyingBank) {
        await patchRequest(institutionsPath + "/" + modifyingBank.id, { name });
        return;
      }
      if (account) {
        await patchRequest(
          institutionsPath + "/accounts/" + account.id,
          details,
        );
        return account.id;
      }
      if (bank) {
        const result = await postRequest<{ data: Account }>(
          institutionsPath + "/" + bank + "/accounts",
          details,
        );
        return result.data.data.id;
      }
      const result = await postRequest<{
        data: { id: number; account?: Account };
      }>(institutionsPath, {
        name,
        account: showAccount ? details : undefined,
      });
      return target.kind === "institution"
        ? result.data.data.id
        : result.data.data.account?.id;
    },
    onSuccess: onSave,
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!save.isPending) save.mutate(new FormData(e.currentTarget));
  }
  return (
    <dialog
      className="account-editor"
      ref={dialog}
      aria-labelledby="account-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!save.isPending) onClose();
      }}
    >
      <div className="split">
        <h2 id="account-heading">{title}</h2>
        <button
          className="icon"
          aria-label="Close"
          onClick={onClose}
          disabled={save.isPending}
        >
          <X />
        </button>
      </div>
      <form onSubmit={submit}>
        {target.kind === "account" && !target.institution && (
          <label>
            Financial institution
            <select value={bank} onChange={(e) => setBank(e.target.value)}>
              <option value="">New institution</option>
              {institutions.data?.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {target.kind === "institution" || !bank ? (
          <InstitutionPicker
            initial={target.institution?.name}
            existing={institutions.data?.map((i) => i.name) || []}
          />
        ) : (
          target.institution && (
            <div className="bank-label">
              <Landmark />
              {target.institution.name}
            </div>
          )
        )}
        {target.kind === "institution" && !target.institution && (
          <label className="switch">
            Add a first account
            <input
              type="checkbox"
              checked={include}
              onChange={(e) => setInclude(e.target.checked)}
            />
          </label>
        )}
        {showAccount && (
          <>
            <label>
              Account type
              <select
                name="accountType"
                defaultValue={account?.type || "Chequing"}
              >
                {accountTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <Field
              label="Account nickname (optional)"
              name="accountName"
              maxLength={80}
              placeholder="Defaults to the account type"
              defaultValue={account?.name}
            />
            <Field
              name="openingBalance"
              type="number"
              label="Opening balance (CAD, optional)"
              step="0.01"
              min="-999999999999.99"
              max="999999999999.99"
              placeholder="0.00"
              defaultValue={account?.openingBalance?.toFixed(2)}
            />
            <small>
              Enter debt as a negative amount, e.g. -250.00 for a card balance
              owing.
            </small>
          </>
        )}
        <small>
          Use names only. Never enter card numbers, PINs or banking credentials.
        </small>
        {save.isError && <span role="alert">{save.error.message}</span>}
        <div className="actions">
          <button
            type="button"
            className="btn outline"
            disabled={save.isPending}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="btn" disabled={save.isPending}>
            {save.isPending
              ? "Saving…"
              : account || modifyingBank
                ? "Save changes"
                : title}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function AccountOptions({
  institutions,
  filter = false,
}: {
  institutions: Institution[];
  filter?: boolean;
}) {
  return (
    <>
      {institutions
        .filter((i) => i.accounts.length)
        .map((i) => (
          <optgroup key={i.id} label={i.name}>
            {filter && <option value={"bank:" + i.id}>All at {i.name}</option>}
            {i.accounts.map((a) => (
              <option value={a.id} key={a.id}>
                {accountLabel(i, a)}
              </option>
            ))}
          </optgroup>
        ))}
    </>
  );
}

export function AccountFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const banks = useInstitutions();
  return (
    <select
      aria-label="Filter by account"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All accounts</option>
      <option value="none">Unassigned</option>
      <AccountOptions filter institutions={banks.data || []} />
    </select>
  );
}
