import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { toast } from "react-toastify";
import { Field } from "../../../components/ui";
import { AuthLayout } from "../../../components/AuthLayout";
import { passwordError, passwordRequirements } from "../passwordPolicy";
import { useSignUp } from "./hook/signUpHook";
export default function Signup() {
  const signup = useSignUp(),
    navigate = useNavigate();
  const [error, setError] = useState("");
  return (
    <AuthLayout
      title="Create your account"
      hint="Start tracking your income and spending."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const value = (key: string) => String(data.get(key));
          const problem = passwordError(value("password"), value("confirm"));
          setError(problem);
          if (problem) return;
          signup.mutate(
            {
              name: value("name"),
              email: value("email"),
              age: Number(value("age")),
              gender: value("gender"),
              password: value("password"),
            },
            {
              onSuccess: () => {
                toast.success("Account created. Log in to get started.");
                navigate("/login");
              },
            },
          );
        }}
      >
        <Field
          label="Name"
          name="name"
          required
          autoComplete="name"
          placeholder="Full name"
          maxLength={100}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
        <div className="pair">
          <Field
            label="Age"
            name="age"
            type="number"
            min={1}
            max={130}
            required
          />
          <Field label="Gender" name="gender" maxLength={50} required />
        </div>
        <Field
          label="Password"
          name="password"
          type="password"
          required
          autoComplete="new-password"
        />
        <small>{passwordRequirements}</small>
        <Field
          label="Confirm password"
          name="confirm"
          type="password"
          required
          autoComplete="new-password"
        />
        {(error || signup.error) && (
          <p role="alert">{error || signup.error?.message}</p>
        )}
        <button className="btn" disabled={signup.isPending}>
          {signup.isPending ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="alternate">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
