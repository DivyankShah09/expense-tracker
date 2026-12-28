import type { CSSProperties } from "react";
import { useState } from "react";
import { ArrowUpDown, Pencil, Trash2, SlidersHorizontal } from "lucide-react";
import type { Transfer } from "./Transfers";
import { TransferCharts, reasonColor } from "./TransferCharts";
import { Empty } from "../../components/ui";

export const columns = {
  date: "Date",
  reason: "Reason",
  institutionName: "Institution",
  originCountry: "Origin",
  recipientCountry: "Destination",
  originAmount: "Sent",
  recipientAmount: "Received",
  rate: "Rate",
  originCurrency: "Sent currency",
  recipientCurrency: "Received currency",
};
type Key = keyof typeof columns;
type Filters = Record<string, string>;
const numeric = ["originAmount", "recipientAmount", "rate"] as const;
const choices = [
  "reason",
  "institutionName",
  "originCountry",
  "recipientCountry",
  "originCurrency",
  "recipientCurrency",
] as const;
export function display(t: Transfer, k: Key, name: (code: string) => string) {
  const v = t[k] ?? "Unassigned";
  return k.endsWith("Country") ? name(v) : v;
}
export function filtered(
  rows: Transfer[],
  filters: Filters,
  key: Key,
  dir: number,
  name: (code: string) => string,
) {
  const value = (t: Transfer, k: Key) => display(t, k, name);
  const query = filters.search?.toLowerCase().trim();
  return rows
    .filter(
      (t) =>
        (!filters.start || t.date >= filters.start) &&
        (!filters.end || t.date <= filters.end) &&
        choices.every((k) => !filters[k] || filters[k] === value(t, k)) &&
        numeric.every(
          (k) =>
            (!filters[k + "Min"] || +t[k] >= +filters[k + "Min"]) &&
            (!filters[k + "Max"] || +t[k] <= +filters[k + "Max"]),
        ) &&
        (!query ||
          [
            t.date,
            ...choices.map((k) => value(t, k)),
            ...numeric.map((k) => t[k]),
            t.originCountry,
            t.recipientCountry,
          ]
            .join(" ")
            .toLowerCase()
            .includes(query)),
    )
    .sort(
      (a, b) =>
        dir *
        ((numeric.some((k) => k === key)
          ? Number(a[key]) - Number(b[key])
          : value(a, key).localeCompare(value(b, key))) || a.id - b.id),
    );
}
const money = (amount: string, currency: string) =>
  Number(amount).toLocaleString("en-CA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }) +
  " " +
  currency;
export function Report({
  rows,
  name,
  edit,
  remove,
}: {
  rows: Transfer[];
  name: (code: string) => string;
  edit: (row: Transfer) => void;
  remove: (row: Transfer) => void;
}) {
  const [requested, go] = useState(1);
  const [filters, setFilters] = useState<Filters>({}),
    [open, toggle] = useState(false),
    [key, sort] = useState<Key>("date"),
    [dir, direction] = useState(-1);
  const set = (next: Filters) => {
    go(1);
    setFilters(next);
  };
  const field = (k: string) => ({
    value: filters[k] || "",
    onChange: (e: { target: { value: string } }) =>
      set({ ...filters, [k]: e.target.value }),
  });
  const visible = filtered(rows, filters, key, dir, name);
  const size = 10;
  const pages = Math.max(1, Math.ceil(visible.length / size));
  const page = Math.min(requested, pages);
  const start = (page - 1) * size;
  const count = Object.values(filters).filter(Boolean).length;
  const keys = Object.keys(columns) as Key[];
  const pick = (k: Key) => {
    go(1);
    sort(k);
    direction(k === key ? -dir : k === "date" ? -1 : 1);
  };
  const select = (k: (typeof choices)[number]) => (
    <label key={k}>
      {columns[k]}
      <select {...field(k)}>
        <option value="">All</option>
        {Array.from(new Set(rows.map((t) => display(t, k, name))))
          .sort()
          .map((v) => (
            <option key={v}>{v}</option>
          ))}
      </select>
    </label>
  );
  if (!rows.length)
    return (
      <section className="panel">
        <Empty title="No transfers yet">
          Add your first transfer to see charts and history.
        </Empty>
      </section>
    );
  return (
    <>
      <TransferCharts rows={visible} name={name} />
      <section className="panel fx-history">
        <div className="split">
          <h2>
            Transfer history{" "}
            <small>
              {visible.length} of {rows.length}
            </small>
          </h2>
          <button
            className="btn outline"
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            <SlidersHorizontal />
            Filters{count ? " (" + count + ")" : ""}
          </button>
        </div>
        <div className="fx-tools">
          <input
            type="search"
            aria-label="Search transfers"
            placeholder="Search transfers…"
            {...field("search")}
          />
          {select("reason")}
          {select("recipientCountry")}
          <label>
            Sort by
            <select
              value={key}
              onChange={(e) => {
                go(1);
                sort(e.target.value as Key);
              }}
            >
              {keys.map((k) => (
                <option key={k} value={k}>
                  {columns[k]}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn outline"
            onClick={() => {
              go(1);
              direction(-dir);
            }}
          >
            <ArrowUpDown />
            {dir === 1 ? "Ascending" : "Descending"}
          </button>
        </div>
        {open && (
          <div className="fx-filters">
            <label>
              From date
              <input type="date" {...field("start")} />
            </label>
            <label>
              To date
              <input type="date" {...field("end")} />
            </label>
            {select("institutionName")}
            {select("originCountry")}
            {select("originCurrency")}
            {select("recipientCurrency")}
            {numeric.map((k) => (
              <div className="fx-bounds" key={k}>
                {["Min", "Max"].map((b) => (
                  <label key={b}>
                    {b} {columns[k].toLowerCase()}
                    <input type="number" min="0" step="any" {...field(k + b)} />
                  </label>
                ))}
              </div>
            ))}
          </div>
        )}
        {!!count && (
          <button className="text-link" onClick={() => set({})}>
            Clear filters
          </button>
        )}
        {!visible.length ? (
          <Empty title="No matching transfers" />
        ) : (
          <div className="fx-scroll">
            <table>
              <thead>
                <tr>
                  {keys.slice(0, 8).map((k) => (
                    <th
                      key={k}
                      aria-sort={
                        key === k
                          ? dir === 1
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button onClick={() => pick(k)}>
                        {columns[k]}{" "}
                        {key === k ? (dir === 1 ? "↑" : "↓") : "↕"}
                      </button>
                    </th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(start, start + size).map((t) => (
                  <tr key={t.id} className="fx-row">
                    <td>{t.date}</td>
                    <td>
                      <span
                        className="fx-reason"
                        style={
                          {
                            "--reason": reasonColor(t.reasonId),
                          } as CSSProperties
                        }
                      >
                        {t.reason || "Unassigned"}
                      </span>
                    </td>
                    <td className="fx-institution">
                      {t.institutionName || "Unassigned"}
                    </td>
                    <td>{name(t.originCountry)}</td>
                    <td>{name(t.recipientCountry)}</td>
                    <td>{money(t.originAmount, t.originCurrency)}</td>
                    <td>{money(t.recipientAmount, t.recipientCurrency)}</td>
                    <td
                      title={t.recipientCurrency + " per " + t.originCurrency}
                    >
                      {t.rate}
                    </td>
                    <td>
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
                        onClick={() => remove(t)}
                      >
                        <Trash2 />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <nav className="fx-pages" aria-label="Transfer history pages">
            <span aria-live="polite">
              {start + 1}–{Math.min(start + size, visible.length)} of{" "}
              {visible.length}
            </span>
            <button
              className="btn outline"
              disabled={page === 1}
              onClick={() => go(page - 1)}
            >
              Previous
            </button>
            <label>
              Page{" "}
              <select
                aria-label="Page number"
                value={page}
                onChange={(e) => go(Number(e.target.value))}
              >
                {Array.from({ length: pages }, (_, i) => (
                  <option key={i}>{i + 1}</option>
                ))}
              </select>{" "}
              of {pages}
            </label>
            <button
              className="btn outline"
              disabled={page === pages}
              onClick={() => go(page + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </>
  );
}
