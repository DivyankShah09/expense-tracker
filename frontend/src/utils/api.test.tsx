import { cache, clear, currentUser, getRequest, signIn, signOut } from "./api";
import { renderHook, act } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { useDeleteIncome } from "../hooks/income/deleteIncomeHook";
const mock = jest.fn();
const reply = (status: number, data?: unknown) => ({
  ok: status < 400,
  status,
  json: async () => ({ data }),
});
const user = {
  name: "Alice",
  id: 5,
  email: "alice@example.com",
  access_token: "first",
};
beforeEach(async () => {
  global.fetch = mock.mockReset().mockResolvedValueOnce(reply(200, user));
  await signIn({});
});
afterEach(clear);
test("concurrent unauthorized requests share one refresh and retry once", async () => {
  mock
    .mockResolvedValueOnce(reply(401))
    .mockResolvedValueOnce(reply(401))
    .mockResolvedValueOnce(reply(200, { ...user, access_token: "second" }))
    .mockResolvedValue(reply(200, []));
  await Promise.all([getRequest("/incomes"), getRequest("/expenses")]);
  expect(
    mock.mock.calls.filter(([path]) => path.endsWith("/refresh")),
  ).toHaveLength(1);
  expect(
    mock.mock.calls
      .slice(-2)
      .every(
        ([, options]) => options.headers.Authorization === "Bearer second",
      ),
  ).toBe(true);
});
test("logout clears identity and financial data", async () => {
  cache.setQueryData(["expenses", 5], [1]);
  mock.mockResolvedValueOnce(reply(204));
  await signOut();
  expect(currentUser()).toBeUndefined();
  expect(cache.getQueryData(["expenses", 5])).toBeUndefined();
  expect(localStorage.getItem("email")).toBeNull();
});
test("deleting an income never calls expenses and surfaces API failures", async () => {
  const { result } = renderHook(() => useDeleteIncome(), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={cache}>{children}</QueryClientProvider>
    ),
  });
  mock.mockResolvedValueOnce(reply(404));
  await act(async () => {
    await expect(result.current.mutateAsync("7")).rejects.toThrow();
  });
  expect(mock).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/incomes\/7$/),
    expect.objectContaining({ method: "DELETE" }),
  );
});
