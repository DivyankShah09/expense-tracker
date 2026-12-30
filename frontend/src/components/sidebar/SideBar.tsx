import { NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Goal,
  Landmark,
  Globe,
  ArrowUpRight,
  ArrowDownLeft,
  Repeat2,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useState } from "react";
import { toast } from "react-toastify";
import { displayName, signOut } from "../../utils/api";
import { Brand, ThemeToggle } from "../ui";
const menu = [
  { path: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { path: "/list-all-expenses", label: "Expenses", icon: ArrowUpRight },
  { path: "/budgets", label: "Budgets", icon: Goal },
  { path: "/list-all-incomes", label: "Income", icon: ArrowDownLeft },
  { path: "/recurring-expenses", label: "Recurring", icon: Repeat2 },
  { path: "/transfers", label: "Foreign Transfers", icon: Globe },
  { path: "/accounts", label: "Accounts", icon: Landmark },
  { path: "/portfolio", label: "Portfolio", icon: ChartNoAxesCombined },
];
export default function SideBar() {
  const [collapsed, toggle] = useState(
    localStorage.getItem("et.nav") === "compact",
  );
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const logout = async () => {
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  };
  const name = displayName();
  return (
    <aside className={"rail" + (collapsed ? " compact" : "")}>
      <div className="rail-top">
        <Brand />
        <button
          className="icon collapse"
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          onClick={() => {
            localStorage.setItem("et.nav", collapsed ? "full" : "compact");
            toggle(!collapsed);
          }}
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </button>
      </div>
      <nav aria-label="Account">
        {menu.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              isActive ||
              (path === "/list-all-expenses" &&
                /^\/(add|edit)-expense/.test(pathname)) ||
              (path === "/list-all-incomes" &&
                /^\/(add|edit)-income/.test(pathname))
                ? "active"
                : ""
            }
            title={label}
            aria-label={label}
          >
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="rail-foot">
        <div className="preferences">
          <span>Appearance</span>
          <ThemeToggle />
        </div>
        <div className="identity">
          <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
          <strong>{name}</strong>
          <button
            className="icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={logout}
          >
            <LogOut />
          </button>
        </div>
      </div>
    </aside>
  );
}
