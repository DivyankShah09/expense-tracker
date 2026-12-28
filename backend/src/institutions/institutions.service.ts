import { Injectable, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AccountInput, FinancialAccount, Institution } from './accounts';

@Injectable()
export class InstitutionsService {
  constructor(private readonly db: EntityManager) {}
  async list(userId: number) {
    const [institutions, accounts] = await Promise.all([
      this.db.find(Institution, { where: { userId }, order: { name: 'ASC' } }),
      this.db.find(FinancialAccount, {
        where: { userId },
        order: { name: 'ASC', id: 'ASC' },
      }),
    ]);
    const grouped = new Map<
      number,
      Array<AccountInput & { id: number; balance: number }>
    >();
    for (const {
      id,
      name,
      type,
      openingBalance,
      institutionId,
      currentBalance: balance,
    } of accounts) {
      const rows = grouped.get(institutionId) ?? [];
      rows.push({ id, name, type, openingBalance, balance });
      grouped.set(institutionId, rows);
    }
    return institutions.map(({ id, name }) => ({
      id,
      name,
      accounts: grouped.get(id) ?? [],
    }));
  }
  async create(
    userId: number,
    input: { name: string; account?: AccountInput },
  ) {
    return this.db.transaction(async (tx) => {
      const { id } = await tx.save(Institution, { name: input.name, userId });
      const account = input.account
        ? await this.addAccount(userId, id, input.account, tx)
        : undefined;
      return { id, name: input.name, account };
    });
  }
  async rename(userId: number, id: number, name: string) {
    const result = await this.db.update(Institution, { id, userId }, { name });
    if (!result.affected) throw new NotFoundException('Institution not found');
    return { id, name };
  }
  async remove(userId: number, id: number) {
    const result = await this.db.delete(Institution, { id, userId });
    if (!result.affected) throw new NotFoundException('Institution not found');
    return { id };
  }
  async addAccount(
    userId: number,
    institutionId: number,
    input: AccountInput,
    tx = this.db,
  ) {
    if (!(await tx.existsBy(Institution, { id: institutionId, userId })))
      throw new NotFoundException('Institution not found');
    const { id } = await tx.save(FinancialAccount, {
      ...input,
      userId,
      institutionId,
    });
    return { id, openingBalance: 0, ...input };
  }
  async editAccount(userId: number, id: number, input: AccountInput) {
    const result = await this.db.update(
      FinancialAccount,
      { id, userId },
      input,
    );
    if (!result.affected) throw new NotFoundException('Account not found');
    return { id, ...input };
  }
  async removeAccount(userId: number, id: number) {
    const result = await this.db.delete(FinancialAccount, { id, userId });
    if (!result.affected) throw new NotFoundException('Account not found');
    return { id };
  }
}
