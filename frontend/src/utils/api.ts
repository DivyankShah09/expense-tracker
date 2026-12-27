import { QueryClient, QueryCache } from "@tanstack/react-query";
import { toast } from "react-toastify";

const base = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/$/, "");
export const cache = new QueryClient({
  defaultOptions: { queries: { retry: false } },
  queryCache: new QueryCache({ onError: (e) => toast.error(e.message) }),
});
type Session = {
  id: number;
  email: string;
  name: string;
  access_token: string;
};
let session: Session | undefined;
let pending: Promise<void> | undefined;
let epoch = 0;
export const currentUser = () => session?.id;
const marker = "et.account";
export const displayName = () => session?.name || "";

export function clear() {
  epoch++;
  session = undefined;
  cache.clear();
  for (const key of ["token", "userId", "name", "email", marker])
    localStorage.removeItem(key);
}
export function endSession() {
  clear();
  window.location.replace("/login");
}
function accept(next: Session) {
  session = next;

  localStorage.setItem(marker, String(next.id));
}
window.addEventListener("storage", (event) => {
  if (
    event.key === marker &&
    session &&
    String(session.id) !== event.newValue
  ) {
    session = undefined;
    epoch++;
    cache.clear();
    window.location.replace("/login");
  }
});
for (const key of ["token", "userId", "name", "email"])
  localStorage.removeItem(key);

async function send(
  path: string,
  method: string,
  body?: unknown,
  token?: string,
) {
  const headers: Record<string, string> = { "X-Expense-Client": "web" };
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(base + path, {
    method,
    headers,
    signal: AbortSignal.timeout?.(30000),
    credentials: path.startsWith("/auth/") ? "include" : "omit",
    redirect: "error",
    body: JSON.stringify(body),
  });
  const payload =
    response.status === 204 ? null : await response.json().catch(() => null);
  return { response, payload };
}
function failure(status: number, payload: any) {
  return new Error(
    status === 429
      ? "Too many requests. Please wait a minute."
      : payload?.message || "Request failed. Please try again.",
  );
}
async function locked<T>(job: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request("et.session", job);
  return job();
}
function refresh() {
  if (!pending) {
    const attempt = epoch;
    const owner = session?.id;
    pending = locked(async () => {
      if (epoch !== attempt) throw new Error("Session changed");
      const { response, payload } = await send("/auth/refresh", "POST");
      if (epoch !== attempt) throw new Error("Session changed");
      if (
        !response.ok ||
        !payload?.data ||
        (owner && owner !== payload.data.id)
      ) {
        if (response.status === 401 || response.ok) clear();
        throw failure(response.status, payload);
      }
      accept(payload.data);
    }).finally(() => {
      pending = undefined;
    });
  }
  return pending;
}
export async function restore() {
  if (!session) await refresh();
}
export async function signOut() {
  await locked(async () => {
    const { response, payload } = await send("/auth/logout", "POST");
    if (!response.ok) throw failure(response.status, payload);
    clear();
  });
}
export async function signIn(body: unknown) {
  return locked(async () => {
    const { response, payload } = await send("/auth/login", "POST", body);
    if (!response.ok) throw failure(response.status, payload);
    clear();
    accept(payload.data);
  });
}
async function request<T>(path: string, method: string, body?: unknown) {
  const auth = path.startsWith("/auth/");
  const original = session;
  const attempt = epoch;
  if (!auth && !original) throw new Error("Please sign in.");
  let result = await send(
    path,
    method,
    body,
    auth ? undefined : original?.access_token,
  );
  if (!auth && result.response.status === 401 && attempt === epoch) {
    try {
      if (session === original) await refresh();
      if (attempt !== epoch || session?.id !== original?.id)
        throw new Error("Session changed");
      result = await send(path, method, body, session?.access_token);
    } catch (error) {
      if (!session) window.location.replace("/login");
      throw error;
    }
    if (result.response.status === 401 && attempt === epoch) endSession();
  }
  if (attempt !== epoch) throw new Error("Session changed");
  if (!result.response.ok)
    throw failure(result.response.status, result.payload);
  if (!auth && method !== "GET")
    void cache.invalidateQueries({ refetchType: "active" });
  return { data: result.payload as T };
}
export const getRequest = <T>(path: string) => request<T>(path, "GET");
export const postRequest = <T>(path: string, data: unknown) =>
  request<T>(path, "POST", data);
export const patchRequest = <T>(path: string, data: unknown) =>
  request<T>(path, "PATCH", data);
export const deleteRequest = <T>(path: string) => request<T>(path, "DELETE");
