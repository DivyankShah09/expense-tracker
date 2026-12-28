import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { currentUser, getRequest, postRequest } from "../utils/api";
import { Field } from "./ui";

type Source = { id: number; name: string };
const path = "/incomes/sources";

export function IncomeSourceField({ initial }: { initial?: number | null }) {
  const client = useQueryClient();
  const key = ["income-sources", currentUser()];
  const sources = useQuery({
    queryKey: key,
    queryFn: async () => (await getRequest<{ data: Source[] }>(path)).data.data,
  });
  const [selected, select] = useState(String(initial ?? ""));
  const [adding, setAdding] = useState(false);
  return (
    <div className="account-field">
      <div>
        <label htmlFor="sourceId">Income source (optional)</label>
        <button
          type="button"
          className="text-link"
          onClick={() => setAdding(true)}
        >
          + Add source
        </button>
      </div>
      <select
        id="sourceId"
        name="sourceId"
        value={selected}
        onChange={(e) => select(e.target.value)}
      >
        <option value="">Unassigned</option>
        {selected && !sources.data?.some((s) => String(s.id) === selected) && (
          <option value={selected}>Current source</option>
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
          Retry loading sources
        </button>
      )}
      {adding &&
        createPortal(
          <SourceDialog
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
  close,
  saved,
}: {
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
      <h2 id="source-heading">Add income source</h2>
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
          label="Source name"
          name="name"
          placeholder="e.g. Salary, freelance or dividends"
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
            {save.isPending ? "Saving…" : "Save source"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
