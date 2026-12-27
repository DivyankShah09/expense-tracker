import { IncomeController } from './income.controller';
it('passes the authenticated owner and filters to income queries', async () => {
  const list = jest.fn().mockResolvedValue([]);
  const controller = new IncomeController({ list } as any);
  expect((await controller.list(42, { year: '2025' })).data).toEqual([]);
  expect(list).toHaveBeenCalledWith(42, { year: '2025' });
});
