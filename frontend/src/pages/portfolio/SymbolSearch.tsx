import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { currentUser, getRequest } from "../../utils/api";
import type { Security } from "./model";

type Listing = Omit<Security, "accountId"> & {
  symbolId: number;
  description: string;
  exchange: string;
};
type Preview = {
  price: number;
  delayed: boolean | null;
  tradeTime: string | null;
};

export function SymbolSearch({
  initial,
  connected,
  currency,
  onPick,
}: {
  initial?: string;
  connected: boolean;
  currency: Security["currency"];
  onPick: (item: Listing) => void;
}) {
  const [text, setText] = useState(initial ?? "");
  const [manual, setManual] = useState(!connected);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [active, setActive] = useState(-1);
  const [selected, setSelected] = useState<Listing>();
  const input = text.trim();
  const needsSelection = !manual && !selected && text !== initial;
  useEffect(() => {
    const timer = setTimeout(() => setTerm(input), 300);
    return () => clearTimeout(timer);
  }, [input]);
  const search = useQuery({
    queryKey: ["symbol-search", currentUser(), term.toUpperCase()],
    enabled: open && !manual && !!term && term === input,
    staleTime: 300000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () =>
      (
        await getRequest<{ data: Listing[] }>(
          "/portfolio/search?q=" + encodeURIComponent(term),
        )
      ).data.data,
  });
  const preview = useQuery({
    queryKey: ["symbol-preview", currentUser(), selected?.symbolId],
    enabled: !!selected && selected.currency === currency,
    staleTime: 30000,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () =>
      (
        await getRequest<{ data: Preview | null }>(
          "/portfolio/preview/" + selected!.symbolId,
        )
      ).data.data,
  });
  const list = term === input ? (search.data ?? []) : [];
  const expanded = open && !manual && !!input;
  function pick(item: Listing) {
    setSelected(item);
    setText(item.symbol);
    setOpen(false);
    setActive(-1);
    onPick(item);
  }
  useEffect(() => {
    if (expanded && active >= 0)
      document
        .getElementById("symbol-" + active)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, expanded]);
  return (
    <div className="symbol-search">
      <div className="split">
        <label htmlFor="ticker">
          {manual ? "Ticker symbol" : "Ticker symbol or company name"}
        </label>
        {connected && (
          <button
            type="button"
            className="text-link"
            onClick={() => {
              setManual(!manual);
              setSelected(undefined);
              setOpen(false);
              setActive(-1);
            }}
          >
            {manual ? "Search Questrade" : "Enter manually"}
          </button>
        )}
      </div>
      <input
        id="ticker"
        autoComplete="off"
        value={text}
        required
        maxLength={manual ? 24 : 80}
        name="symbol"
        placeholder={manual ? "VFV.TO or AAPL" : "Search Apple, AAPL or VFV.TO"}
        pattern={needsSelection ? "(?!)" : "[A-Za-z0-9][A-Za-z0-9.\\-]{0,23}"}
        title={
          needsSelection
            ? "Choose a result or select Enter manually."
            : "Enter a valid ticker."
        }
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? "symbol-options" : undefined}
        aria-activedescendant={
          expanded && list[active] ? "symbol-" + active : undefined
        }
        onFocus={() => {
          if (!selected && text !== initial) setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setSelected(undefined);
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={(e) => {
          if (manual) return;
          if (e.key === "Escape" && expanded) {
            e.preventDefault();
            setOpen(false);
            setActive(-1);
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            if (list.length)
              setActive(
                e.key === "ArrowDown"
                  ? (active + 1) % list.length
                  : active <= 0
                    ? list.length - 1
                    : active - 1,
              );
          }
          if (e.key === "Enter" && expanded) {
            e.preventDefault();
            if (list[active]) pick(list[active]);
            else if (list[0]?.symbol === input.toUpperCase()) pick(list[0]);
          }
        }}
      />
      {expanded && (
        <div
          className="symbol-options"
          id="symbol-options"
          role="listbox"
          aria-label="Questrade results"
        >
          {term !== input || search.isLoading ? (
            <small>Searching…</small>
          ) : search.isError ? (
            <small>Search unavailable. Enter the ticker manually.</small>
          ) : !list.length ? (
            <small>
              No matching stocks or ETFs. Try a ticker or enter manually.
            </small>
          ) : (
            list.map((item, i) => (
              <button
                type="button"
                key={item.symbolId}
                id={"symbol-" + i}
                role="option"
                aria-selected={i === active}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
              >
                <strong>{item.symbol}</strong>
                <small>
                  {item.exchange} · {item.currency} · {item.kind}
                </small>
                <span>{item.description}</span>
              </button>
            ))
          )}
        </div>
      )}
      {selected && currency === selected.currency ? (
        <small role="status">
          {selected.description} · {selected.exchange}
          <br />
          {preview.data
            ? `Last trade: ${preview.data.price} ${currency}${preview.data.delayed ? " (delayed)" : ""}${preview.data.tradeTime ? " · " + new Date(preview.data.tradeTime).toLocaleString() : ""}`
            : preview.isLoading
              ? "Loading reference price…"
              : "Reference price unavailable"}
        </small>
      ) : (
        manual && (
          <small>Include the exchange suffix for Canadian listings.</small>
        )
      )}
    </div>
  );
}
