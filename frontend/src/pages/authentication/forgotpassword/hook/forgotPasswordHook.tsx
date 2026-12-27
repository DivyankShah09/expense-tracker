import { useMutation } from "@tanstack/react-query";
import { ApiEndpoints } from "../../../../utils/api-endpoints";

// Keep credentials out of the shared Axios error logger and mutation history.
async function submit(path: string, body: object, expected: number) {
  const base = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/$/, "");
  const response = await fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
  });
  if (response.status === 429)
    throw new Error("Please wait a minute before trying again.");
  if (response.status === 400 && path === ApiEndpoints.RESET_PASSWORD) {
    throw new Error("This link is invalid or expired. Request a new link.");
  }
  if (response.status !== expected)
    throw new Error("Could not complete your request. Please try again.");
}

export const useForgotPassword = () =>
  useMutation({
    mutationFn: (email: string) =>
      submit(ApiEndpoints.FORGOT_PASSWORD, { email }, 202),
    retry: false,
  });

export const resetPassword = (token: string, password: string) =>
  submit(ApiEndpoints.RESET_PASSWORD, { token, password }, 204);
