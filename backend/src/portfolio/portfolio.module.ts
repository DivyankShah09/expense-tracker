import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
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

const payment = z
  .string()
  .regex(/^\d{1,12}(\.\d{1,2})?$/)
  .refine((x) => Number(x) > 0, 'Enter a positive amount');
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
    cost: z
      .string()
      .regex(/^\d{1,9}(\.\d{1,6})?$/)
      .optional(),
    totalUsd: payment.optional(),
    paidCad: payment.optional(),
  })
  .strict();
const sale = z
  .object({
    date: day,
    quantity: holding.shape.quantity,
    receivedCad: payment,
    totalUsd: payment.optional(),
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
  @Get('search')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  async search(
    @CurrentUser() user: number,
    @Query('q', validate(z.string().trim().min(1).max(80))) q: string,
  ) {
    return success(await this.provider.search(user, q));
  }
  @Get('preview/:id')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async preview(@CurrentUser() user: number, @Param('id', id) key: number) {
    const [listing] = await this.db.query(
      'SELECT symbol,currency,"symbolId" FROM expense_tracker.market_symbol WHERE "symbolId"=$1 LIMIT 1',
      [key],
    );
    if (!listing) throw new NotFoundException('Listing unavailable');
    const [quote] = await this.provider.quotes(user, [listing]);
    return success(quote ?? null);
  }
  @Get('transactions')
  async transactions(
    @CurrentUser() user: number,
    @Query(
      validate(
        z
          .object({
            year: z
              .string()
              .regex(/^[1-9]\d{3}$/)
              .optional(),
          })
          .strict(),
      ),
    )
    query: { year?: string },
  ) {
    // Read the trades directly so corrections and reversals never leave a duplicate ledger entry.
    const rows = await this.db.query(
      `SELECT id, "accountId", "purchaseDate"::text AS date, symbol, kind AS asset,
      CASE WHEN "receivedCad" IS NULL THEN 'purchase' ELSE 'sale' END AS kind,
      trim_scale(quantity)::text AS quantity,
      coalesce("receivedCad","paidCad")::text AS "amountCad",
      CASE WHEN currency='USD' THEN coalesce("totalUsd",round(quantity*cost,2))::text END AS "amountUsd",
      round(quantity*cost,2)::text AS "unitTotal"
      FROM expense_tracker.holding
      WHERE "userId"=$1 AND "accountId" IS NOT NULL AND "purchaseDate" IS NOT NULL
      AND ($2::int IS NULL OR "purchaseDate" BETWEEN make_date($2,1,1) AND make_date($2,12,31))
      ORDER BY "purchaseDate" DESC, id DESC`,
      [user, query.year ?? null],
    );
    return success(rows);
  }
  @Get() async list(@CurrentUser() user: number) {
    const holdings = await this.db.query(
      `WITH positions AS (
         SELECT min(id) AS id, "accountId", symbol, kind, currency,
                sum(CASE WHEN "receivedCad" IS NULL THEN quantity ELSE -quantity END) AS units,
                expense_tracker.remaining_basis(array_agg(h ORDER BY "purchaseDate" NULLS FIRST, id)) AS basis,
                coalesce(jsonb_agg(jsonb_build_object(
                  'id',id,'date',"purchaseDate",'quantity',trim_scale(quantity)::text,
                  'receivedCad',"receivedCad"::text,'totalUsd',"totalUsd"::text
                ) ORDER BY "purchaseDate" DESC,id DESC) FILTER (WHERE "receivedCad" IS NOT NULL),'[]') AS sales,
                jsonb_agg(jsonb_build_object(
                  'id', id, 'purchaseDate', "purchaseDate",
                  'quantity', trim_scale(quantity)::text, 'cost', trim_scale(cost)::text,
                  'paidCad', "paidCad"::text, 'totalUsd', "totalUsd"::text,
                  'invested', round(coalesce("totalUsd",quantity * cost), 2)::text
                ) ORDER BY "purchaseDate" DESC NULLS LAST, id DESC) FILTER (WHERE "receivedCad" IS NULL) AS purchases
         FROM expense_tracker.holding h
         WHERE "userId" = $1
         GROUP BY "accountId", symbol, kind, currency
       ), quotes AS (
         SELECT DISTINCT ON (symbol, currency) symbol, currency, price, delayed, "tradeTime", "quotedAt"
         FROM expense_tracker.holding
         WHERE "userId" = $1 AND price IS NOT NULL
         ORDER BY symbol, currency, "quotedAt" DESC NULLS LAST, id DESC
       )
       SELECT id, "accountId", symbol, kind, currency, purchases, sales, m.description, m.exchange,
              trim_scale(units)::text AS quantity,
              trim_scale(round(basis / nullif(units,0), 8))::text AS cost,
              trim_scale(price)::text AS price, delayed, "tradeTime", "quotedAt",
              round(basis, 2)::text AS invested, round(coalesce(units * price, CASE WHEN units=0 THEN 0 END), 2)::text AS value,
              round(coalesce(units * price, CASE WHEN units=0 THEN 0 END) - basis, 2)::text AS gain
       FROM positions LEFT JOIN quotes USING (symbol, currency) LEFT JOIN expense_tracker.market_symbol m USING (symbol,currency)
       ORDER BY currency, symbol, id`,
      [user],
    );
    return success({ holdings, connected: this.provider.enabled(user) });
  }
  // Serialize position changes for this owner, including edits to earlier purchases.
  private change<T>(user: number, write: (db: EntityManager) => Promise<T>) {
    return this.db.transaction('READ COMMITTED', async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(7432, $1)', [user]);
      const result = await write(db);
      const invalid = await db.query(
        `SELECT 1 FROM (
        SELECT sum(CASE WHEN "receivedCad" IS NULL THEN quantity ELSE -quantity END)
          OVER (PARTITION BY "accountId",symbol,kind,currency ORDER BY "purchaseDate" NULLS FIRST,id) AS units
        FROM expense_tracker.holding WHERE "userId"=$1
      ) balances WHERE units<0 LIMIT 1`,
        [user],
      );
      if (invalid.length)
        throw new BadRequestException(
          'Sale exceeds the units held on the sale date. Check dates and quantities.',
        );
      return result;
    });
  }
  @Post(':id/sell')
  sell(
    @CurrentUser() user: number,
    @Param('id', id) key: number,
    @Body(validate(sale)) input: z.infer<typeof sale>,
  ) {
    return this.change(user, async (db) => {
      const [position] = await db.query(
        'SELECT currency FROM expense_tracker.holding WHERE "userId"=$1 AND id=$2',
        [user, key],
      );
      if (!position) throw new NotFoundException('Holding not found');
      if ((position.currency === 'USD') !== Boolean(input.totalUsd))
        throw new BadRequestException(
          'Enter both USD and CAD proceeds for US holdings and only CAD for Canadian holdings.',
        );
      if (
        Number(input.totalUsd ?? input.receivedCad) / Number(input.quantity) >=
        1e9
      )
        throw new BadRequestException(
          'Unit price exceeds the supported range.',
        );
      const [row] = await db.query(
        `INSERT INTO expense_tracker.holding
        ("userId","accountId",symbol,kind,currency,"purchaseDate",quantity,cost,"receivedCad","totalUsd")
        SELECT "userId","accountId",symbol,kind,currency,$3,$4,coalesce($6::numeric,$5::numeric)/$4::numeric,$5,$6
        FROM expense_tracker.holding WHERE "userId"=$1 AND id=$2 RETURNING id`,
        [
          user,
          key,
          input.date,
          input.quantity,
          input.receivedCad,
          input.totalUsd ?? null,
        ],
      );
      return success(row, 201);
    });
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
    return this.change(user, async (db) => {
      if (h.accountId) {
        const account = await db.findOneBy(FinancialAccount, {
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
      if (
        (h.cost == null) === (h.totalUsd == null) ||
        (h.currency === 'CAD' && (h.totalUsd || h.paidCad))
      )
        throw new BadRequestException('Enter a unit price or a USD total.');
      if (h.totalUsd && Number(h.totalUsd) / Number(h.quantity) >= 1e9)
        throw new BadRequestException(
          'Unit price exceeds the supported range.',
        );
      if (h.currency === 'USD' && !h.paidCad) {
        const [existing] = key
          ? await db.query(
              'SELECT id FROM expense_tracker.holding WHERE id=$1 AND "userId"=$2 AND "paidCad" IS NULL',
              [key, user],
            )
          : [];
        if (!existing)
          throw new BadRequestException('Enter the amount paid in CAD.');
      }
      const cost = 'coalesce($7::numeric, $9::numeric / $6::numeric)';
      const paid = `CASE WHEN $5 = 'CAD' THEN round($6::numeric * $7::numeric, 2) ELSE $10::numeric END`;
      const args = [
        user,
        h.accountId,
        h.symbol,
        h.kind,
        h.currency,
        h.quantity,
        h.cost ?? null,
        h.purchaseDate,
        h.totalUsd ?? null,
        h.paidCad ?? null,
      ];
      if (!key) {
        const [row] = await db.query(
          `INSERT INTO expense_tracker.holding ("userId","accountId",symbol,kind,currency,quantity,cost,"purchaseDate","totalUsd","paidCad",price,delayed,"tradeTime","quotedAt")
         SELECT $1,$2,$3::varchar,$4,$5,$6,${cost},$8,$9,${paid},q.price,q.delayed,q."tradeTime",q."quotedAt"
         FROM (SELECT 1) seed LEFT JOIN (
           SELECT price,delayed,"tradeTime","quotedAt" FROM expense_tracker.holding
           WHERE "userId"=$1 AND symbol=$3::varchar AND currency=$5 AND price IS NOT NULL
           ORDER BY "quotedAt" DESC NULLS LAST LIMIT 1
         ) q ON true RETURNING id`,
          args,
        );
        return success(row, 201);
      }
      const [, count] = await db.query(
        `UPDATE expense_tracker.holding SET "accountId"=$2,symbol=$3::varchar,kind=$4,currency=$5,quantity=$6,cost=${cost},"purchaseDate"=$8,
 "totalUsd"=$9, "paidCad"=CASE WHEN "paidCad" IS NULL THEN NULL ELSE ${paid} END,
 price=CASE WHEN symbol=$3::varchar AND currency=$5 THEN price END,
 delayed=CASE WHEN symbol=$3::varchar AND currency=$5 THEN delayed END,
 "tradeTime"=CASE WHEN symbol=$3::varchar AND currency=$5 THEN "tradeTime" END,
 "quotedAt"=CASE WHEN symbol=$3::varchar AND currency=$5 THEN "quotedAt" END
 WHERE "userId"=$1 AND id=$11 AND "receivedCad" IS NULL`,
        [...args, key],
      );
      if (!count) throw new NotFoundException('Holding not found');
      return success({ id: key });
    });
  }
  @Delete(':id') async remove(
    @CurrentUser() user: number,
    @Param('id', id) key: number,
  ) {
    return this.change(user, async (db) => {
      const [, count] = await db.query(
        'DELETE FROM expense_tracker.holding WHERE "userId"=$1 AND id=$2',
        [user, key],
      );
      if (!count) throw new NotFoundException('Holding not found');
      return success({ id: key });
    });
  }
  @Post('refresh')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 4, ttl: 60000 } })
  async refresh(@CurrentUser() user: number) {
    const rows = await this.db.query(
      'SELECT DISTINCT symbol,currency,m."symbolId" FROM expense_tracker.holding LEFT JOIN expense_tracker.market_symbol m USING(symbol,currency) WHERE "userId"=$1',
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
