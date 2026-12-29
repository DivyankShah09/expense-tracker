import { useQuery } from "@tanstack/react-query";
import { currentUser, getRequest } from "../utils/api";

export const accountTypes = [
  "Chequing",
  "Savings",
  "Credit card",
  "Trading",
  "TFSA",
  "RRSP",
  "FHSA",
  "RESP",
  "Non-registered",
  "Other",
] as const;
export type Account = {
  balance: number;
  openingBalance: number;
  id: number;
  name: string;
  type: (typeof accountTypes)[number];
};
export type Institution = { id: number; name: string; accounts: Account[] };
export const institutionsPath = "/institutions";
export function useInstitutions(refreshBalances = false) {
  return useQuery({
    queryKey: ["institutions", currentUser()],
    staleTime: refreshBalances ? 0 : 60000,
    refetchInterval: refreshBalances ? 60000 : false,
    queryFn: async () =>
      (await getRequest<{ data: Institution[] }>(institutionsPath)).data.data,
  });
}
export const accountLabel = (institution: Institution, account: Account) =>
  institution.name +
  " · " +
  account.name +
  (account.name.toLowerCase() === account.type.toLowerCase()
    ? ""
    : " (" + account.type + ")");
export function accountNames(institutions: Institution[] = []) {
  return new Map(
    institutions.flatMap((i) =>
      i.accounts.map((a) => [a.id, accountLabel(i, a)] as const),
    ),
  );
}

// Scope dashboard and transaction history to either one account or an entire institution.
export function accountMatcher(institutions: Institution[], value: string) {
  if (!value) return () => true;
  if (value === "none") return (id?: number | null) => id == null;
  if (value.startsWith("bank:")) {
    const bank = institutions.find((i) => value === "bank:" + i.id);
    const ids = new Set(bank?.accounts.map((a) => a.id));
    return (id?: number | null) => id != null && ids.has(id);
  }
  return (id?: number | null) => String(id) === value;
}

// The ledger stores liabilities as negative amounts. The form shows debt as positive.
// This conversion works in both directions and only applies to opening balances.
export function convertOpeningBalance(type: string, amount: number) {
  return type === "Credit card" && amount !== 0 ? -amount : amount;
}
