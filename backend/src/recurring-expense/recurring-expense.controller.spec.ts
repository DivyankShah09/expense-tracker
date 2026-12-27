import { RecurringExpenseController } from './recurring-expense.controller';
it('uses the authenticated owner to pause a schedule', async () => {
  const setActive = jest.fn();
  await new RecurringExpenseController({ setActive } as any).setActive(2, 8, {
    active: false,
  });
  expect(setActive).toHaveBeenCalledWith(2, 8, false);
});
