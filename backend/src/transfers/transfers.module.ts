import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { z } from 'zod';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import {
  CurrentUser,
  day,
  id,
  recordId,
  sourceInput,
  success,
  validate,
} from '../common/input';

type Tender = { _from?: string; _to?: string; _tender?: string };
const {
  region,
  fractions,
}: {
  region: Record<string, Record<string, Tender>[]>;
  fractions: Record<string, { _digits: string }>;
} = require('cldr-core/supplemental/currencyData.json').supplemental
  .currencyData;
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const today = new Date().toISOString().slice(0, 10);
const countries = Object.entries(region)
  .flatMap(([code, items]) => {
    if (!/^[A-Z]{2}$/.test(code) || ['ZZ', 'EU', 'EZ'].includes(code))
      return [];
    const currencies = items.flatMap((item) =>
      Object.entries(item)
        .filter(
          ([, v]) =>
            v._tender !== 'false' &&
            (!v._from || v._from <= today) &&
            (!v._to || v._to >= today),
        )
        .map(([currency]) => ({
          currency,
          digits: Number(fractions[currency]?._digits ?? 2),
        })),
    );
    return currencies.length
      ? [{ code, name: names.of(code)!, currencies }]
      : [];
  })
  .sort((a, b) => a.name.localeCompare(b.name));

const amount = z
  .string()
  .regex(/^\d{1,12}(\.\d{1,4})?$/)
  .refine((v) => Number(v) > 0, 'Enter a positive amount');
const code = z.string().length(2);
const currency = z.string().length(3);
const input = z
  .object({
    date: day,
    originCountry: code,
    recipientCountry: code,
    originCurrency: currency,
    recipientCurrency: currency,
    originAmount: amount,
    recipientAmount: amount,
    institutionId: recordId,
    reasonId: recordId.nullable().default(null),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.originCountry === v.recipientCountry)
      ctx.addIssue({
        code: 'custom',
        message: 'Choose two different countries',
      });
    for (const side of ['origin', 'recipient'] as const) {
      const option = countries
        .find((c) => c.code === v[`${side}Country`])
        ?.currencies.find((c) => c.currency === v[`${side}Currency`]);
      if (
        !option ||
        (v[`${side}Amount`].split('.')[1]?.length ?? 0) > option.digits
      )
        ctx.addIssue({
          code: 'custom',
          message: 'Check the ' + side + ' currency and decimal places',
        });
    }
  });
type Transfer = z.infer<typeof input>;

@Controller('transfers')
@UseGuards(JwtAuthGuard)
class TransfersController {
  constructor(private readonly db: EntityManager) {}
  @Get('countries') options() {
    return success(countries);
  }
  @Get('reasons') async reasons(@CurrentUser() owner: number) {
    return success(
      await this.db.query(
        'SELECT id,name FROM expense_tracker.transfer_reason WHERE "userId"=$1 ORDER BY lower(name)',
        [owner],
      ),
    );
  }
  @Post('reasons') async reason(
    @CurrentUser() owner: number,
    @Body(validate(sourceInput)) body: { name: string },
  ) {
    const [row] = await this.db.query(
      'INSERT INTO expense_tracker.transfer_reason ("userId",name) VALUES ($1,$2) RETURNING id,name',
      [owner, body.name],
    );
    return success(row, 201);
  }
  @Get() async list(@CurrentUser() owner: number) {
    return success(
      await this.db.query(
        `SELECT t.id, to_char(t.date, 'YYYY-MM-DD') AS date,
                t."originCountry", t."recipientCountry", t."originCurrency", t."recipientCurrency",
                trim_scale(t."originAmount")::text AS "originAmount",
                trim_scale(t."recipientAmount")::text AS "recipientAmount",
                -- Round half up in cents before division can lose precision.
                (div(t."recipientAmount" * 200 + t."originAmount", 2 * t."originAmount") / 100)::numeric(22,2)::text AS rate,
                t."reasonId", r.name AS reason, t."institutionId", s.name AS "institutionName"
         FROM expense_tracker.foreign_transfer t
         LEFT JOIN expense_tracker.transfer_reason r
           ON r.id = t."reasonId" AND r."userId" = t."userId"
         LEFT JOIN expense_tracker.institution s
           ON s.id = t."institutionId" AND s."userId" = t."userId"
         WHERE t."userId" = $1
         ORDER BY t.date DESC, t.id DESC`,
        [owner],
      ),
    );
  }
  @Post() create(
    @CurrentUser() owner: number,
    @Body(validate(input)) body: Transfer,
  ) {
    return this.save(owner, body);
  }
  @Patch(':id') update(
    @CurrentUser() owner: number,
    @Param('id', id) key: number,
    @Body(validate(input)) body: Transfer,
  ) {
    return this.save(owner, body, key);
  }
  private async save(owner: number, v: Transfer, key?: number) {
    const [owned] = await this.db.query(
      `SELECT EXISTS (
         SELECT 1 FROM expense_tracker.institution WHERE "userId" = $1 AND id = $2
       ) AS institution,
       EXISTS (
         SELECT 1 FROM expense_tracker.transfer_reason WHERE "userId" = $1 AND id = $3
       ) AS reason`,
      [owner, v.institutionId, v.reasonId],
    );
    if (v.reasonId && !owned.reason)
      throw new BadRequestException('Choose one of your transfer reasons');
    if (!owned.institution)
      throw new BadRequestException(
        'Choose one of your financial institutions',
      );
    const args = [
      owner,
      v.date,
      v.originCountry,
      v.recipientCountry,
      v.originCurrency,
      v.recipientCurrency,
      v.originAmount,
      v.recipientAmount,
      v.reasonId,
      v.institutionId,
    ];
    if (key) {
      const [, affected] = await this.db.query(
        `UPDATE expense_tracker.foreign_transfer
         SET date = $2, "originCountry" = $3, "recipientCountry" = $4,
             "originCurrency" = $5, "recipientCurrency" = $6,
             "originAmount" = $7, "recipientAmount" = $8,
             "reasonId" = $9, "institutionId" = $10
         WHERE "userId" = $1 AND id = $11`,
        [...args, key],
      );
      if (!affected) throw new NotFoundException('Transfer not found');
      return success({ id: key });
    }
    const [row] = await this.db.query(
      `INSERT INTO expense_tracker.foreign_transfer
         ("userId", date, "originCountry", "recipientCountry", "originCurrency",
          "recipientCurrency", "originAmount", "recipientAmount", "reasonId", "institutionId")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id`,
      args,
    );
    return success(row, 201);
  }
  @Delete(':id') async remove(
    @CurrentUser() owner: number,
    @Param('id', id) key: number,
  ) {
    const [, affected] = await this.db.query(
      'DELETE FROM expense_tracker.foreign_transfer WHERE "userId" = $1 AND id = $2',
      [owner, key],
    );
    if (!affected) throw new NotFoundException('Transfer not found');
    return success({ id: key });
  }
}
@Module({ controllers: [TransfersController] })
export class TransfersModule {}
