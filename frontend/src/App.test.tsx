import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { PrivateRoutes } from "./components/PrivateRoutes";
import { clear } from "./utils/api";
jest.mock("./components/sidebar/SideBar", () => () => null);
function open() {
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route path="/login" element={<p>Sign in here</p>} />
        <Route element={<PrivateRoutes />}>
          <Route path="/dashboard" element={<p>Private account</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}
afterEach(clear);
test("a stale browser token cannot open a private route", async () => {
  localStorage.setItem("token", "obsolete");
  global.fetch = jest
    .fn()
    .mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });
  open();
  expect(await screen.findByText("Sign in here")).toBeInTheDocument();
  expect(screen.queryByText("Private account")).toBeNull();
  expect(localStorage.getItem("token")).toBeNull();
});
test("a reload restores a session through the refresh cookie", async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: {
          id: 1,
          name: "Alice",
          email: "alice@example.com",
          access_token: "access",
        },
      }),
    });
  open();
  expect(await screen.findByText("Private account")).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/auth\/refresh$/),
    expect.objectContaining({ credentials: "include" }),
  );
  expect(localStorage.getItem("token")).toBeNull();
});
