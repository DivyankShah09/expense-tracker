import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Income } from './entities/income.entity';
import { Ledger } from '../common/ledger';

@Injectable()
export class IncomeService extends Ledger {
  constructor(@InjectRepository(Income) records: Repository<Income>) {
    super(records, false);
  }
}
