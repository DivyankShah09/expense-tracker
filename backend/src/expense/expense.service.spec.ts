import { ExpenseService } from './expense.service';
import { NotFoundException } from '@nestjs/common';
it('scopes expense writes and deletes to the owner', async () => {
  const repo = {
    update: jest.fn().mockResolvedValue({ affected: 0 }),
    delete: jest.fn().mockResolvedValue({ affected: 0 }),
  };
  const service = new ExpenseService(repo as any);
  await expect(service.update(42, 7, { amount: 3 })).rejects.toThrow(
    NotFoundException,
  );
  await expect(service.remove(42, 7)).rejects.toThrow(NotFoundException);
  expect(repo.update).toHaveBeenCalledWith(
    { id: 7, user: { id: 42 } },
    { amount: 3 },
  );
  expect(repo.delete).toHaveBeenCalledWith({ id: 7, user: { id: 42 } });
});
