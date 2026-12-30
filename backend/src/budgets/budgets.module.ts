import {
  Module,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { z } from 'zod';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { CurrentUser, validate, id, success, recordId } from '../common/input';
import { requireAccount } from '../institutions/accounts';
import { effective, shift, summarize, Rule, Spending } from './plan';

const scope = z
  .object({
    period: z
      .string()
      .regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/)
      .refine((p) => p < '9999'),
    accountId: z
      .string()
      .regex(/^[1-9]\d*$/)
      .transform(Number)
      .pipe(recordId)
      .optional(),
  })
  .strict();
const settings = z
  .object({
    amount: z.number().positive().max(999999999999.99).multipleOf(0.01),
    repeating: z.boolean().default(false),
    rollover: z.boolean().default(false),
    threshold: z.number().int().min(1).max(100).default(80),
    notes: z.string().trim().max(250).default(''),
  })
  .strict();
const create = settings.extend({
  category: z.string().min(1).max(80).nullable(),
});
const removal = scope.extend({ future: z.enum(['true', 'false']).optional() });
type Scope = z.infer<typeof scope>;
type Settings = z.infer<typeof settings>;

@Controller('budgets')
@UseGuards(JwtAuthGuard)
class BudgetsController {
  constructor(private readonly db: EntityManager) {}

  private async rules(
    tx: EntityManager,
    user: number,
    s: Scope,
    lock = false,
  ): Promise<Rule[]> {
    if (lock)
      await tx.query(
        'SELECT id FROM expense_tracker."user" WHERE id=$1 FOR UPDATE',
        [user],
      );
    await requireAccount(tx, user, s.accountId);
    return tx.query(
      `SELECT b.id,c.name AS category,to_char(b.period,'YYYY-MM') AS period,
   (b.amount*100)::float8 AS amount,b.repeating,b.rollover,b.threshold,b.notes
   FROM expense_tracker.budget b LEFT JOIN expense_tracker.category c ON c.id=b."categoryId"
   WHERE b."userId"=$1 AND coalesce(b."accountId",0)=$2 AND b.period <= $3
   ORDER BY b.period,b.id`,
      [user, s.accountId ?? 0, s.period + '-01'],
    );
  }
  @Get() async list(
    @CurrentUser() user: number,
    @Query(validate(scope)) s: Scope,
  ) {
    const rules = await this.rules(this.db, user, s);
    const first = effective(rules, s.period).some((r) => r.rollover)
      ? rules.find((r) => r.rollover)?.period || s.period
      : s.period;
    const rows: Spending[] = await this.db.query(
      `SELECT to_char(e.date,'YYYY-MM') AS period,c.name AS category,
    (sum(e.amount)*100)::float8 AS spent
    FROM expense_tracker.expense e JOIN expense_tracker.category c ON c.id=e."categoryId"
    WHERE e."userId"=$1 AND e.date >= $2 AND e.date < $3::date + interval '1 month'
    AND ($4::integer IS NULL OR e."accountId"=$4)
    GROUP BY 1,2`,
      [user, first + '-01', s.period + '-01', s.accountId ?? null],
    );
    return success(summarize(rules, rows, s.period, first));
  }

  private async write(
    tx: EntityManager,
    user: number,
    s: Scope,
    category: string | null,
    v: Settings,
    remove = false,
  ) {
    const [cat] = category
      ? await tx.query(
          'SELECT id FROM expense_tracker.category WHERE name=$1',
          [category],
        )
      : [];
    if (category && !cat) throw new BadRequestException('Unknown category');
    const args = [user, s.accountId ?? null, s.period + '-01', cat?.id ?? null];
    // Replace the selected month only. Earlier versions stay intact.
    await tx.query(
      `DELETE FROM expense_tracker.budget WHERE "userId"=$1
    AND "accountId" IS NOT DISTINCT FROM $2::integer AND period=$3
    AND "categoryId" IS NOT DISTINCT FROM $4::integer AND (NOT repeating OR $5)`,
      [...args, v.repeating],
    );
    const [row] = await tx.query(
      `INSERT INTO expense_tracker.budget
    ("userId","accountId",period,"categoryId",amount,repeating,rollover,threshold,notes)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [
        ...args,
        remove ? null : v.amount,
        v.repeating,
        v.rollover,
        v.threshold,
        v.notes,
      ],
    );
    return row;
  }
  @Post() add(
    @CurrentUser() user: number,
    @Query(validate(scope)) s: Scope,
    @Body(validate(create)) v: z.infer<typeof create>,
  ) {
    return this.db.transaction(async (tx) => {
      const rules = await this.rules(tx, user, s, true);
      if (effective(rules, s.period).some((r) => r.category === v.category))
        throw new ConflictException('A budget already exists for this month.');
      return success(await this.write(tx, user, s, v.category, v), 201);
    });
  }
  @Post('copy') copy(
    @CurrentUser() user: number,
    @Query(validate(scope)) s: Scope,
  ) {
    return this.db.transaction(async (tx) => {
      const rules = await this.rules(tx, user, s, true);
      const existing = effective(rules, s.period);
      let copied = 0;
      for (const r of effective(rules, shift(s.period, -1))) {
        if (existing.some((b) => b.category === r.category)) continue;
        await this.write(tx, user, s, r.category, {
          ...r,
          amount: r.amount / 100,
          repeating: false,
        });
        copied++;
      }
      return success({ copied }, 201);
    });
  }
  @Patch(':id') edit(
    @CurrentUser() user: number,
    @Param('id', id) key: number,
    @Query(validate(scope)) s: Scope,
    @Body(validate(settings)) v: Settings,
  ) {
    return this.change(user, key, s, v);
  }
  @Delete(':id') delete(
    @CurrentUser() user: number,
    @Param('id', id) key: number,
    @Query(validate(removal)) s: z.infer<typeof removal>,
  ) {
    return this.change(user, key, s, undefined, s.future === 'true');
  }
  private change(
    user: number,
    key: number,
    s: Scope,
    v?: Settings,
    future = false,
  ) {
    return this.db.transaction(async (tx) => {
      const rules = await this.rules(tx, user, s, true);
      const current = effective(rules, s.period).find((r) => r.id === key);
      if (!current) throw new NotFoundException('Budget not found');
      const row = await this.write(
        tx,
        user,
        s,
        current.category,
        v ?? {
          amount: 0,
          repeating: future,
          rollover: false,
          threshold: 80,
          notes: '',
        },
        !v,
      );
      return success(v ? row : { id: key });
    });
  }
}
@Module({ controllers: [BudgetsController] })
export class BudgetsModule {}
