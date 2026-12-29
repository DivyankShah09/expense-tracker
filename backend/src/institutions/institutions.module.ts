import {
  AccountTransfer,
  AccountTransfersController,
} from './account-transfers';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FinancialAccount, Institution } from './accounts';
import { InstitutionsController } from './institutions.controller';
import { InstitutionsService } from './institutions.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Institution, FinancialAccount, AccountTransfer]),
  ],
  controllers: [InstitutionsController, AccountTransfersController],
  providers: [InstitutionsService],
})
export class InstitutionsModule {}
