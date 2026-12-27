import { ExpenseController } from './expense.controller';
it('passes the authenticated owner and filters to expense queries', async () => {
  const list = jest.fn().mockResolvedValue([]);
  const controller = new ExpenseController({ list } as any);
  expect((await controller.list(42, { year: '2025' })).data).toEqual([]);
  expect(list).toHaveBeenCalledWith(42, { year: '2025' });
});
