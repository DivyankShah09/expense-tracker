import { Income } from "../../interfaces/Income";
import { patchRequest } from "../../utils/api";
import { ApiSuccessResponse } from "../../model/api-success-response";
import { ApiEndpoints } from "../../utils/api-endpoints";
import { useMutation } from "@tanstack/react-query";
import { ReactQueryNames } from "../../utils/react-query-names";

interface UpdateIncomeResponse {
  id: number;
}

const callUpdateIncomeByIdApi = async (request: Income) => {
  const { id, ...fields } = request;
  const response = await patchRequest<ApiSuccessResponse<UpdateIncomeResponse>>(
    ApiEndpoints.GET_INCOME + "/" + id,
    fields,
  );

  return response.data;
};

export const useUpdateIncomeById = () => {
  return useMutation({
    mutationFn: callUpdateIncomeByIdApi,
    mutationKey: [ReactQueryNames.UPDATE_INCOME],
  });
};
