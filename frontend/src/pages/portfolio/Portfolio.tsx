import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  ChartNoAxesCombined,
} from "lucide-react";
import { toast } from "react-toastify";
import { useInstitutions, accountLabel } from "../../hooks/accounts";
import {
  currentUser,
  getRequest,
  postRequest,
  deleteRequest,
} from "../../utils/api";
import { Confirm, Empty, Loading, money, PageTitle } from "../../components/ui";
import { Holding, Portfolio as Data, totals, priceLabel } from "./model";
import { HoldingEditor } from "./HoldingEditor";
import "./portfolio.css";

const unit = new Intl.NumberFormat("en-CA", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
});
function CurrencyGroup({
  rows,
  names,
  edit,
  remove,
}: {
  rows: Holding[];
  names: Map<number, string>;
  edit: (h: Holding) => void;
  remove: (h: Holding) => void;
}) {
  const { invested, gain, value, missing } = totals(rows);
  return (
    <section className="panel positions">
      <div className="split">
        <h2>{rows[0].currency} holdings</h2>
        <small>
          {rows.length} {rows.length === 1 ? "position" : "positions"}
        </small>
      </div>
      <div className="position-stats">
        <div>
          <small>Market value</small>
          <strong>{value === null ? "—" : money(value)}</strong>
        </div>
        <div>
          <small>Cost basis</small>
          <strong>{money(invested)}</strong>
        </div>
        <div>
          <small>Unrealized gain / loss</small>
          <strong className={gain != null && gain < 0 ? "loss" : ""}>
            {gain === null ? "—" : money(gain)}
          </strong>
          {gain != null && invested > 0 && (
            <small>{((gain / invested) * 100).toFixed(2)}%</small>
          )}
        </div>
      </div>
      {!!missing && (
        <p>
          Market totals will appear when all {rows[0].currency} holdings have
          prices.
        </p>
      )}
      {rows.map((h) => (
        <article key={h.id} className="position">
          <div>
            <strong>
              {h.symbol} <span>{h.kind}</span>
            </strong>
            <small>
              {h.accountId
                ? names.get(h.accountId) || "Linked account"
                : "Unassigned"}
            </small>
          </div>
          <div>
            <small>Units · average cost</small>
            {h.quantity} × ${unit.format(Number(h.cost))}
          </div>
          <div>
            <small>Last trade</small>
            {h.price == null ? "—" : "$" + unit.format(Number(h.price))}
            <small>{priceLabel(h)}</small>
          </div>
          <div>
            <small>Market value</small>
            <strong>{h.value == null ? "—" : money(Number(h.value))}</strong>
          </div>
          <div>
            <small>Gain / loss</small>
            <b className={Number(h.gain) < 0 ? "loss" : ""}>
              {h.gain == null ? "—" : money(Number(h.gain))}
            </b>
          </div>
          <div className="actions">
            <button
              className="icon"
              aria-label={"Edit " + h.symbol}
              onClick={() => edit(h)}
            >
              <Pencil size={16} />
            </button>
            <button
              className="icon"
              aria-label={"Remove " + h.symbol}
              onClick={() => remove(h)}
            >
              <Trash2 size={16} />
            </button>
          </div>
          {h.quotedAt && (
            <small className="quote-time">
              {h.tradeTime &&
                "Traded " + new Date(h.tradeTime).toLocaleString() + " · "}
              Fetched {new Date(h.quotedAt).toLocaleString()}
            </small>
          )}
        </article>
      ))}
    </section>
  );
}
export default function Portfolio() {
  const banks = useInstitutions();
  const accounts = new Map<number, string>();
  for (const bank of banks.data || [])
    for (const a of bank.accounts)
      if (!["Credit card", "Savings", "Chequing"].includes(a.type))
        accounts.set(a.id, accountLabel(bank, a));
  const query = useQuery({
    queryKey: ["portfolio", currentUser()],
    queryFn: async () =>
      (await getRequest<{ data: Data }>("/portfolio")).data.data,
  });
  const [editor, setEditor] = useState<Holding | "new">();
  const [selected, select] = useState<Holding>();
  const [account, setAccount] = useState("");
  const refresh = useMutation({
    mutationFn: async () =>
      (
        await postRequest<{ data: { missing: number; updated: number } }>(
          "/portfolio/refresh",
          {},
        )
      ).data.data,
    onSuccess: ({ missing, updated }) =>
      missing
        ? toast.warning(
            updated +
              " refreshed. " +
              missing +
              " unavailable. Check tickers and currencies. Previous quotes are retained.",
          )
        : toast.success("Quotes refreshed"),
    onError: () =>
      toast.error(
        "Prices unavailable. Previous quotes are retained. Please try again later.",
      ),
  });
  const remove = useMutation({
    mutationFn: (id: number) => deleteRequest("/portfolio/" + id),
    onSuccess: () => {
      select(undefined);
      toast.success("Holding removed");
    },
    onError: (e) => toast.error(e.message),
  });
  const data = query.data;
  const visible =
    data?.holdings.filter((h) => !account || String(h.accountId) === account) ||
    [];
  return (
    <>
      <PageTitle
        title="Portfolio"
        subtitle="Track stocks and ETFs across your investment accounts."
      >
        {data?.connected && !!data.holdings.length && (
          <button
            className="btn outline"
            onClick={() => refresh.mutate()}
            disabled={refresh.isPending}
          >
            <RefreshCw size={16} />
            {refresh.isPending ? "Refreshing…" : "Refresh prices"}
          </button>
        )}
        <button
          className="btn"
          disabled={!data}
          onClick={() => setEditor("new")}
        >
          <Plus size={17} />
          Add holding
        </button>
      </PageTitle>
      {query.isLoading ? (
        <Loading />
      ) : !data ? (
        <Empty title="Could not load portfolio">
          <button className="text-link" onClick={() => query.refetch()}>
            Try again
          </button>
        </Empty>
      ) : (
        <>
          <div className="portfolio-tools">
            <select
              aria-label="Filter by account"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
            >
              <option value="">All accounts</option>
              {Array.from(accounts, ([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
              <option value="null">Unassigned</option>
            </select>
            <small>
              {data.connected
                ? "Questrade · Saved quotes may be delayed. Refresh to update."
                : "Questrade is not configured. You can still track quantities and cost."}
            </small>
          </div>
          {visible.length === 0 ? (
            <Empty
              icon={ChartNoAxesCombined}
              title={
                account
                  ? "No holdings in this account"
                  : "Add your first stock or ETF"
              }
            >
              Record shares you already own with their average purchase price.
            </Empty>
          ) : (
            ["CAD", "USD"].map((currency) => {
              const rows = visible.filter((h) => h.currency === currency);
              return rows.length ? (
                <CurrencyGroup
                  key={currency}
                  rows={rows}
                  names={accounts}
                  edit={setEditor}
                  remove={select}
                />
              ) : null;
            })
          )}
          {editor && (
            <HoldingEditor
              accounts={accounts}
              row={editor === "new" ? undefined : editor}
              close={() => setEditor(undefined)}
              saved={() => {
                setEditor(undefined);
                setAccount("");
                toast.success("Holding saved");
                if (data.connected && !refresh.isPending) refresh.mutate();
              }}
            />
          )}
          {selected && (
            <Confirm
              title={"Remove " + selected.symbol + "?"}
              detail="This removes the tracked holding and leaves your account balance unchanged."
              busy={remove.isPending}
              onClose={() => select(undefined)}
              onConfirm={() => remove.mutate(selected.id)}
            />
          )}
        </>
      )}
    </>
  );
}
