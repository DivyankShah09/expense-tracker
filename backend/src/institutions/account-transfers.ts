import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Column,
  Entity,
  In,
  PrimaryGeneratedColumn,
  Repository,
} from 'typeorm';
import { z } from 'zod';
import { CurrentUser, id, income, success, validate } from '../common/input';
import { amountColumn } from '../database/amount-column';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { FinancialAccount } from './accounts';

const input = z
  .object({
    kind: z.enum(['internal', 'payment', 'sent', 'received', 'atm']),
    date: income.shape.date,
    amount: income.shape.amount,
    fromAccountId: income.shape.accountId.default(null),
    toAccountId: income.shape.accountId.default(null),
    party: z.string().trim().min(1).max(100).nullable().default(null),
    note: z.string().trim().max(500).default(''),
  })
  .strict()
  .refine(
    (v) =>
      (v.fromAccountId != null) ===
        (v.kind === 'internal' || v.kind === 'payment' || v.kind === 'sent') &&
      (v.toAccountId != null) === (v.kind !== 'sent') &&
      (v.party != null) === (v.kind === 'sent' || v.kind === 'received') &&
      v.fromAccountId !== v.toAccountId,
    'Choose distinct accounts or the required sender or recipient.',
  );
type Movement = z.infer<typeof input>;

@Entity('account_transfer')
export class AccountTransfer {
  @PrimaryGeneratedColumn() id: number;
  @Column() userId: number;
  @Column({ type: 'date' }) date: string;
  @Column() kind: string;
  @Column(amountColumn) amount: number;
  @Column({ type: 'integer', nullable: true }) fromAccountId: number | null;
  @Column({ type: 'integer', nullable: true }) toAccountId: number | null;
  @Column({ type: 'varchar', nullable: true }) party: string | null;
  @Column() note: string;
}

@Controller('account-transfers')
@UseGuards(JwtAuthGuard)
export class AccountTransfersController {
  constructor(
    @InjectRepository(AccountTransfer)
    private readonly records: Repository<AccountTransfer>,
  ) {}
  @Get()
  async list(@CurrentUser() userId: number) {
    // Keep the two-sided ledger entry for payments, including older card payments.
    const [rows, cards] = await Promise.all([
      this.records.find({
        where: { userId },
        order: { date: 'DESC', id: 'DESC' },
      }),
      this.records.manager.find(FinancialAccount, {
        where: { userId, type: 'Credit card' },
        select: { id: true },
      }),
    ]);
    const ids = new Set(cards.map((c) => c.id));
    return success(
      rows.map((r) =>
        r.kind === 'internal' && ids.has(r.toAccountId)
          ? { ...r, kind: 'payment' }
          : r,
      ),
    );
  }
  private async ledgerEntry(userId: number, v: Movement) {
    const ids = [v.fromAccountId, v.toAccountId].filter((id) => id != null);
    const accounts = await this.records.manager.find(FinancialAccount, {
      where: { userId, id: In(ids) },
      select: { id: true, type: true },
    });
    if (accounts.length !== ids.length)
      throw new BadRequestException('Choose your own accounts.');
    const isCard = (id: number) =>
      accounts.some((a) => a.id === id && a.type === 'Credit card');
    if (
      isCard(v.fromAccountId) ||
      isCard(v.toAccountId) !== (v.kind === 'payment')
    )
      throw new BadRequestException(
        'Use Pay credit card to pay a card from a non-card account.',
      );
    return { ...v, kind: v.kind === 'payment' ? 'internal' : v.kind };
  }
  @Post()
  async create(
    @CurrentUser() userId: number,
    @Body(validate(input)) body: Movement,
  ) {
    const entry = await this.ledgerEntry(userId, body);
    const result = await this.records.insert({ ...entry, userId });
    return success({ id: result.identifiers[0].id }, 201);
  }
  @Patch(':id')
  async edit(
    @CurrentUser() userId: number,
    @Param('id', id) key: number,
    @Body(validate(input)) body: Movement,
  ) {
    const entry = await this.ledgerEntry(userId, body);
    const result = await this.records.update({ userId, id: key }, entry);
    if (!result.affected) throw new NotFoundException('Transfer not found');
    return success({ id: key });
  }
  @Delete(':id')
  async remove(@CurrentUser() userId: number, @Param('id', id) key: number) {
    const result = await this.records.delete({ userId, id: key });
    if (!result.affected) throw new NotFoundException('Transfer not found');
    return success({ id: key });
  }
}
