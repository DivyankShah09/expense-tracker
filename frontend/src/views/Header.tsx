import { Link } from "react-router-dom";
import { Brand, ThemeToggle } from "../components/ui";
export function Header({ home = false }: { home?: boolean }) {
  const signed = localStorage.getItem("et.account");
  return (
    <header className="public-nav">
      <Brand />
      <nav>
        <ThemeToggle />
        {home &&
          (signed ? (
            <Link className="btn" to="/dashboard">
              Dashboard
            </Link>
          ) : (
            <>
              <Link className="login-link" to="/login">
                Log in
              </Link>
              <Link className="btn" to="/signup">
                Get started
              </Link>
            </>
          ))}
      </nav>
    </header>
  );
}
