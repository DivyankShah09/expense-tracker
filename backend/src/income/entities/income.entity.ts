import { amountColumn } from '../../database/amount-column';
import { User } from 'src/user/entities/user.entity';
import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class Income {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  title: string;

  @Column()
  description: string;

  @Column(amountColumn)
  amount: number;

  @Column({ type: Date })
  date: Date;

  // Many incomes belong to one user
  @ManyToOne(() => User, (user) => user.incomes, { nullable: false })
  user: User;

  @Column({ type: 'integer', nullable: true })
  accountId: number | null;

  @Column({ type: 'integer', nullable: true })
  sourceId: number | null;

  constructor(income: Partial<Income>) {
    Object.assign(this, income);
  }
}
