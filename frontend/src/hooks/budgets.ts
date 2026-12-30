import { useQuery } from "@tanstack/react-query";
import { currentUser, getRequest } from "../utils/api";
import type { ApiSuccessResponse } from "../model/api-success-response";

export type Budget = {
  id: number;
  category: string | null;
  period: string;
  amount: number;
  spent: number;
  carried: number;
  repeating: boolean;
  rollover: boolean;
  threshold: number;
  notes: string;
};
export type Plan = { spent: number; budgets: Budget[] };
export const params = (period: string, account = "") =>
  "?period=" +
  period +
  (account ? "&accountId=" + encodeURIComponent(account) : "");
export const limit = (b: Budget) =>
  Math.round((b.amount + b.carried) * 100) / 100;
export const usage = (b: Budget) =>
  (Math.round(b.spent * 100) * 100) / Math.round(limit(b) * 100);
export const status = (b: Budget) => {
  const pct = usage(b);
  if (pct > 100) return "Over budget";
  if (pct === 100) return "Limit reached";
  if (pct >= b.threshold) return "Near limit";
  return pct >= 60 ? "On track" : "Comfortable";
};
export function useBudget(period: string, account = "", enabled = true) {
  return useQuery({
    queryKey: ["budgets", currentUser(), period, account],
    enabled: enabled && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(period),
    queryFn: async () =>
      (
        await getRequest<ApiSuccessResponse<Plan>>(
          "/budgets" + params(period, account),
        )
      ).data.data,
  });
}
