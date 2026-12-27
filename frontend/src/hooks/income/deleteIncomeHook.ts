import { useMutation } from "@tanstack/react-query";
import { ApiSuccessResponse } from "../../model/api-success-response";
import { ApiEndpoints } from "../../utils/api-endpoints";
import { deleteRequest } from "../../utils/api";
import { ReactQueryNames } from "../../utils/react-query-names";

interface DeleteIncomeResponse {
  id: number;
}

const callDeleteIncomeByIdApi = async (id: string | undefined) => {
  const response = await deleteRequest<
    ApiSuccessResponse<DeleteIncomeResponse>
  >(ApiEndpoints.GET_INCOME + "/" + id);
  return response;
};

export const useDeleteIncome = () => {
  return useMutation({
    mutationFn: callDeleteIncomeByIdApi,
    mutationKey: [ReactQueryNames.GET_INCOME],
  });
};
