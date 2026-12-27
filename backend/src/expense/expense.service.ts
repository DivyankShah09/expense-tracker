import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Expense } from './entities/expense.entity';
import { Ledger } from '../common/ledger';
import { Filters } from '../common/input';
@Injectable()
export class ExpenseService extends Ledger {
  constructor(@InjectRepository(Expense) records: Repository<Expense>) {
    super(records, true);
  }
  grouped(userId: number, f: Filters) {
    return this.scoped(userId, f)
      .select('CAST(EXTRACT(MONTH FROM entry.date) AS integer)', 'month')
      .addSelect('category.name', 'categoryName')
      .addSelect('category.id', 'categoryId')
      .addSelect('SUM(entry.amount)::double precision', 'amount')
      .groupBy('EXTRACT(MONTH FROM entry.date)')
      .addGroupBy('category.id')
      .addGroupBy('category.name')
      .orderBy('month')
      .getRawMany();
  }
}
