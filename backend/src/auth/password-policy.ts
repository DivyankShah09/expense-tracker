import { BadRequestException } from '@nestjs/common';
import { hash } from 'bcryptjs';

export async function hashNewPassword(password: string): Promise<string> {
  if (
    typeof password !== 'string' ||
    !/^(?=.*\d)(?=.*[!@#$%^&*])(?=.*[a-z])(?=.*[A-Z]).{8,15}$/.test(password)
  ) {
    throw new BadRequestException(
      'Use 8–15 characters with an uppercase letter, a lowercase letter, a number and at least one of !@#$%^&*.',
    );
  }
  return hash(password, 10);
}
