import { CategoryService } from './category.service';
it('matches only the requested category name', async () => {
  const findOneBy = jest.fn();
  await new CategoryService({ findOneBy } as any).findByName('grocery');
  expect(findOneBy).toHaveBeenCalledWith({ name: 'grocery' });
});
