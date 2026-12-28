export interface Income {
  id?: number;
  sourceId?: number | null;
  sourceName?: string | null;
  accountId?: number | null;
  title: string;
  description: string;
  amount: number;
  date: string;
}
