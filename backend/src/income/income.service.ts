import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IncomeSource } from './entities/income-source.entity';
import { Income } from './entities/income.entity';
import { Ledger } from '../common/ledger';

@Injectable()
export class IncomeService extends Ledger {
  sources(userId: number) {
    return this.records.manager.find(IncomeSource, {
      where: { userId },
      select: { id: true, name: true },
      order: { name: 'ASC' },
    });
  }
  async addSource(userId: number, name: string) {
    const { id } = await this.records.manager.save(IncomeSource, {
      userId,
      name,
    });
    return { id, name };
  }
  constructor(@InjectRepository(Income) records: Repository<Income>) {
    super(records, false);
  }
}
