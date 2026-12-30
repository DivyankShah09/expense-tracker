export interface Transaction {
  id?: number;
  accountId?: number | null;
  title: string;
  description: string;
  amount: number;
  date: string;
}
