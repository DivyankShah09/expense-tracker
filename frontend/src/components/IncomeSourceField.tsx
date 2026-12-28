import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { currentUser, getRequest, postRequest } from "../utils/api";
import { Field } from "./ui";

type Source = { id: number; name: string };

export function IncomeSourceField({ initial }: { initial?: number | null }) {
  return <SavedChoice initial={initial} />;
}
export function SavedChoice({
  initial,
  reason = false,
}: {
  initial?: number | null;
  reason?: boolean;
}) {
  const path = reason ? "/transfers/reasons" : "/incomes/sources";
  const field = reason ? "reasonId" : "sourceId";
  const noun = reason ? "reason" : "source";
  const client = useQueryClient();
  const key = [path, currentUser()];
  const sources = useQuery({
    queryKey: key,
    queryFn: async () => (await getRequest<{ data: Source[] }>(path)).data.data,
  });
  const [selected, select] = useState(String(initial ?? ""));
  const [adding, setAdding] = useState(false);
  return (
    <div className="account-field">
      <div>
        <label htmlFor={field}>
          {reason ? "Transfer reason" : "Income source"} (optional)
        </label>
        <button
          type="button"
          className="text-link"
          onClick={() => setAdding(true)}
        >
          + Add {noun}
        </button>
      </div>
      <select
        id={field}
        name={field}
        value={selected}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">Unassigned</option>
        {selected && !sources.data?.some((s) => String(s.id) === selected) && (
          <option value={selected}>Current {noun}</option>
        )}
        {sources.data?.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      {sources.isError && (
        <button
          type="button"
          className="text-link"
          onClick={() => sources.refetch()}
        >
          Retry loading {noun}s
        </button>
      )}
      {adding &&
        createPortal(
          <SourceDialog
            path={path}
            noun={noun}
            close={() => setAdding(false)}
            saved={async (source) => {
              await client.cancelQueries({ queryKey: key });
              client.setQueryData<Source[]>(key, (rows = []) =>
                [...rows.filter((s) => s.id !== source.id), source].sort(
                  (a, b) => a.name.localeCompare(b.name),
                ),
              );
              select(String(source.id));
              setAdding(false);
              client.invalidateQueries({ queryKey: key });
            }}
          />,
          document.body,
        )}
    </div>
  );
}

function SourceDialog({
  path,
  noun,
  close,
  saved,
}: {
  path: string;
  noun: string;
  close: () => void;
  saved: (source: Source) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const save = useMutation({
    mutationFn: async (name: string) =>
      (await postRequest<{ data: Source }>(path, { name })).data.data,
    onSuccess: saved,
  });
  return (
    <dialog
      ref={dialog}
      className="account-editor"
      aria-labelledby="source-heading"
      onCancel={(e) => {
        e.preventDefault();
        if (!save.isPending) close();
      }}
    >
      <h2 id="source-heading">
        {noun === "reason" ? "Add transfer reason" : "Add income source"}
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!save.isPending)
            save.mutate(
              String(new FormData(e.currentTarget).get("name")).trim(),
            );
        }}
      >
        <Field
          label={noun === "reason" ? "Reason name" : "Source name"}
          name="name"
          placeholder={
            noun === "reason"
              ? "e.g. Family support or tuition"
              : "e.g. Salary, freelance or dividends"
          }
          required
          maxLength={80}
          pattern=".*\S.*"
        />
        {save.isError && <span role="alert">{save.error.message}</span>}
        <div className="actions">
          <button
            type="button"
            className="btn outline"
            disabled={save.isPending}
            onClick={close}
          >
            Cancel
          </button>
          <button className="btn" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save " + noun}
          </button>
        </div>
      </form>
    </dialog>
  );
}
