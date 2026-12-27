import { useMutation } from "@tanstack/react-query";
import { Expense } from "../../interfaces/Expense";
import { ApiSuccessResponse } from "../../model/api-success-response";
import { ApiEndpoints } from "../../utils/api-endpoints";
import { patchRequest } from "../../utils/api";
import { ReactQueryNames } from "../../utils/react-query-names";

interface UpdateExpenseResponse {
  id: number;
}

const callUpdateExpenseByIdApi = async (request: Expense) => {
  const { id, ...fields } = request;
  const response = await patchRequest<
    ApiSuccessResponse<UpdateExpenseResponse>
  >(ApiEndpoints.GET_EXPENSE + "/" + id, fields);
  return response.data;
};

export const useUpdateExpenseById = () => {
  return useMutation({
    mutationFn: callUpdateExpenseByIdApi,
    mutationKey: [ReactQueryNames.UPDATE_EXPENSE],
  });
};
