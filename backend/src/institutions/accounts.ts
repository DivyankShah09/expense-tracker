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
  openingBalance: z
    .number()
    .finite()
    .min(-999999999999.99)
    .max(999999999999.99)
    .multipleOf(0.01)
    .optional(),
});
export const newInstitution = institutionInput.extend({
  account: accountInput.optional(),
});
export type AccountInput = {
  openingBalance?: number;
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
  @Column({
    type: 'numeric',
    precision: 14,
    scale: 2,
    default: 0,
    transformer: { to: (value: number) => value, from: Number },
  })
  openingBalance: number;

  @Column({
    type: 'numeric',
    precision: 24,
    scale: 2,
    insert: false,
    update: false,
    transformer: { to: (value: number) => value, from: Number },
  })
  currentBalance: number;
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
