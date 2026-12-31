import {
  useState,
  useEffect,
  ReactNode,
  InputHTMLAttributes,
  useRef,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Wallet,
  Plus,
  Utensils,
  ShoppingBag,
  ShoppingBasket,
  Ticket,
  HandHeart,
  Car,
  Plug,
  Receipt,
  Landmark,
  Shapes,
  LucideIcon,
  X,
} from "lucide-react";

export function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/mark.svg" alt="" width="37" height="37" />
      Expense Tracker
    </Link>
  );
}
export function ThemeToggle() {
  const [dark, setDark] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const sync = () => {
      const theme =
        localStorage.getItem("et.theme") || (media?.matches ? "dark" : "light");
      document.documentElement.dataset.theme = theme;
      setDark(theme === "dark");
    };
    sync();
    media?.addEventListener?.("change", sync);
    window.addEventListener("storage", sync);
    return () => {
      media?.removeEventListener?.("change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      className="icon theme"
      title={label}
      aria-label={label}
      onClick={() => {
        const theme = dark ? "light" : "dark";
        document.documentElement.dataset.theme = theme;
        localStorage.setItem("et.theme", theme);
        setDark(!dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function PageTitle({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-title">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="actions">{children}</div>
    </header>
  );
}
export function AddLink({ income = false }: { income?: boolean }) {
  return (
    <Link
      className={income ? "btn outline" : "btn"}
      to={income ? "/add-income" : "/add-expense"}
    >
      <Plus />
      Add {income ? "income" : "expense"}
    </Link>
  );
}
export function Empty({
  title,
  children,
  icon: Icon = Wallet,
}: {
  title: string;
  children?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="empty">
      <span className="badge">
        <Icon />
      </span>
      <strong>{title}</strong>
      {children}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading" role="status">
      Loading…
    </div>
  );
}
export function Back({ to, label }: { to: string; label: string }) {
  return (
    <Link className="back" to={to}>
      <ArrowLeft />
      {label}
    </Link>
  );
}
export function Field({
  label,
  type,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const [show, setShow] = useState(false);
  const reveal = show ? "Hide password" : "Show password";
  return (
    <label className="field">
      {label}
      <span className="control">
        <input {...props} type={type === "password" && show ? "text" : type} />
        {type === "password" && (
          <button
            type="button"
            className="icon"
            aria-label={reveal}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        )}
      </span>
    </label>
  );
}
export function Confirm({
  title,
  detail,
  onClose,
  onConfirm,
  busy,
}: {
  title: string;
  detail: string;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="confirm-title">
      <div className="split">
        <h2 id="confirm-title">{title}</h2>
        <button className="icon" onClick={onClose} aria-label="Close">
          <X />
        </button>
      </div>
      <p>{detail}</p>
      <div className="actions">
        <button className="btn outline" onClick={onClose}>
          Keep it
        </button>
        <button className="btn danger" onClick={onConfirm} disabled={busy}>
          Confirm
        </button>
      </div>
    </dialog>
  );
}
const icons: Record<string, LucideIcon> = {
  bills: Receipt,
  appliances: Plug,
  fashion: ShoppingBag,
  grocery: ShoppingBasket,
  entertainment: Ticket,
  transportation: Car,
  dining_out: Utensils,
  loans_debts: Landmark,
  donations: HandHeart,
  miscellaneous: Shapes,
};
export function CategoryIcon({ name }: { name?: string }) {
  const Icon = name ? icons[name] || ArrowUpRight : ArrowDownLeft;
  return (
    <span
      className={
        "badge " + (name ? "tint" + (Object.keys(icons).indexOf(name) % 5) : "")
      }
    >
      <Icon />
    </span>
  );
}
export const labelOf = (value: string) =>
  value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const compactDollars = new Intl.NumberFormat("en-CA", {
  notation: "compact",
  maximumFractionDigits: 1,
});
export const compactMoneyFromCents = (cents: number) =>
  "$" + compactDollars.format(cents / 100);
const dollars = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const money = (value: number) =>
  (value < 0 ? "−" : "") + "$" + dollars.format(Math.abs(value));
export const dateLabel = (day: string) =>
  new Date(day.slice(0, 10) + "T12:00:00").toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
