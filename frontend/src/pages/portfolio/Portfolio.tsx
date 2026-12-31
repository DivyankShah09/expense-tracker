import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Plus,
  ChevronDown,
  Search,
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
import {
  Holding,
  EditorState,
  PurchaseRow,
  Sale,
  Portfolio as Data,
  performance,
  portfolioSummary,
  Scope,
  priceLabel,
} from "./model";
import { HoldingEditor } from "./HoldingEditor";
import { SaleEditor } from "./SaleEditor";
import "./portfolio.css";

const unit = new Intl.NumberFormat("en-CA", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 8,
});
function gainClass(value: string | number | null) {
  const amount = Number(value);
  return amount > 0 ? "profit" : amount < 0 ? "loss" : "";
}

function amount(value: number | null) {
  return value === null ? "—" : money(value);
}

function PortfolioSummary({ rows }: { rows: Holding[] }) {
  const [scope, setScope] = useState<Scope>("Overall");
  const [usCurrency, setUsCurrency] = useState<"USD" | "CAD">("USD");
  const summary = portfolioSummary(rows, scope, usCurrency);
  return (
    <section className="panel positions performance">
      <div className="split currency-heading">
        <h2>Portfolio summary · {summary.currency}</h2>
        <div className="summary-controls">
          <div className="segments" role="group" aria-label="Portfolio scope">
            {(["Overall", "CAD", "US"] as const).map((key) => (
              <button
                key={key}
                aria-pressed={scope === key}
                onClick={() => setScope(key)}
              >
                {key}
              </button>
            ))}
          </div>
          {scope === "US" && (
            <div
              className="segments"
              role="group"
              aria-label="US summary currency"
            >
              {(["USD", "CAD"] as const).map((code) => (
                <button
                  key={code}
                  aria-pressed={usCurrency === code}
                  onClick={() => setUsCurrency(code)}
                >
                  {code}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="position-stats">
        <div>
          <small>Current investment</small>
          <strong>{amount(summary.invested)}</strong>
          <small>Market value {amount(summary.value)}</small>
        </div>
        <div>
          <small>Unrealized gain / loss</small>
          <strong className={gainClass(summary.unrealized)}>
            {amount(summary.unrealized)}
          </strong>
          {summary.invested !== null &&
            summary.invested > 0 &&
            summary.unrealized !== null && (
              <small>
                {((summary.unrealized / summary.invested) * 100).toFixed(2)}%
              </small>
            )}
        </div>
        <div>
          <small>Realized gain / loss</small>
          <strong className={gainClass(summary.realized)}>
            {amount(summary.realized)}
          </strong>
        </div>
      </div>
      <small>
        {scope === "Overall" || (scope === "US" && usCurrency === "CAD")
          ? "US values use weighted purchase rates and actual CAD sale proceeds."
          : scope === "US"
            ? "US positions in USD, including partial sales."
            : "Canadian positions in CAD, including partial sales."}
      </small>
      {Object.values(summary).includes(null) && (
        <small>
          Unavailable totals need missing quotes or CAD purchase amounts.
        </small>
      )}
    </section>
  );
}

function CurrencyGroup({
  rows,
  names,
  edit,
  remove,
  sell,
  undo,
}: {
  sell: (h: Holding) => void;
  undo: (s: Sale, h: Holding) => void;
  rows: Holding[];
  names: Map<number, string>;
  edit: (h: EditorState) => void;
  remove: (h: PurchaseRow) => void;
}) {
  const [expanded, expand] = useState<number>();
  const [cad, setCad] = useState(false);
  const convertible = rows[0].currency === "USD";
  const currency = cad ? "CAD" : rows[0].currency;
  return (
    <section className="panel positions">
      <div className="split currency-heading">
        <div className="currency-title">
          <h2>{rows[0].currency} holdings</h2>
          {convertible && (
            <small style={{ visibility: cad ? "visible" : "hidden" }}>
              CAD estimates use weighted purchase rates.
            </small>
          )}
        </div>
        {convertible && (
          <div
            className="segments"
            role="group"
            aria-label="Display US holdings in"
          >
            <button aria-pressed={!cad} onClick={() => setCad(false)}>
              USD
            </button>
            <button aria-pressed={cad} onClick={() => setCad(true)}>
              CAD
            </button>
          </div>
        )}
        <small>
          {rows.length} {rows.length === 1 ? "position" : "positions"}
        </small>
      </div>
      <div className="position-columns" aria-hidden="true">
        <div>Security / account</div>
        <div>Units × avg. cost</div>
        <div>Value ({currency})</div>
        <div>Unrealized</div>
        <div>Realized</div>
        <div>Actions</div>
      </div>
      {rows.map((h) => {
        const {
          closed,
          shown,
          invested,
          unrealized,
          realized,
          cost,
          proceeds,
        } = performance(h, currency);
        const soldCost =
          cost !== null && invested !== null ? cost - invested : null;
        return (
          <article key={h.id} className="position">
            <button
              className="security"
              aria-label={"Trade history for " + h.symbol}
              aria-expanded={expanded === h.id}
              onClick={() => expand(expanded === h.id ? undefined : h.id)}
            >
              <ChevronDown size={16} />
              <span className="security-copy">
                <strong>
                  {h.symbol} <span>{h.kind}</span>{" "}
                  <span className={closed ? "sold-tag" : "holding-tag"}>
                    {closed ? "Sold" : "Holding"}
                  </span>
                </strong>
                {h.description && (
                  <small className="company" title={h.description}>
                    {h.description} · {h.exchange}
                  </small>
                )}
                <small>
                  {h.accountId
                    ? names.get(h.accountId) || "Linked account"
                    : "Unassigned"}
                </small>
              </span>
            </button>
            <div>
              <small>{closed ? "Purchase cost" : "Units × avg. cost"}</small>
              {closed ? (
                <>
                  Cost {amount(cost)}
                  <small>Sold {h.sales[0]?.date}</small>
                </>
              ) : (
                <>
                  {h.quantity} ×{" "}
                  {shown ? "$" + unit.format(Number(shown.cost)) : "—"}
                  {convertible && (
                    <small style={{ visibility: cad ? "visible" : "hidden" }}>
                      {shown && "rate" in shown
                        ? "1 USD ≈ " + Number(shown.rate).toFixed(4) + " CAD"
                        : cad
                          ? "No CAD rate"
                          : "USD"}
                    </small>
                  )}
                </>
              )}
            </div>
            <div>
              <small>
                {closed ? "Sale proceeds" : "Market value"} ({currency})
              </small>
              <strong>
                {closed
                  ? amount(proceeds)
                  : shown?.value == null
                    ? "—"
                    : money(Number(shown.value))}
              </strong>
              <small>
                {closed
                  ? "Sale proceeds"
                  : shown?.price == null
                    ? "No quote"
                    : "$" +
                      unit.format(Number(shown.price)) +
                      " · " +
                      priceLabel(h)}
              </small>
            </div>
            <div>
              <small>Unrealized</small>
              <b className={gainClass(unrealized)}>
                {closed ? "—" : amount(unrealized)}
              </b>
              {invested !== null && invested > 0 && unrealized !== null && (
                <small>{((100 * unrealized) / invested).toFixed(2)}%</small>
              )}
            </div>
            <div>
              <small>Realized</small>
              <b className={gainClass(realized)}>
                {h.sales.length ? amount(realized) : "—"}
              </b>
              {soldCost !== null && soldCost > 0 && realized !== null && (
                <small>{((100 * realized) / soldCost).toFixed(2)}%</small>
              )}
            </div>
            <div className="trade-buttons">
              <button
                className="btn outline"
                aria-label={"Add purchase for " + h.symbol}
                onClick={() => edit({ security: h })}
              >
                <Plus size={16} />
                Buy
              </button>
              {!closed && (
                <button
                  className="btn"
                  aria-label={"Sell " + h.symbol}
                  onClick={() => sell(h)}
                >
                  Sell
                </button>
              )}
            </div>
            {expanded === h.id && (
              <div className="purchase-history">
                {h.description && (
                  <strong>
                    {h.description} · {h.exchange}
                  </strong>
                )}
                <small>
                  {h.purchases.length}{" "}
                  {h.purchases.length === 1 ? "purchase" : "purchases"}
                  {h.sales.length > 0 &&
                    ` · ${h.sales.length} ${h.sales.length === 1 ? "sale" : "sales"}`}
                  {!closed &&
                    shown &&
                    " · Cost basis " +
                      money(Number(shown.invested)) +
                      " " +
                      currency}
                </small>
                {h.sales.map((s) => (
                  <div className="purchase-line" key={s.id}>
                    <div>
                      <small>Sale date</small>
                      {s.date}
                    </div>
                    <div>
                      <small>Units sold</small>
                      {s.quantity}
                    </div>
                    <div>
                      <small>Proceeds</small>
                      {s.totalUsd && (
                        <>
                          {money(Number(s.totalUsd))} USD
                          <br />
                        </>
                      )}
                      {money(Number(s.receivedCad))} CAD
                    </div>
                    <button className="text-link" onClick={() => undo(s, h)}>
                      Undo sale
                    </button>
                  </div>
                ))}
                {h.purchases.map((p) => (
                  <div className="purchase-line" key={p.id}>
                    <div>
                      <small>Purchase date</small>
                      {p.purchaseDate || "Opening position"}
                    </div>
                    <div>
                      <small>Units × price</small>
                      {p.quantity} × ${unit.format(Number(p.cost))}
                    </div>
                    <div>
                      <small>Cost ({h.currency})</small>
                      {money(Number(p.invested))}
                      {p.paidCad === null ? (
                        <small>Excluded from cash</small>
                      ) : (
                        h.currency === "USD" && (
                          <small>{money(Number(p.paidCad))} CAD paid</small>
                        )
                      )}
                    </div>
                    <div className="actions">
                      <button
                        className="icon"
                        aria-label={
                          "Edit " +
                          h.symbol +
                          " purchase " +
                          (p.purchaseDate || "opening position")
                        }
                        onClick={() => edit({ security: h, purchase: p })}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        className="icon"
                        aria-label={
                          "Remove " +
                          h.symbol +
                          " purchase " +
                          (p.purchaseDate || "opening position")
                        }
                        onClick={() => remove({ ...h, ...p })}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
                {!closed && h.quotedAt && (
                  <small className="quote-time">
                    {h.tradeTime &&
                      "Traded " +
                        new Date(h.tradeTime).toLocaleString() +
                        " · "}
                    Fetched {new Date(h.quotedAt).toLocaleString()}
                  </small>
                )}
              </div>
            )}
          </article>
        );
      })}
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
  const [editor, setEditor] = useState<EditorState>();
  const [selling, setSelling] = useState<Holding>();
  const [selected, select] = useState<
    PurchaseRow | (Sale & Pick<Holding, "symbol" | "accountId">)
  >();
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
      toast.success(
        selected && "receivedCad" in selected
          ? "Sale reversed"
          : "Purchase removed",
      );
    },
    onError: (e) => toast.error(e.message),
  });
  const data = query.data;
  const [filter, setFilter] = useState("All");
  const [term, setTerm] = useState("");
  const scoped =
    data?.holdings.filter((h) => !account || String(h.accountId) === account) ||
    [];
  const matching = scoped.filter((h) =>
    [h.symbol, h.description, h.exchange, h.kind].some((x) =>
      x?.toLowerCase().includes(term.trim().toLowerCase()),
    ),
  );
  const counts = {
    All: matching.length,
    Holdings: matching.filter((h) => h.quantity !== "0").length,
    Sold: matching.filter((h) => h.quantity === "0").length,
  };
  const visible = matching.filter(
    (h) => filter === "All" || (filter === "Sold") === (h.quantity === "0"),
  );
  return (
    <>
      <PageTitle
        title="Portfolio"
        subtitle={
          data?.connected ? undefined : "Track your stocks and ETFs manually."
        }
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
        <button className="btn" disabled={!data} onClick={() => setEditor({})}>
          <Plus size={17} />
          Add purchase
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
          <PortfolioSummary rows={scoped} />
          <div className="portfolio-tools">
            <div className="segments" aria-label="Position status" role="group">
              {Object.entries(counts).map(([key, count]) => (
                <button
                  key={key}
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {key} <span>{count}</span>
                </button>
              ))}
            </div>
            <label className="portfolio-search">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search portfolio"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Ticker or name"
              />
            </label>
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
          </div>
          {!visible.length && !!data.holdings.length ? (
            <Empty title="No matching positions">
              <button
                className="text-link"
                onClick={() => {
                  setAccount("");
                  setFilter("All");
                  setTerm("");
                }}
              >
                Clear filters
              </button>
            </Empty>
          ) : visible.length === 0 ? (
            <Empty
              icon={ChartNoAxesCombined}
              title={
                account
                  ? "No holdings in this account"
                  : "Add your first stock or ETF"
              }
            >
              Enter a purchase date, units and price to start tracking your
              average cost.
            </Empty>
          ) : (
            ["CAD", "USD"].map((currency) => {
              const rows = visible.filter((h) => h.currency === currency);
              return rows.length ? (
                <CurrencyGroup
                  key={currency}
                  sell={setSelling}
                  undo={(sale, h) =>
                    select({
                      ...sale,
                      symbol: h.symbol,
                      accountId: h.accountId,
                    })
                  }
                  rows={rows}
                  names={accounts}
                  edit={setEditor}
                  remove={select}
                />
              ) : null;
            })
          )}
          {selling && (
            <SaleEditor
              holding={selling}
              account={accounts.get(selling.accountId ?? -1)}
              close={() => setSelling(undefined)}
              saved={() => {
                setSelling(undefined);
                toast.success("Sale recorded");
              }}
            />
          )}
          {editor && (
            <HoldingEditor
              connected={data.connected}
              accounts={accounts}
              editor={editor}
              close={() => setEditor(undefined)}
              saved={() => {
                setEditor(undefined);
                setAccount("");
                setFilter("All");
                setTerm("");
                toast.success("Purchase saved");
                if (data.connected && !refresh.isPending) refresh.mutate();
              }}
            />
          )}
          {selected && (
            <Confirm
              title={
                "receivedCad" in selected
                  ? "Undo " + selected.symbol + " sale?"
                  : "Remove " + selected.symbol + "?"
              }
              detail={
                "receivedCad" in selected
                  ? `Restore ${selected.quantity} units sold on ${selected.date}?${selected.accountId ? " This will deduct " + money(Number(selected.receivedCad)) + " CAD from the account." : ""}`
                  : `Remove ${selected.quantity} units at ${selected.cost} ${selected.currency} (${selected.purchaseDate || "opening position"})? ${selected.accountId && selected.paidCad ? `This will return ${money(Number(selected.paidCad))} CAD to the account.` : "Cash will stay unchanged."}`
              }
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
