import Accounts from "./pages/accounts/Accounts";
import Schedules from "./pages/expense/schedules";
import {
  BrowserRouter as Router,
  Route,
  Routes,
  useLocation,
  Navigate,
} from "react-router-dom";
import "./App.css";
import Login from "./pages/authentication/login/login";
import { lazy, Suspense, useEffect } from "react";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import SignUp from "./pages/authentication/signup/signUp";
import AddIncome from "./pages/income/addIncome";
import AddExpense from "./pages/expense/addExpense";

import { PrivateRoutes } from "./components/PrivateRoutes";
import ListAllExpenses from "./pages/expense/listAllExpenses";
import ListAllIncomes from "./pages/income/listAllIncomes";
import ForgotPassword, {
  ResetPassword,
} from "./pages/authentication/forgotpassword/forgotPassword";
import Home from "./pages/home/Home";

const Portfolio = lazy(() => import("./pages/portfolio/Portfolio"));
const Budgets = lazy(() => import("./pages/budgets/Budgets"));
const Transfers = lazy(() => import("./pages/transfers/Transfers"));
const Dashboard = lazy(() => import("./pages/dashboard/dashboard"));
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
function App() {
  return (
    <Router>
      <ScrollReset />
      <ToastContainer
        position="bottom-right"
        autoClose={3500}
        hideProgressBar
      />
      <Suspense fallback={<p className="loading">Loading…</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route element={<PrivateRoutes />}>
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/transfers" element={<Transfers />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/add-income" element={<AddIncome />} />
            <Route path="/edit-income/:id" element={<AddIncome />} />
            <Route path="/add-expense" element={<AddExpense />} />
            <Route path="/edit-expense/:id" element={<AddExpense />} />
            <Route path="/recurring-expenses" element={<Schedules />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/list-all-expenses" element={<ListAllExpenses />} />
            <Route path="/list-all-incomes" element={<ListAllIncomes />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}
export default App;
