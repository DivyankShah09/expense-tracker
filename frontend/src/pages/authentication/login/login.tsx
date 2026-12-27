import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Field } from "../../../components/ui";
import { AuthLayout } from "../../../components/AuthLayout";
import { useLogin } from "./hook/loginHook";
export default function Login() {
  const login = useLogin(),
    navigate = useNavigate();
  return (
    <AuthLayout title="Welcome back" hint="Log in to view your finances.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          login.mutate(
            { email: data.get("email"), password: data.get("password") },
            { onSuccess: () => navigate("/dashboard", { replace: true }) },
          );
        }}
      >
        <Field
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
        />
        <Field
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
        />
        <Link className="forgot" to="/forgot-password">
          Forgot password?
        </Link>
        {login.isError && <p role="alert">{login.error.message}</p>}
        <button className="btn" disabled={login.isPending}>
          {login.isPending ? "Logging in…" : "Login"}
          <ArrowRight />
        </button>
      </form>
      <p className="alternate">
        New here? <Link to="/signup">Create an account</Link>
      </p>
    </AuthLayout>
  );
}
