import { useMutation } from "@tanstack/react-query";
import { signIn } from "../../../../utils/api";
export const useLogin = () => useMutation({ mutationFn: signIn, gcTime: 0 });
