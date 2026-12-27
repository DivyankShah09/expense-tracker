import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeToggle, Field, money, dateLabel } from "./ui";
test("theme switch follows the device until manually changed and survives remounts", () => {
  const original = window.matchMedia;
  window.matchMedia = jest.fn().mockReturnValue({ matches: true });
  const first = render(<ThemeToggle />);
  expect(document.documentElement.dataset.theme).toBe("dark");
  fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
  expect(localStorage.getItem("et.theme")).toBe("light");
  first.unmount();
  render(<ThemeToggle />);
  expect(document.documentElement.dataset.theme).toBe("light");
  fireEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
  localStorage.removeItem("et.theme");
  window.matchMedia = original;
});
test("showing a password keeps the field value and doesn't submit the form", () => {
  const submit = jest.fn();
  render(
    <form onSubmit={submit}>
      <Field type="password" label="Password" defaultValue="test" />
    </form>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(screen.getByDisplayValue("test")).toHaveAttribute("type", "text");
  expect(submit).not.toHaveBeenCalled();
});
test("formats transaction amounts and calendar dates", () => {
  expect(money(-1234.5)).toBe("−$1,234.50");
  expect(dateLabel("2024-02-29")).toBe("Feb 29, 2024");
});
