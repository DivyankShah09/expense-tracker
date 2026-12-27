import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { RecurringExpenseService } from '../recurring-expense/recurring-expense.service';
import { EntityManager } from 'typeorm';
@Injectable()
export class CronService {
  constructor(
    private readonly schedules: RecurringExpenseService,
    private readonly db: EntityManager,
  ) {}
  @Cron('*/5 * * * *', { timeZone: 'UTC' })
  async handleCron() {
    await this.schedules.processDue();
  }
  @Cron('0 2 * * *', { timeZone: 'UTC' })
  async expireSessions() {
    await this.db.query(
      'DELETE FROM expense_tracker.session WHERE "expiresAt" <= NOW()',
    );
  }
}
