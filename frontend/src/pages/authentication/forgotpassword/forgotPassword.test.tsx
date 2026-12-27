import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import ForgotPassword, { ResetPassword } from "./forgotPassword";

const token = "a".repeat(64);
function page(reset = false) {
  window.history.replaceState(
    {},
    "",
    reset ? "/reset-password#token=" + token : "/forgot-password",
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BrowserRouter>
        {reset ? <ResetPassword /> : <ForgotPassword />}
      </BrowserRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  Object.assign(global, { fetch: jest.fn() });
  localStorage.clear();
});

test("requests a link with only an email", async () => {
  (fetch as jest.Mock).mockResolvedValue({ status: 202 });
  page();
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "test@example.com" },
  });
  fireEvent.click(screen.getByText("Send reset link"));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "If an account matches",
  );
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/forgot-password$/),
    expect.objectContaining({
      body: JSON.stringify({ email: "test@example.com" }),
    }),
  );
});

test("removes the token, checks confirmation and returns to login after success", async () => {
  (fetch as jest.Mock).mockResolvedValue({ status: 204 });
  localStorage.setItem("token", "old");
  page(true);
  expect(window.location.hash).toBe("");
  const password = "Example1!";
  fireEvent.change(screen.getByLabelText("New password"), {
    target: { value: password },
  });
  const confirm = screen.getByLabelText("Confirm password");
  fireEvent.change(confirm, { target: { value: "different" } });
  fireEvent.click(screen.getByText("Update password"));
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.change(confirm, { target: { value: password } });
  fireEvent.click(screen.getByText("Update password"));
  await waitFor(() => expect(window.location.pathname).toBe("/login"));
  expect(localStorage.getItem("token")).toBeNull();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/reset-password$/),
    expect.objectContaining({ body: JSON.stringify({ token, password }) }),
  );
});

test("offers a replacement link when a reset is rejected", async () => {
  (fetch as jest.Mock).mockResolvedValue({ status: 400 });
  page(true);
  for (const label of ["New password", "Confirm password"]) {
    fireEvent.change(screen.getByLabelText(label), {
      target: { value: "Example2!" },
    });
  }
  fireEvent.click(screen.getByText("Update password"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "invalid or expired",
  );
  expect(screen.getByText("Request a new link")).toHaveAttribute(
    "href",
    "/forgot-password",
  );
});

test("rejects matching passwords without a required symbol", () => {
  page(true);
  for (const label of ["New password", "Confirm password"]) {
    fireEvent.change(screen.getByLabelText(label), {target: {value: "Example12345"}});
  }
  fireEvent.click(screen.getByText("Update password"));
  expect(screen.getByRole("alert")).toHaveTextContent("8–15 characters");
  expect(fetch).not.toHaveBeenCalled();
});
