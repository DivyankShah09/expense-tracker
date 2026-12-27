import { amountColumn } from '../../database/amount-column';
import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Category } from '../../category/entities/category.entity';
import { User } from 'src/user/entities/user.entity';

@Entity()
export class Expense {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column()
  description: string;

  @Column(amountColumn)
  amount: number;

  @Column()
  date: Date;

  @ManyToOne(() => Category, (category) => category.expenses, {
    nullable: false,
  })
  category: Category;

  @ManyToOne(() => User, (user) => user.expenses, { nullable: false })
  user: User;

  @Column({ type: 'integer', nullable: true })
  scheduleId: number;

  @Column({ type: 'date', nullable: true })
  scheduledDate: string;

  @Column({ type: 'integer', nullable: true })
  accountId: number | null;

  constructor(expense: Partial<Expense>) {
    Object.assign(this, expense);
  }
}
