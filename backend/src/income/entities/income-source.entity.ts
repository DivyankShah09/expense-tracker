import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('income_source')
export class IncomeSource {
  @PrimaryGeneratedColumn() id: number;
  @Column() userId: number;
  @Column() name: string;
}
