import { Expense } from 'src/expense/entities/expense.entity';
import { Income } from 'src/income/entities/income.entity';
import { RecurringExpense } from 'src/recurring-expense/entities/recurring-expense.entity';
import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column({ select: false })
  password: string;

  @Column({ default: 0 })
  sessionVersion: number;

  @Column({
    type: 'varchar',
    length: 64,
    nullable: true,
    select: false,
    unique: true,
  })
  resetHash: string;

  @Column({ type: 'timestamptz', nullable: true, select: false })
  resetExpiresAt: Date;

  @Column()
  age: number;

  @Column()
  gender: string;

  // One user can have many incomes.
  @OneToMany(() => Income, (income) => income.user, { cascade: true })
  incomes: Income[];

  // One user can have many expenses.
  @OneToMany(() => Expense, (expense) => expense.user, { cascade: true })
  expenses: Expense[];

  @OneToMany(
    () => RecurringExpense,
    (recurringExpense) => recurringExpense.user,
    { cascade: true },
  )
  recurringExpenses: RecurringExpense[];

  constructor(user: Partial<User>) {
    Object.assign(this, user);
  }
}
