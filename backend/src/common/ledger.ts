import { requireAccount } from '../institutions/accounts';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Entry, Filters } from './input';
import { Category } from '../category/entities/category.entity';
import { Expense } from '../expense/entities/expense.entity';
import { IncomeSource } from '../income/entities/income-source.entity';
import { Income } from '../income/entities/income.entity';

export async function categoryFor(repo: Repository<Category>, name: string) {
  const category = await repo.findOneBy({ name });
  if (!category) throw new BadRequestException('Unknown category');
  return category;
}

export function calendarDate(date: string) {
  return new Date(date + 'T10:00:00.000Z');
}

export class Ledger {
  constructor(
    protected readonly records: Repository<Expense | Income>,
    private readonly categorized: boolean,
  ) {}
  protected scoped(userId: number, f: Filters = {}) {
    const query = this.records
      .createQueryBuilder('entry')
      .where('entry.userId = :userId', { userId });
    if (this.categorized) query.leftJoin('entry.category', 'category');
    if (f.year)
      query.andWhere('entry.date >= :first AND entry.date < :after', {
        first: f.year + '-01-01',
        after: Number(f.year) + 1 + '-01-01',
      });
    if (f.startDate)
      query.andWhere('entry.date >= :start', { start: f.startDate });
    if (f.endDate)
      query.andWhere("entry.date < CAST(:end AS date) + INTERVAL '1 day'", {
        end: f.endDate,
      });
    return query;
  }
  private rows(userId: number, f: Filters) {
    const query = this.scoped(userId, f).select([
      'entry.id AS id',
      'entry.accountId AS "accountId"',
      'entry.title AS title',
      'entry.description AS description',
      'entry.amount::double precision AS amount',
      "to_char(entry.date, 'YYYY-MM-DD') AS date",
    ]);
    if (this.categorized) query.addSelect('category.name', 'category');
    else
      query
        .leftJoin(
          IncomeSource,
          'source',
          'source.id = entry.sourceId AND source.userId = entry.userId',
        )
        .addSelect('entry.sourceId', 'sourceId')
        .addSelect('source.name', 'sourceName');
    return query.orderBy('entry.date', 'DESC').addOrderBy('entry.id', 'DESC');
  }
  list(userId: number, f: Filters) {
    return this.rows(userId, f).getRawMany();
  }
  async one(userId: number, id: number) {
    const result = await this.rows(userId, {})
      .andWhere('entry.id = :id', { id })
      .getRawOne();
    if (!result) throw new NotFoundException('Record not found');
    return result;
  }
  private async fields(userId: number, input: Partial<Entry>) {
    if (
      input.sourceId != null &&
      !(await this.records.manager.existsBy(IncomeSource, {
        id: input.sourceId,
        userId,
      }))
    )
      throw new BadRequestException('Choose one of your income sources.');
    await requireAccount(this.records.manager, userId, input.accountId);
    const { category, date, ...values } = input;
    return {
      ...values,
      ...(date ? { date: calendarDate(date) } : {}),
      ...(category
        ? {
            category: await categoryFor(
              this.records.manager.getRepository(Category),
              category,
            ),
          }
        : {}),
    };
  }
  async create(userId: number, input: Entry) {
    const row = this.records.create({
      ...(await this.fields(userId, input)),
      user: { id: userId },
    });
    return { id: (await this.records.save(row)).id };
  }
  async update(userId: number, id: number, input: Partial<Entry>) {
    const result = await this.records.update(
      { id, user: { id: userId } },
      await this.fields(userId, input),
    );
    if (!result.affected) throw new NotFoundException('Record not found');
    return { id };
  }
  async remove(userId: number, id: number) {
    const result = await this.records.delete({ id, user: { id: userId } });
    if (!result.affected) throw new NotFoundException('Record not found');
    return { id };
  }
}
