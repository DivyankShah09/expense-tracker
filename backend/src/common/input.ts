import {
  BadRequestException,
  PipeTransform,
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';
import { z } from 'zod';

export const CurrentUser = createParamDecorator(
  (_, ctx: ExecutionContext): number =>
    ctx.switchToHttp().getRequest().user.userId,
);

export function validate(schema: z.ZodTypeAny): PipeTransform {
  return {
    transform(value: unknown) {
      const parsed = schema.safeParse(value);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new BadRequestException(
          issue.code === 'unrecognized_keys'
            ? 'Unexpected request fields'
            : [issue.path.join('.'), issue.message].filter(Boolean).join(' '),
        );
      }
      return parsed.data;
    },
  };
}

export const id = validate(
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(2147483647)),
);
const text = (limit: number) => z.string().trim().min(1).max(limit);
export const email = z.string().trim().max(254).email();
export const login = z
  .object({ email, password: z.string().min(1).max(1024) })
  .strict();
export const signup = login.extend({
  name: text(100),
  gender: text(50),
  age: z.number().int().min(1).max(130),
});
export const day = z
  .string()
  .date()
  .refine(
    (d) => d >= '1000-01-01' && d <= '9998-12-31',
    'Invalid calendar date',
  );
export const filters = z
  .object({
    year: z
      .string()
      .regex(/^[1-9]\d{3}$/)
      .refine((y) => y !== '9999')
      .optional(),
    startDate: day.optional(),
    endDate: day.optional(),
  })
  .strict()
  .refine(
    (f) => !f.startDate || !f.endDate || f.startDate <= f.endDate,
    'Invalid date range',
  );
export type Filters = z.infer<typeof filters>;
const transaction = z
  .object({
    title: text(100),
    description: text(500),
    amount: z
      .number()
      .finite()
      .positive()
      .max(999999999999.99)
      .refine(
        (n) => /^\d+(\.\d{1,2})?$/.test(String(n)),
        'Use at most two decimal places',
      ),
    date: day,
    accountId: z.number().int().positive().max(2147483647).nullish(),
  })
  .strict();
export const sourceInput = z.object({ name: text(80) }).strict();
export const income = transaction.extend({
  sourceId: z.number().int().positive().max(2147483647).nullish(),
});
export const expense = transaction.extend({ category: text(60) });
export const recurring = expense.extend({
  frequency: z.enum(['daily', 'weekly', 'bi-weekly', 'tri-weekly', 'monthly']),
});
export type Entry = {
  title: string;
  description: string;
  amount: number;
  date: string;
  sourceId?: number | null;
  category?: string;
  accountId?: number | null;
};
export type Schedule = Entry & { category: string; frequency: string };
export const nonEmpty = (v: object) => Object.keys(v).length > 0;
export const success = (data: unknown, statusCode = 200) => ({
  statusCode,
  statusMessage: 'Success',
  data,
});
