import { UserService } from './user.service';
import { compare } from 'bcryptjs';
it('hashes the password and ignores server-owned fields', async () => {
  const save = jest.fn();
  const users = new UserService({} as any, { save } as any);
  await users.create({
    password: 'Newpass1!',
    sessionVersion: 9,
    id: 5,
  } as any);
  const row = save.mock.calls[0][0];
  expect(await compare('Newpass1!', row.password)).toBe(true);
  expect(row.id).toBeUndefined();
  expect(row.sessionVersion).toBeUndefined();
});
