import { PortfolioModule } from './portfolio/portfolio.module';
import { BudgetsModule } from './budgets/budgets.module';
import { TransfersModule } from './transfers/transfers.module';
import { InstitutionsModule } from './institutions/institutions.module';
import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { ConfigModule } from '@nestjs/config';
import { UserModule } from './user/user.module';
import { IncomeModule } from './income/income.module';
import { ExpenseModule } from './expense/expense.module';
import { CategoryModule } from './category/category.module';
import { AuthModule } from './auth/auth.module';
import { RecurringExpenseModule } from './recurring-expense/recurring-expense.module';
import { ScheduleModule } from '@nestjs/schedule';
import { CronService } from './cron/cron.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    InstitutionsModule,
    PortfolioModule,
    BudgetsModule,
    TransfersModule,
    UserModule,
    IncomeModule,
    ExpenseModule,
    CategoryModule,
    AuthModule,
    RecurringExpenseModule,
  ],
  controllers: [],
  providers: [CronService],
})
export class AppModule {}
