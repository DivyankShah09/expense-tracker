import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Module,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import {
  CurrentUser,
  validate,
  success,
  id,
  recordId,
  day,
} from '../common/input';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { FinancialAccount } from '../institutions/accounts';
import { Questrade } from './questrade';

const holding = z
  .object({
    accountId: recordId.nullable(),
    purchaseDate: day.nullable(),
    symbol: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9.-]{0,23}$/),
    kind: z.enum(['Stock', 'ETF']),
    currency: z.enum(['CAD', 'USD']),
    quantity: z
      .string()
      .regex(/^\d{1,9}(\.\d{1,8})?$/)
      .refine((x) => Number(x) > 0, 'Enter a positive quantity'),
    cost: z.string().regex(/^\d{1,9}(\.\d{1,6})?$/),
  })
  .strict();
type Holding = z.infer<typeof holding>;
@Controller('portfolio')
@UseGuards(JwtAuthGuard)
class PortfolioController {
  constructor(
    private readonly db: EntityManager,
    private readonly provider: Questrade,
  ) {}
  @Get() async list(@CurrentUser() user: number) {
    const holdings = await this.db.query(
      `WITH positions AS (
         SELECT min(id) AS id, "accountId", symbol, kind, currency,
                sum(quantity) AS units, sum(quantity * cost) AS basis,
                jsonb_agg(jsonb_build_object(
                  'id', id, 'purchaseDate', "purchaseDate",
                  'quantity', trim_scale(quantity)::text, 'cost', trim_scale(cost)::text,
                  'invested', round(quantity * cost, 2)::text
                ) ORDER BY "purchaseDate" DESC NULLS LAST, id DESC) AS purchases
         FROM expense_tracker.holding
         WHERE "userId" = $1
         GROUP BY "accountId", symbol, kind, currency
       ), quotes AS (
         SELECT DISTINCT ON (symbol, currency) symbol, currency, price, delayed, "tradeTime", "quotedAt"
         FROM expense_tracker.holding
         WHERE "userId" = $1 AND price IS NOT NULL
         ORDER BY symbol, currency, "quotedAt" DESC NULLS LAST, id DESC
       )
       SELECT id, "accountId", symbol, kind, currency, purchases,
              trim_scale(units)::text AS quantity,
              trim_scale(round(basis / units, 8))::text AS cost,
              trim_scale(price)::text AS price, delayed, "tradeTime", "quotedAt",
              round(basis, 2)::text AS invested, round(units * price, 2)::text AS value,
              round(units * price - basis, 2)::text AS gain
       FROM positions LEFT JOIN quotes USING (symbol, currency)
       ORDER BY currency, symbol, id`,
      [user],
    );
    return success({ holdings, connected: this.provider.enabled(user) });
  }
  @Post() add(
    @CurrentUser() user: number,
    @Body(validate(holding.extend({ purchaseDate: day }))) input: Holding,
  ) {
    return this.save(user, input);
  }
  @Patch(':id') edit(
    @CurrentUser() user: number,
    @Param('id', id) key: number,
    @Body(validate(holding)) input: Holding,
  ) {
    return this.save(user, input, key);
  }
  private async save(user: number, h: Holding, key?: number) {
    if (h.accountId) {
      const account = await this.db.findOneBy(FinancialAccount, {
        id: h.accountId,
        userId: user,
      });
      if (
        !account ||
        ['Credit card', 'Savings', 'Chequing'].includes(account.type)
      )
        throw new BadRequestException(
          'Choose one of your investment accounts.',
        );
    }
    const args = [
      user,
      h.accountId,
      h.symbol,
      h.kind,
      h.currency,
      h.quantity,
      h.cost,
      h.purchaseDate,
    ];
    if (!key) {
      const [row] = await this.db.query(
        `INSERT INTO expense_tracker.holding ("userId","accountId",symbol,kind,currency,quantity,cost,"purchaseDate",price,delayed,"tradeTime","quotedAt")
         SELECT $1,$2,$3::varchar,$4,$5,$6,$7,$8,q.price,q.delayed,q."tradeTime",q."quotedAt"
         FROM (SELECT 1) seed LEFT JOIN (
           SELECT price,delayed,"tradeTime","quotedAt" FROM expense_tracker.holding
           WHERE "userId"=$1 AND symbol=$3::varchar AND currency=$5 AND price IS NOT NULL
           ORDER BY "quotedAt" DESC NULLS LAST LIMIT 1
         ) q ON true RETURNING id`,
        args,
      );
      return success(row, 201);
    }
    const [, count] = await this.db.query(
      `UPDATE expense_tracker.holding SET "accountId"=$2,symbol=$3::varchar,kind=$4,currency=$5,quantity=$6,cost=$7,"purchaseDate"=$8,
 price=CASE WHEN symbol=$3::varchar AND currency=$5 THEN price END,
 delayed=CASE WHEN symbol=$3::varchar AND currency=$5 THEN delayed END,
 "tradeTime"=CASE WHEN symbol=$3::varchar AND currency=$5 THEN "tradeTime" END,
 "quotedAt"=CASE WHEN symbol=$3::varchar AND currency=$5 THEN "quotedAt" END
 WHERE "userId"=$1 AND id=$9`,
      [...args, key],
    );
    if (!count) throw new NotFoundException('Holding not found');
    return success({ id: key });
  }
  @Delete(':id') async remove(
    @CurrentUser() user: number,
    @Param('id', id) key: number,
  ) {
    const [, count] = await this.db.query(
      'DELETE FROM expense_tracker.holding WHERE "userId"=$1 AND id=$2',
      [user, key],
    );
    if (!count) throw new NotFoundException('Holding not found');
    return success({ id: key });
  }
  @Post('refresh')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 4, ttl: 60000 } })
  async refresh(@CurrentUser() user: number) {
    const rows = await this.db.query(
      'SELECT DISTINCT symbol,currency FROM expense_tracker.holding WHERE "userId"=$1',
      [user],
    );
    const quotes = await this.provider.quotes(user, rows);
    if (quotes.length)
      await this.db.query(
        `UPDATE expense_tracker.holding h SET price=q.price, delayed=q.delayed,"tradeTime"=q."tradeTime","quotedAt"=now()
 FROM jsonb_to_recordset($2::jsonb) AS q(symbol text,currency text,price numeric,delayed boolean,"tradeTime" timestamptz)
 WHERE h."userId"=$1 AND h.symbol=q.symbol AND h.currency=q.currency`,
        [user, JSON.stringify(quotes)],
      );
    return success(
      { updated: quotes.length, missing: rows.length - quotes.length },
      201,
    );
  }
}
@Module({ controllers: [PortfolioController], providers: [Questrade] })
export class PortfolioModule {}
