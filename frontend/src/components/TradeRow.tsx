import { Link } from "react-router-dom";
import { ChartNoAxesCombined, ArrowUpRight } from "lucide-react";
import { dateLabel, money } from "./ui";
import type { AccountTrade } from "../hooks/transactions";

export function TradeRow({
  trade,
  account,
  overview = false,
}: {
  trade: AccountTrade;
  account?: string;
  overview?: boolean;
}) {
  const sale = trade.kind === "sale";
  const label = trade.asset + (sale ? " sale" : " purchase");
  const amount =
    trade.amountCad === null
      ? "No cash change"
      : (sale ? "+" : "−") + money(Number(trade.amountCad)) + " CAD";
  const details =
    trade.quantity +
    " units" +
    (trade.amountUsd !== null
      ? " · " + money(Number(trade.amountUsd)) + " USD"
      : trade.amountCad === null
        ? " · " + money(Number(trade.unitTotal)) + " CAD"
        : "");
  return (
    <div className={overview ? "transaction" : "movement"}>
      <span className="badge">
        <ChartNoAxesCombined />
      </span>
      <div className="row-name">
        {!overview && (
          <small>
            {dateLabel(trade.date)} · {label}
          </small>
        )}
        <strong>
          {trade.symbol} · {sale ? "Sold" : "Bought"} {details}
        </strong>
        <small className="source-account">{account}</small>
      </div>
      {overview && (
        <>
          <span className="row-cat">{label}</span>
          <time>{dateLabel(trade.date)}</time>
        </>
      )}
      <strong className={"row-price" + (sale ? " positive" : "")}>
        {amount}
      </strong>
      <div className="row-actions">
        <Link
          className="icon"
          aria-label={"View " + trade.symbol + " in portfolio"}
          to="/portfolio"
        >
          <ArrowUpRight />
        </Link>
      </div>
    </div>
  );
}
