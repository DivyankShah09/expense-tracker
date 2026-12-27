import { Module } from '@nestjs/common';
import { RecurringExpenseService } from './recurring-expense.service';
import { RecurringExpenseController } from './recurring-expense.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecurringExpense } from './entities/recurring-expense.entity';

@Module({
  imports: [TypeOrmModule.forFeature([RecurringExpense])],
  controllers: [RecurringExpenseController],
  providers: [RecurringExpenseService],
  exports: [RecurringExpenseService],
})
export class RecurringExpenseModule {}
