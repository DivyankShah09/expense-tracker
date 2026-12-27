import { currentUser } from "../../utils/api";
import { useQuery } from "@tanstack/react-query";
import { ApiSuccessResponse } from "../../model/api-success-response";
import { ApiEndpoints } from "../../utils/api-endpoints";
import { getRequest } from "../../utils/api";
import { ReactQueryNames } from "../../utils/react-query-names";

import { Income } from "../../interfaces/Income";

export const useGetIncomeById = (id: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: [ReactQueryNames.GET_INCOME, currentUser(), id],
    enabled,
    queryFn: async () => {
      const res = await getRequest<ApiSuccessResponse<Income>>(
        ApiEndpoints.GET_INCOME + "/" + id,
      );
      const item = res.data.data;
      return { data: { ...item, date: String(item.date).slice(0, 10) } };
    },
  });
export const useGetIncomes = (year?: string, enabled = true) =>
  useQuery({
    enabled,
    queryKey: [ReactQueryNames.GET_INCOME_BY_USERID, currentUser(), year],
    queryFn: async () => {
      const res = await getRequest<ApiSuccessResponse<Income[]>>(
        ApiEndpoints.GET_INCOME + (year ? "?year=" + year : ""),
      );
      return { data: res.data.data };
    },
  });
