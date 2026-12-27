import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Repeat2,
  WalletCards,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Header } from "../../views/Header";
import { WalletArt } from "../../components/home/WalletArt";
import { Brand } from "../../components/ui";
export default function Home() {
  const signed = localStorage.getItem("et.account");
  return (
    <div className="public">
      <Header home />
      <main className="landing">
        <section className="hero">
          <div className="pitch">
            <span className="eyebrow">
              <i />
              Personal finance
            </span>
            <h1>
              Your money,
              <br />
              <em>in focus.</em>
            </h1>
            <p>
              Track income, see where you spend, and stay ahead of recurring
              bills. All in one place.
            </p>
            <div className="actions">
              <Link
                className="btn hero-btn"
                to={signed ? "/dashboard" : "/signup"}
              >
                {signed ? "Open dashboard" : "Start tracking"}
                <ArrowRight />
              </Link>
              {!signed && (
                <Link className="text-link" to="/login">
                  Log in <ArrowUpRight />
                </Link>
              )}
            </div>
          </div>
          <WalletArt />
        </section>
        <section className="features" aria-label="Features">
          {[
            {
              icon: WalletCards,
              title: "Track every transaction",
              body: "Log income and expenses, then find any entry by date, amount, or category.",
            },
            {
              icon: ChartNoAxesCombined,
              title: "See spending patterns",
              body: "Compare monthly cash flow and explore your biggest spending categories.",
            },
            {
              icon: Repeat2,
              title: "Stay on top of bills",
              body: "Schedule repeating expenses and pause or resume them whenever you need.",
            },
          ].map(({ icon: Icon, title, body }) => (
            <article key={title}>
              <span className="badge">
                <Icon />
              </span>
              <div>
                <h2>{title}</h2>
                <p>{body}</p>
              </div>
            </article>
          ))}
        </section>
      </main>
      <footer>
        <Brand />
        <span>© {new Date().getFullYear()} Expense Tracker</span>
      </footer>
    </div>
  );
}
