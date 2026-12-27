import { requireAccount } from '../institutions/accounts';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EntityManager, LessThan } from 'typeorm';
import { Schedule } from '../common/input';
import { categoryFor, calendarDate } from '../common/ledger';
import { Category } from '../category/entities/category.entity';
import { Expense } from '../expense/entities/expense.entity';
import { RecurringExpense } from './entities/recurring-expense.entity';

const days = { daily: 1, weekly: 7, 'bi-weekly': 14, 'tri-weekly': 21 };
export function nextOccurrence(
  date: Date,
  frequency: string,
  billingDay: number,
) {
  const next = new Date(date);
  if (frequency === 'monthly') {
    next.setUTCMonth(next.getUTCMonth() + 2, 0);
    next.setUTCDate(Math.min(billingDay, next.getUTCDate()));
  } else {
    if (!Object.prototype.hasOwnProperty.call(days, frequency))
      throw new Error('Unsupported frequency');
    next.setUTCDate(next.getUTCDate() + days[frequency]);
  }
  return next;
}

@Injectable()
export class RecurringExpenseService {
  private readonly logger = new Logger(RecurringExpenseService.name);
  constructor(private readonly db: EntityManager) {}

  async create(owner: number, input: Schedule) {
    return this.db.transaction(async (tx) => {
      const { date, category, ...fields } = input;
      await requireAccount(tx, owner, input.accountId);
      const start = calendarDate(date);
      const schedule = await tx.save(
        RecurringExpense,
        tx.create(RecurringExpense, {
          ...fields,
          category: await categoryFor(tx.getRepository(Category), category),
          user: { id: owner },
          nextDate: start,
          billingDay: start.getUTCDate(),
        }),
      );
      await this.postDue(tx, schedule, new Date());
      return { id: schedule.id };
    });
  }

  list(owner: number) {
    return this.db.find(RecurringExpense, {
      where: { user: { id: owner } },
      relations: { category: true },
    });
  }

  async setActive(owner: number, id: number, active: boolean) {
    const result = await this.db.update(
      RecurringExpense,
      { id, user: { id: owner } },
      { active },
    );
    if (!result.affected) throw new NotFoundException('Schedule not found');
    return { id, active };
  }

  async remove(owner: number, id: number) {
    const result = await this.db.delete(RecurringExpense, {
      id,
      user: { id: owner },
    });
    if (!result.affected) throw new NotFoundException('Schedule not found');
    return { id };
  }

  private async postDue(tx: EntityManager, s: RecurringExpense, now: Date) {
    const through = now.toISOString().slice(0, 10);
    const rows = [];
    // Bound each lock duration. Later runs pick up the remaining backlog.
    while (
      s.nextDate.toISOString().slice(0, 10) <= through &&
      rows.length < 100
    ) {
      rows.push({
        title: s.title,
        description: s.description,
        amount: s.amount,
        category: s.category,
        user: { id: s.user.id },
        date: s.nextDate,
        scheduleId: s.id,
        accountId: s.accountId,
        scheduledDate: s.nextDate.toISOString().slice(0, 10),
      });
      s.nextDate = nextOccurrence(s.nextDate, s.frequency, s.billingDay);
    }
    if (rows.length) {
      await tx
        .createQueryBuilder()
        .insert()
        .into(Expense)
        .values(rows)
        .orIgnore()
        .execute();
      await tx.update(RecurringExpense, s.id, { nextDate: s.nextDate });
    }
  }

  async processDue(now = new Date()) {
    const tomorrow = new Date(now);
    tomorrow.setUTCHours(24, 0, 0, 0);
    const due = await this.db.find(RecurringExpense, {
      where: { active: true, nextDate: LessThan(tomorrow) },
      select: { id: true },
      order: { nextDate: 'ASC' },
      take: 500,
    });
    for (const { id } of due) {
      try {
        await this.db.transaction(async (tx) => {
          const schedule = await tx
            .createQueryBuilder(RecurringExpense, 's')
            .innerJoinAndSelect('s.category', 'c')
            .innerJoin('s.user', 'u')
            .addSelect('u.id')
            .where(
              's.id = :id AND s.active = true AND s.nextDate < :tomorrow',
              { id, tomorrow },
            )
            .setLock('pessimistic_write', undefined, ['s'])
            .setOnLocked('skip_locked')
            .getOne();
          if (schedule) await this.postDue(tx, schedule, now);
        });
      } catch {
        this.logger.error(
          'Recurring expense processing failed for schedule ' + id,
        );
      }
    }
  }
}
