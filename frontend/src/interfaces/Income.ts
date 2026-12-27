export interface Income {
  id?: number;
  accountId?: number | null;
  title: string;
  description: string;
  amount: number;
  date: string;
}
