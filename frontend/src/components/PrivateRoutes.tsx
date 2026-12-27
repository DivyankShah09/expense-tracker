import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { currentUser, restore } from "../utils/api";
import SideBar from "./sidebar/SideBar";
export function PrivateRoutes() {
  const [state, setState] = useState(currentUser() ? "ready" : "loading");
  useEffect(() => {
    let alive = true;
    restore().then(
      () => {
        if (alive) setState("ready");
      },
      () => {
        if (alive) setState("expired");
      },
    );
    return () => {
      alive = false;
    };
  }, []);
  if (state === "loading")
    return (
      <p className="loading" role="status">
        Checking session…
      </p>
    );
  if (state === "expired" || !currentUser())
    return <Navigate replace to="/login" />;
  return (
    <div className="workspace">
      <SideBar />
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
