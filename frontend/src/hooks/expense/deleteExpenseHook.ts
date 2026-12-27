import { useMutation } from "@tanstack/react-query";
import { ApiSuccessResponse } from "../../model/api-success-response";
import { ApiEndpoints } from "../../utils/api-endpoints";
import { deleteRequest } from "../../utils/api";
import { ReactQueryNames } from "../../utils/react-query-names";

interface DeleteExpenseResponse {
  id: number;
}

const callDeleteExpenseByIdApi = async (id: string | undefined) => {
  const response = await deleteRequest<
    ApiSuccessResponse<DeleteExpenseResponse>
  >(ApiEndpoints.GET_EXPENSE + "/" + id);
  return response;
};

export const useDeleteExpense = () => {
  return useMutation({
    mutationFn: callDeleteExpenseByIdApi,
    mutationKey: [ReactQueryNames.GET_EXPENSE],
  });
};
