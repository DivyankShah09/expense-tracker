import { cache, clear, currentUser, getRequest, signIn, signOut } from "./api";
import { renderHook, act } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  useDeleteTransaction,
  useSaveTransaction,
} from "../hooks/transactions";
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={cache}>{children}</QueryClientProvider>
);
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
  const { result } = renderHook(useDeleteTransaction, { wrapper });
  mock.mockResolvedValueOnce(reply(404));
  await act(async () => {
    await expect(
      result.current.mutateAsync({ kind: "incomes", id: 7 }),
    ).rejects.toThrow();
  });
  expect(mock).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/incomes\/7$/),
    expect.objectContaining({ method: "DELETE" }),
  );
});

test.each([
  ["incomes", undefined, "POST", "/incomes", { sourceId: 2 }],
  ["incomes", "4", "PATCH", "/incomes/4", { sourceId: null }],
  ["expenses", undefined, "POST", "/expenses", { category: "food" }],
  ["expenses", "7", "PATCH", "/expenses/7", { category: "food" }],
  [
    "expenses",
    undefined,
    "POST",
    "/recurring-expenses",
    { category: "food", frequency: "monthly" },
  ],
] as const)(
  "routes %s writes to %s via %s %s",
  async (kind, id, method, path, extra) => {
    const { result } = renderHook(() => useSaveTransaction(kind, id), {
      wrapper,
    });
    const fields = {
      title: "Test",
      description: "",
      amount: 25,
      date: "2026-01-01",
      accountId: 1,
      ...extra,
    };
    mock.mockResolvedValueOnce(reply(200, { id: 1 }));
    await act(async () => {
      await result.current.mutateAsync(fields);
    });
    const [url, options] = mock.mock.calls.at(-1)!;
    expect(url.endsWith(path)).toBe(true);
    expect(options.method).toBe(method);
    expect(JSON.parse(options.body)).toEqual(fields);
  },
);
