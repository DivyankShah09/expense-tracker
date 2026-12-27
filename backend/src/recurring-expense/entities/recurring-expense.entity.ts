import { amountColumn } from '../../database/amount-column';
import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Category } from '../../category/entities/category.entity';
import { User } from 'src/user/entities/user.entity';

@Entity()
export class RecurringExpense {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column()
  description: string;

  @Column(amountColumn)
  amount: number;

  @Column()
  nextDate: Date;

  @Column()
  frequency: string;

  @ManyToOne(() => Category, (category) => category.recurringExpenses, {
    nullable: false,
  })
  category: Category;

  @ManyToOne(() => User, (user) => user.recurringExpenses, { nullable: false })
  user: User;

  @Column()
  billingDay: number;

  @Column({ default: true })
  active: boolean;

  @Column({ type: 'integer', nullable: true })
  accountId: number | null;

  constructor(recurringExpense: Partial<RecurringExpense>) {
    Object.assign(this, recurringExpense);
  }
}
