import { CategoryController } from './category.controller';
import { NotFoundException } from '@nestjs/common';
it('returns a 404 for unknown categories', async () => {
  const controller = new CategoryController({
    findByName: async () => null,
  } as any);
  await expect(controller.findByName('unknown')).rejects.toThrow(
    NotFoundException,
  );
});
