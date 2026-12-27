import { ColumnOptions } from 'typeorm';

// Store exact cents in PostgreSQL and preserve the existing numeric JSON API.
export const amountColumn: ColumnOptions = {
  type: 'numeric',
  precision: 14,
  scale: 2,
  transformer: {
    to: (amount: number) => amount,
    from: (amount: string) => Number(amount),
  },
};
