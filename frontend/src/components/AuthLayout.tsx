import { ReactNode } from "react";
import { WalletArt } from "./home/WalletArt";
import { Header } from "../views/Header";
export function AuthLayout({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="public">
      <Header />
      <main className="auth-layout">
        <aside>
          <WalletArt />
          <h2>
            Your money, <em>in focus.</em>
          </h2>
        </aside>
        <section className="auth">
          <h1>{title}</h1>
          {hint && <p>{hint}</p>}
          {children}
        </section>
      </main>
    </div>
  );
}
