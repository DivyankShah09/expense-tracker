import { currentUser } from "../../utils/api";
import { useQuery } from "@tanstack/react-query";
import { ApiSuccessResponse } from "../../model/api-success-response";
import { ApiEndpoints } from "../../utils/api-endpoints";
import { getRequest } from "../../utils/api";
import { ReactQueryNames } from "../../utils/react-query-names";

import { Expense } from "../../interfaces/Expense";

export const useGetExpenseById = (id: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: [ReactQueryNames.GET_EXPENSE, currentUser(), id],
    enabled,
    queryFn: async () => {
      const res = await getRequest<ApiSuccessResponse<Expense>>(
        ApiEndpoints.GET_EXPENSE + "/" + id,
      );
      const item = res.data.data;
      return { data: { ...item, date: String(item.date).slice(0, 10) } };
    },
  });
export const useGetExpenses = (year?: string, enabled = true) =>
  useQuery({
    enabled,
    queryKey: [ReactQueryNames.GET_EXPENSE_BY_USERID, currentUser(), year],
    queryFn: async () => {
      const res = await getRequest<ApiSuccessResponse<Expense[]>>(
        ApiEndpoints.GET_EXPENSE + (year ? "?year=" + year : ""),
      );
      return { data: res.data.data };
    },
  });
