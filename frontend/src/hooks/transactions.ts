import { useMutation, useQuery } from "@tanstack/react-query";
import type { Expense } from "../interfaces/Expense";
import type { Income } from "../interfaces/Income";
import type { ApiSuccessResponse } from "../model/api-success-response";
import {
  currentUser,
  deleteRequest,
  getRequest,
  patchRequest,
  postRequest,
} from "../utils/api";

type Records = { incomes: Income; expenses: Expense };
type Kind = keyof Records;

export function useTransactions<K extends Kind>(kind: K, year?: string) {
  return useQuery({
    queryKey: [kind, currentUser(), year],
    queryFn: async () => {
      const path = "/" + kind + (year ? "?year=" + year : "");
      const response = await getRequest<ApiSuccessResponse<Records[K][]>>(path);
      return response.data.data;
    },
  });
}

export function useTransaction(kind: Kind, id?: string) {
  return useQuery({
    queryKey: [kind, currentUser(), "detail", id],
    enabled: !!id,
    queryFn: async () => {
      const response = await getRequest<ApiSuccessResponse<Income | Expense>>(
        `/${kind}/${id}`,
      );
      return response.data.data;
    },
  });
}

export function useSaveTransaction(kind: Kind, id?: string) {
  return useMutation({
    mutationFn: (
      fields: Income | Expense | (Expense & { frequency: string }),
    ) => {
      if (id) return patchRequest(`/${kind}/${id}`, fields);
      if ("frequency" in fields)
        return postRequest("/recurring-expenses", fields);
      return postRequest("/" + kind, fields);
    },
  });
}

export function useDeleteTransaction() {
  return useMutation({
    mutationFn: ({ kind, id }: { kind: Kind; id: number }) =>
      deleteRequest(`/${kind}/${id}`),
  });
}

export type AccountTrade = {
  id: number;
  accountId: number;
  date: string;
  symbol: string;
  kind: "purchase" | "sale";
  asset: "Stock" | "ETF";
  quantity: string;
  amountCad: string | null;
  amountUsd: string | null;
  unitTotal: string;
};
export function useAccountTrades(year?: string) {
  return useQuery({
    queryKey: ["account-trades", currentUser(), year],
    queryFn: async () =>
      (
        await getRequest<ApiSuccessResponse<AccountTrade[]>>(
          "/portfolio/transactions" + (year ? "?year=" + year : ""),
        )
      ).data.data,
  });
}
