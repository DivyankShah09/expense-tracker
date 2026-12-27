import { BadRequestException } from '@nestjs/common';
import { Column, Entity, EntityManager, PrimaryGeneratedColumn } from 'typeorm';
import { z } from 'zod';

export const accountTypes = [
  'Chequing',
  'Savings',
  'Credit card',
  'Trading',
  'TFSA',
  'RRSP',
  'FHSA',
  'RESP',
  'Non-registered',
  'Other',
] as const;
const name = z.string().trim().min(1).max(80);
export const institutionInput = z.object({ name }).strict();
export const accountInput = institutionInput.extend({
  type: z.enum(accountTypes),
});
export const newInstitution = institutionInput.extend({
  account: accountInput.optional(),
});
export type AccountInput = {
  name: string;
  type: (typeof accountTypes)[number];
};

@Entity('institution')
export class Institution {
  @PrimaryGeneratedColumn() id: number;
  @Column() userId: number;
  @Column() name: string;
}
@Entity('financial_account')
export class FinancialAccount {
  @PrimaryGeneratedColumn() id: number;
  @Column() userId: number;
  @Column() institutionId: number;
  @Column() name: string;
  @Column({ type: 'varchar' }) type: AccountInput['type'];
}

export async function requireAccount(
  db: EntityManager,
  userId: number,
  accountId?: number | null,
) {
  if (
    accountId != null &&
    !(await db.existsBy(FinancialAccount, { id: accountId, userId }))
  ) {
    throw new BadRequestException('Choose an account from your institutions.');
  }
}
