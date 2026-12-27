import { clear } from "../../../utils/api";
import { passwordError, passwordRequirements } from "../passwordPolicy";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { toast } from "react-toastify";
import { AuthLayout } from "../../../components/AuthLayout";
import { Field } from "../../../components/ui";
import { resetPassword, useForgotPassword } from "./hook/forgotPasswordHook";

const requestLink = <Link to="/forgot-password">Request a new link</Link>;
function RecoveryPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <AuthLayout title={title}>
      {children}
      <p className="alternate">
        <Link to="/login">Back to login</Link>
      </p>
    </AuthLayout>
  );
}
export default function ForgotPassword() {
  const request = useForgotPassword();
  if (request.isSuccess)
    return (
      <RecoveryPage title="Check your email">
        <p role="status">
          If an account matches that email, you’ll receive a link valid for 15
          minutes. Check your spam folder too.
        </p>
        <button className="text-link" onClick={() => request.reset()}>
          Try another email
        </button>
      </RecoveryPage>
    );
  return (
    <RecoveryPage title="Forgot password?">
      <p>Enter your account email to request a password reset link.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          request.mutate(
            String(new FormData(event.currentTarget).get("email")).trim(),
          );
        }}
      >
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
        />
        {request.isError && <p role="alert">{request.error.message}</p>}
        <button disabled={request.isPending} className="btn">
          {request.isPending ? "Sending…" : "Send reset link"}
        </button>
      </form>
    </RecoveryPage>
  );
}

export function ResetPassword() {
  const [token] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") || "",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname,
    );
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password"));
    const validationError = passwordError(
      password,
      String(data.get("confirm")),
    );
    if (validationError) return setError(validationError);
    setBusy(true);
    setError("");
    try {
      await resetPassword(token, password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Please try again.");
      setBusy(false);
      return;
    }
    clear();

    navigate("/login", { replace: true });
    toast.success("Password updated. Sign in with your new password.");
  }

  return (
    <RecoveryPage title="Reset password">
      {/^[a-f0-9]{64}$/.test(token) ? (
        <form onSubmit={save}>
          <p>
            {passwordRequirements} Changing your password signs you out on all
            devices.
          </p>
          <Field
            label="New password"
            required
            name="password"
            autoComplete="new-password"
            type="password"
          />
          <Field
            label="Confirm password"
            required
            name="confirm"
            autoComplete="new-password"
            type="password"
          />
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="btn">
            {busy ? "Updating…" : "Update password"}
          </button>
        </form>
      ) : (
        <p role="alert">
          Open the full link from your email or request another one.
        </p>
      )}
      <div className="alternate">{requestLink}</div>
    </RecoveryPage>
  );
}
