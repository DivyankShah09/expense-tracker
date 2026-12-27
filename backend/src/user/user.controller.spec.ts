import { UsersController } from './user.controller';
it('only returns safe profile fields', async () => {
  const profile = {
    id: 2,
    name: 'Joe',
    email: 'joe@example.com',
    gender: 'other',
    age: 25,
  };
  const controller = new UsersController({
    findOne: async () => ({
      ...profile,
      sessionVersion: 4,
      password: 'hidden',
      resetHash: 'hidden',
    }),
  } as any);
  expect((await controller.me(2)).data).toEqual(profile);
});
