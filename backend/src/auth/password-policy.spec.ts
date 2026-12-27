import { BadRequestException } from '@nestjs/common';
import { compare } from 'bcryptjs';
import { hashNewPassword } from './password-policy';

describe('signup and reset password rules', () => {
  it.each(['Abcdef1!', 'Abcdefghijklm1*'])(
    'accepts the length boundaries',
    async (password) => {
      expect(await compare(password, await hashNewPassword(password))).toBe(
        true,
      );
    },
  );

  it.each([
    'Abcde1!',
    'Abcdefghijklmn1!',
    'abcdef1!',
    'ABCDEF1!',
    'Abcdefg!',
    'Abcdef12',
    'Abcdef1?',
  ])('rejects invalid new passwords', async (password) => {
    await expect(hashNewPassword(password)).rejects.toThrow(
      BadRequestException,
    );
  });
});
