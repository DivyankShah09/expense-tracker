import { PortfolioModule } from '../src/portfolio/portfolio.module';
import { BudgetsModule } from '../src/budgets/budgets.module';
import { TransfersModule } from '../src/transfers/transfers.module';
import { InstitutionsModule } from '../src/institutions/institutions.module';
import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { RecoveryMail } from '../src/auth/recovery-mail';
import { IncomeModule } from '../src/income/income.module';
import { ExpenseModule } from '../src/expense/expense.module';
import { RecurringExpenseModule } from '../src/recurring-expense/recurring-expense.module';
import { RecurringExpenseService } from '../src/recurring-expense/recurring-expense.service';
import { HttpErrors } from '../src/common/http-errors';
import { JwtService } from '@nestjs/jwt';

jest.setTimeout(30000);
let app: INestApplication, db: DataSource, schedules: RecurringExpenseService;
const api = () => request(app.getHttpServer());
const mail = {
  checkConfiguration: jest.fn(),
  send: jest.fn().mockResolvedValue(undefined),
};
const account = (name: string) => ({
  name,
  email: name + '@example.com',
  age: 32,
  gender: 'other',
  password: 'Example1!',
});
const income = {
  title: 'Job',
  description: 'Monthly',
  amount: 22.35,
  date: '2024-02-29',
};
const expense = { ...income, category: 'grocery' };
const header = { 'X-Expense-Client': 'web' };
const login = (name: string) =>
  api().post('/auth/login').set(header).send(accountLogin(name));
const accountLogin = (name: string) => ({
  email: account(name).email,
  password: account(name).password,
});
const token = (r: request.Response) => 'Bearer ' + r.body.data.access_token;
const cookie = (r: request.Response) =>
  r.headers['set-cookie'][0].split(';')[0];
let a: string, b: string, first: request.Response, second: request.Response;

beforeAll(async () => {
  if (!process.env.ET_TEST_PASSWORD) throw Error('Use npm run test:e2e');
  const mod = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ ignoreEnvFile: true, isGlobal: true }),
      TypeOrmModule.forRoot({
        type: 'postgres',
        host: '127.0.0.1',
        port: Number(process.env.ET_TEST_PORT),
        username: 'postgres',
        password: process.env.ET_TEST_PASSWORD,
        database: 'postgres',
        schema: 'expense_tracker',
        synchronize: false,
        autoLoadEntities: true,
        retryAttempts: 1,
      }),
      AuthModule,
      InstitutionsModule,
      PortfolioModule,
      BudgetsModule,
      TransfersModule,
      ExpenseModule,
      IncomeModule,
      RecurringExpenseModule,
    ],
  })
    .overrideProvider(RecoveryMail)
    .useValue(mail)
    .compile();
  app = mod.createNestApplication();
  app.useGlobalFilters(new HttpErrors());
  await app.init();
  db = app.get(DataSource);
  schedules = app.get(RecurringExpenseService);
  const schema = readFileSync('sql/supabase.sql', 'utf8');
  const migration = readFileSync(
    'migrations/sessions-and-recurrence.sql',
    'utf8',
  );
  await db.query(
    schema.split('CREATE TABLE IF NOT EXISTS expense_tracker.session')[0] +
      'COMMIT;',
  );
  await db.query(`INSERT INTO expense_tracker."user" (name,email,password,age,gender) VALUES ('fixture','before@example.com','fixture',32,'other');
 INSERT INTO expense_tracker.recurring_expense (title,description,amount,"nextDate",frequency,"userId","categoryId") VALUES ('Before','Before',10,'2026-01-31','monthly',1,1)`);
  await db.query(migration);
  await db.query(migration);
  const institutionsSQL = readFileSync(
    'migrations/financial-institutions.sql',
    'utf8',
  );
  await db.query(institutionsSQL);
  await db.query(institutionsSQL);
  expect(
    (
      await db.query(
        'SELECT "accountId" FROM expense_tracker.recurring_expense',
      )
    )[0].accountId,
  ).toBeNull();
  const sourcesSQL = readFileSync('migrations/income-sources.sql', 'utf8');
  await db.query(sourcesSQL);
  await db.query(sourcesSQL);
  const transfers = readFileSync('migrations/foreign-transfers.sql', 'utf8');
  await db.query(transfers);
  await db.query(transfers);
  const transferSources = readFileSync(
    'migrations/transfer-sources.sql',
    'utf8',
  );
  await db.query(
    'ALTER TABLE expense_tracker.foreign_transfer ADD COLUMN "sourceId" integer',
  );
  await db.query(transferSources);
  await db.query(
    `SELECT "institutionId", "reasonId" FROM expense_tracker.foreign_transfer LIMIT 0`,
  );
  expect(
    await db.query(
      `SELECT table_name FROM information_schema.columns WHERE table_schema='expense_tracker' AND table_name IN ('income','foreign_transfer') AND column_name='sourceId'`,
    ),
  ).toEqual([{ table_name: 'income' }]);
  await db.query(transferSources);
  await db.query(`
 INSERT INTO expense_tracker.institution ("userId",name) VALUES (1,'Fixture bank');
 INSERT INTO expense_tracker.financial_account ("userId","institutionId",type,name,"openingBalance") VALUES (1,1,'Savings','Fixture',10);
 INSERT INTO expense_tracker.income ("userId","accountId",amount,title,description,date) VALUES (1,1,40.25,'Pay','Pay','2024-01-01');
 INSERT INTO expense_tracker.expense ("userId","accountId",amount,title,description,date,"categoryId") VALUES (1,1,5.15,'Food','Food','2024-01-01',1);`);
  const balances = readFileSync('migrations/account-balances.sql', 'utf8');
  await db.query(balances);
  await db.query(balances);
  expect(
    await db.query(
      'SELECT "currentBalance" FROM expense_tracker.financial_account WHERE id=1',
    ),
  ).toEqual([{ currentBalance: '45.10' }]);
  await db.query(readFileSync('migrations/account-transfers.sql', 'utf8'));
  await db.query(schema);
  expect(
    (
      await db.query(
        'SELECT "billingDay",active FROM expense_tracker.recurring_expense',
      )
    )[0],
  ).toEqual({ billingDay: 31, active: true });
  await db.query('DELETE FROM expense_tracker.recurring_expense');
  for (const name of ['alice', 'bob'])
    await api().post('/auth/signup').send(account(name)).expect(201);
  first = await login('alice').expect(200);
  second = await login('bob').expect(200);
  a = token(first);
  b = token(second);
});
afterAll(async () => {
  await app?.close();
});
it('isolates monthly budgets, rolls unused funds forward and preserves posted expenses', async () => {
  await db.query(readFileSync('migrations/budgets.sql', 'utf8'));
  const jan = '/budgets?period=2032-01',
    feb = '/budgets?period=2032-02';
  const get = async (url: string) =>
    (await api().get(url).set('Authorization', a).expect(200)).body.data;
  const data = {
    category: 'grocery',
    amount: 100,
    repeating: true,
    rollover: true,
  };
  await api().get(jan).expect(401);
  await api()
    .get('/budgets?period=2032-13')
    .set('Authorization', a)
    .expect(400);
  await api()
    .post(jan)
    .set('Authorization', a)
    .send({ ...data, amount: -1 })
    .expect(400);
  const created = await api()
    .post(jan)
    .set('Authorization', a)
    .send(data)
    .expect(201);
  const key = created.body.data.id;
  await api().post(jan).set('Authorization', a).send(data).expect(409);
  await api()
    .delete('/budgets/' + key + '?period=2032-01')
    .set('Authorization', b)
    .expect(404);
  const e = await api()
    .post('/expenses')
    .set('Authorization', a)
    .send({ ...expense, date: '2032-01-31' })
    .expect(201);
  expect((await get(jan)).spent).toBe(22.35);
  expect((await get(feb)).budgets[0].carried).toBe(77.65);
  await api()
    .patch('/budgets/' + key + '?period=2032-02')
    .set('Authorization', a)
    .send({ amount: 125, rollover: true })
    .expect(200);
  expect((await get(jan)).budgets[0].amount).toBe(100);
  expect((await get(feb)).budgets[0].amount).toBe(125);
  expect((await get('/budgets?period=2032-03')).budgets[0]).toMatchObject({
    amount: 100,
    carried: 202.65,
  });
  await api()
    .post(jan)
    .set('Authorization', a)
    .send({ category: null, amount: 500 })
    .expect(201);
  const copy = await api()
    .post('/budgets/copy?period=2032-02')
    .set('Authorization', a)
    .send({})
    .expect(201);
  expect(copy.body.data.copied).toBe(1);
  await api()
    .delete('/budgets/' + key + '?period=2032-01')
    .set('Authorization', a)
    .expect(200);
  expect((await get(jan)).spent).toBe(22.35);
  await api()
    .delete('/expenses/' + e.body.data.id)
    .set('Authorization', a)
    .expect(200);
});
it('protects profiles and rejects unknown or sensitive registration fields', async () => {
  await api().get('/users/me').expect(401);
  for (const path of ['/users', '/users/1', '/users/alice@example.com'])
    await api().get(path).set('Authorization', a).expect(404);
  await api().post('/users').send(account('third')).expect(404);
  const me = await api().get('/users/me').set('Authorization', a).expect(200);
  expect(me.body.data).toEqual({
    id: first.body.data.id,
    email: 'alice@example.com',
    name: 'alice',
    gender: 'other',
    age: 32,
  });
  await api()
    .post('/auth/signup')
    .send({ ...account('bad'), sessionVersion: 8 })
    .expect(400);
  await api().post('/auth/signup').send(account('alice')).expect(409);
});
it.each(['incomes', 'expenses'])(
  'isolates %s on every operation',
  async (path) => {
    const item = path === 'expenses' ? expense : income;
    const url = '/' + path;
    await api().get(url).expect(401);
    const result = await api()
      .post(url)
      .set('Authorization', a)
      .send(item)
      .expect(201);
    const record = url + '/' + result.body.data.id;
    await api()
      .post(url)
      .set('Authorization', b)
      .send({ ...item, userId: first.body.data.id })
      .expect(400);
    await api()
      .get(url + '?userId=1')
      .set('Authorization', b)
      .expect(400);
    expect(
      (
        await api()
          .get(url + '?year=2024')
          .set('Authorization', b)
      ).body.data,
    ).toEqual([]);
    await api().get(record).set('Authorization', b).expect(404);
    await api()
      .patch(record)
      .set('Authorization', b)
      .send({ amount: 33 })
      .expect(404);
    await api().delete(record).set('Authorization', b).expect(404);
    await api()
      .patch(record)
      .set('Authorization', a)
      .send({ amount: 12.34 })
      .expect(200);
    expect(
      (await api().get(record).set('Authorization', a)).body.data.amount,
    ).toBe(12.34);
    if (path === 'expenses') {
      const report =
        '/expenses/summary?year=2024&startDate=2024-02-29&endDate=2024-02-29';
      expect(
        (await api().get(report).set('Authorization', b)).body.data,
      ).toEqual([]);
      expect(
        (await api().get(report).set('Authorization', a)).body.data[0].amount,
      ).toBe(12.34);
    }
    await api().delete(record).set('Authorization', a).expect(200);
    await api().get(record).set('Authorization', a).expect(404);
  },
);
it('rejects invalid dates, amounts, categories, IDs and filters', async () => {
  for (const change of [
    { amount: -1 },
    { amount: 0.123 },
    { date: '2025-02-29' },
    { category: 'unknown' },
    { title: ' ' },
    { amount: '40' },
  ]) {
    await api()
      .post('/expenses')
      .set('Authorization', a)
      .send({ ...expense, ...change })
      .expect(400);
  }
  await api().patch('/expenses/1').set('Authorization', a).send({}).expect(400);
  await api().get('/expenses/0').set('Authorization', a).expect(400);
  await api()
    .get('/expenses?startDate=2026-04-01&endDate=2025-01-01')
    .set('Authorization', a)
    .expect(400);
  await api()
    .post('/recurring-expenses')
    .set('Authorization', a)
    .send({ ...expense, frequency: 'invalid' })
    .expect(400);
});
it('locks overdue schedules, respects the billing day and preserves posted expenses', async () => {
  const path = '/recurring-expenses';
  const { body } = await api()
    .post(path)
    .set('Authorization', a)
    .send({ ...expense, frequency: 'monthly', date: '2096-01-31' })
    .expect(201);
  const record = path + '/' + body.data.id;
  expect((await api().get(path).set('Authorization', b)).body.data).toEqual([]);
  await api()
    .patch(record)
    .set('Authorization', b)
    .send({ active: false })
    .expect(404);
  await api().delete(record).set('Authorization', b).expect(404);
  const now = new Date('2096-03-31T01:00:00Z');
  await api()
    .patch(record)
    .set('Authorization', a)
    .send({ active: false })
    .expect(200);
  await schedules.processDue(now);
  const dates = async () =>
    (
      await db.query(
        'SELECT "scheduledDate"::text AS d FROM expense_tracker.expense WHERE "scheduledDate" IS NOT NULL ORDER BY date',
      )
    ).map((row) => row.d);
  expect(await dates()).toEqual([]);
  await api()
    .patch(record)
    .set('Authorization', a)
    .send({ active: true })
    .expect(200);
  await Promise.all([schedules.processDue(now), schedules.processDue(now)]);
  await schedules.processDue(now);
  expect(await dates()).toEqual(['2096-01-31', '2096-02-29', '2096-03-31']);
  await api().delete(record).set('Authorization', a).expect(200);
  expect(await dates()).toHaveLength(3);
});
it('rolls back a failed occurrence, retries safely and does not duplicate existing dates', async () => {
  const path = '/recurring-expenses';
  const { body } = await api()
    .post(path)
    .set('Authorization', a)
    .send({ ...expense, date: '2097-04-01', frequency: 'daily' })
    .expect(201);
  const schedule = body.data.id;
  const now = new Date('2097-04-02T01:00Z');
  const logs = jest
    .spyOn((schedules as any).logger, 'error')
    .mockImplementation(() => {});
  await db.query(
    `ALTER TABLE expense_tracker.recurring_expense ADD CONSTRAINT simulate_failure CHECK ("nextDate" < '2097-04-03')`,
  );
  try {
    await schedules.processDue(now);
    expect(logs).toHaveBeenCalled();
    expect(
      await db.query(
        'SELECT id FROM expense_tracker.expense WHERE "scheduleId"=$1',
        [schedule],
      ),
    ).toHaveLength(0);
  } finally {
    logs.mockRestore();
    await db.query(
      'ALTER TABLE expense_tracker.recurring_expense DROP CONSTRAINT simulate_failure',
    );
  }
  await schedules.processDue(now);
  await db.query(
    `UPDATE expense_tracker.recurring_expense SET "nextDate"='2097-04-01' WHERE id=$1`,
    [schedule],
  );
  await schedules.processDue(now);
  expect(
    await db.query(
      'SELECT id FROM expense_tracker.expense WHERE "scheduleId"=$1',
      [schedule],
    ),
  ).toHaveLength(2);
  await api()
    .delete(path + '/' + schedule)
    .set('Authorization', a)
    .expect(200);
});
it('creates an initial expense atomically and rejects unknown categories', async () => {
  const path = '/recurring-expenses';
  const input = {
    ...expense,
    date: new Date().toISOString().slice(0, 10),
    frequency: 'weekly',
  };
  await api()
    .post(path)
    .set('Authorization', a)
    .send({ ...input, category: 'missing' })
    .expect(400);
  const { body } = await api()
    .post(path)
    .set('Authorization', a)
    .send(input)
    .expect(201);
  expect(
    await db.query(
      'SELECT id FROM expense_tracker.expense WHERE "scheduleId"=$1',
      [body.data.id],
    ),
  ).toHaveLength(1);
  await api()
    .delete(path + '/' + body.data.id)
    .set('Authorization', a)
    .expect(200);
});
it('isolates reusable income sources and supports assigning and clearing them', async () => {
  const path = '/incomes/sources';
  await api().get(path).expect(401);
  const add = (name: string) =>
    api().post(path).set('Authorization', a).send({ name });
  await add('   ').expect(400);
  const { id: sourceId } = (await add('  Payroll  ').expect(201)).body.data;
  await add('payroll').expect(409);
  expect((await api().get(path).set('Authorization', b)).body.data).toEqual([]);
  expect((await api().get(path).set('Authorization', a)).body.data).toEqual([
    { id: sourceId, name: 'Payroll' },
  ]);
  await api()
    .post('/incomes')
    .set('Authorization', b)
    .send({ ...income, sourceId })
    .expect(400);
  await api()
    .post('/expenses')
    .set('Authorization', a)
    .send({ ...expense, sourceId })
    .expect(400);
  const row = (
    await api()
      .post('/incomes')
      .set('Authorization', a)
      .send({ ...income, sourceId })
      .expect(201)
  ).body.data;
  const url = '/incomes/' + row.id;
  const read = async () =>
    (await api().get(url).set('Authorization', a).expect(200)).body.data;
  expect(await read()).toMatchObject({ sourceId, sourceName: 'Payroll' });
  await api()
    .patch(url)
    .set('Authorization', a)
    .send({ sourceId: null })
    .expect(200);
  expect(await read()).toMatchObject({ sourceId: null, sourceName: null });
  await api().delete(url).set('Authorization', a).expect(200);
});

it('scopes foreign transfers and reasons and rounds the received/sent rate half up', async () => {
  const path = '/transfers',
    reasons = path + '/reasons';
  await api().get(path).expect(401);
  const reason = (
    await api()
      .post(reasons)
      .set('Authorization', a)
      .send({ name: 'Family' })
      .expect(201)
  ).body.data;
  await api()
    .post(reasons)
    .set('Authorization', a)
    .send({ name: 'family' })
    .expect(409);
  const list = async (url: string, token: string) =>
    (await api().get(url).set('Authorization', token).expect(200)).body.data;
  expect(await list(reasons, b)).toEqual([]);
  const institutionId = (
    await api()
      .post('/institutions')
      .set('Authorization', a)
      .send({ name: 'Test Bank' })
      .expect(201)
  ).body.data.id;
  const data = {
    institutionId,
    date: '2026-01-23',
    originCountry: 'CA',
    recipientCountry: 'IN',
    originCurrency: 'CAD',
    recipientCurrency: 'INR',
    originAmount: '200',
    recipientAmount: '12401',
    reasonId: reason.id,
  };
  await api().post(path).set('Authorization', b).send(data).expect(400);
  for (const invalid of [
    { institutionId: undefined },
    { originAmount: '0' },
    { recipientAmount: '-2' },
    { originCurrency: 'USD' },
    { originCountry: 'XX' },
    { date: '2026-02-30' },
    { recipientAmount: '0.001' },
    { rate: '10' },
  ])
    await api()
      .post(path)
      .set('Authorization', a)
      .send({ ...data, ...invalid })
      .expect(400);
  await api()
    .post(path)
    .set('Authorization', b)
    .send({ ...data, reasonId: null, institutionId })
    .expect(400);
  const url =
    path +
    '/' +
    (
      await api()
        .post(path)
        .set('Authorization', a)
        .send({ ...data, institutionId })
        .expect(201)
    ).body.data.id;
  expect(await list(path, b)).toEqual([]);
  expect((await list(path, a))[0]).toMatchObject({
    ...data,
    rate: '62.01',
    reason: 'Family',
    institutionId,
    institutionName: 'Test Bank',
  });
  await api()
    .patch(url)
    .set('Authorization', b)
    .send({ ...data, reasonId: null })
    .expect(400);
  await api().delete(url).set('Authorization', b).expect(404);
  await api()
    .patch(url)
    .set('Authorization', a)
    .send({ ...data, reasonId: null, recipientAmount: '12400' })
    .expect(200);
  expect((await list(path, a))[0]).toMatchObject({
    rate: '62.00',
    reason: null,
  });
  expect((await list(path, a))[0].institutionId).toBe(institutionId);
  await api()
    .patch(url)
    .set('Authorization', a)
    .send({ ...data, institutionId: null })
    .expect(400);
  await api()
    .delete('/institutions/' + institutionId)
    .set('Authorization', a)
    .expect(409);
  await api().delete(url).set('Authorization', a).expect(200);
  expect(await list(path, a)).toEqual([]);
  await api()
    .delete('/institutions/' + institutionId)
    .set('Authorization', a)
    .expect(200);
});

it('stores exact balances across concurrent deposits, rollbacks and account changes', async () => {
  const read = async () =>
    (
      await db.query(
        'SELECT "currentBalance" AS balance FROM expense_tracker.financial_account WHERE id=1',
      )
    )[0].balance;
  const deposit = `INSERT INTO expense_tracker.income ("userId","accountId",amount,title,description,date) VALUES (1,1,0.01,'Concurrent','Pay','2024-02-01')`;
  expect(await read()).toBe('45.10');
  await Promise.all(Array.from({ length: 12 }, () => db.query(deposit)));
  expect(await read()).toBe('45.22');
  await expect(
    db.transaction(async (tx) => {
      await tx.query(deposit);
      throw Error('rollback');
    }),
  ).rejects.toThrow('rollback');
  expect(await read()).toBe('45.22');
  await db.query(
    `DELETE FROM expense_tracker.income WHERE "userId"=1 AND title='Concurrent'`,
  );
  expect(await read()).toBe('45.10');
  await db.query(
    `UPDATE expense_tracker.financial_account SET "openingBalance"=-100,type='Credit card' WHERE id=1`,
  );
  expect(await read()).toBe('64.90');
  await db.query(
    `DELETE FROM expense_tracker.income WHERE "userId"=1; DELETE FROM expense_tracker.expense WHERE "userId"=1;`,
  );
  expect(await read()).toBe('100.00');
});

it('groups owner-only accounts and protects linked records', async () => {
  const path = '/institutions';
  await api().get(path).expect(401);
  const created = await api()
    .post(path)
    .set('Authorization', a)
    .send({
      name: 'Maple Bank',
      account: { name: 'Daily', type: 'Chequing', openingBalance: 1234.56 },
    })
    .expect(201);
  const bank = path + '/' + created.body.data.id;
  const accountId = created.body.data.account.id;
  const accountUrl = path + '/accounts/' + accountId;
  await api()
    .post(path)
    .set('Authorization', a)
    .send({ name: ' maple bank ' })
    .expect(409);
  await api()
    .post(bank + '/accounts')
    .set('Authorization', b)
    .send({ name: 'Other', type: 'Savings' })
    .expect(404);
  await api()
    .post(bank + '/accounts')
    .set('Authorization', a)
    .send({ name: 'Unknown', type: 'invalid' })
    .expect(400);
  await api()
    .post(bank + '/accounts')
    .set('Authorization', a)
    .send({ name: 'Rainy day', type: 'Savings' })
    .expect(201);
  await api()
    .post(bank + '/accounts')
    .set('Authorization', a)
    .send({ name: 'Visa', type: 'Credit card', openingBalance: -45.67 })
    .expect(201);
  await api()
    .post(path)
    .set('Authorization', a)
    .send({
      name: 'Wealthsimple',
      account: { name: 'Investments', type: 'TFSA' },
    })
    .expect(201);
  expect((await api().get(path).set('Authorization', b)).body.data).toEqual([]);
  const mine = (await api().get(path).set('Authorization', a)).body.data;
  expect(mine[0].accounts.map((x) => x.openingBalance)).toEqual([
    1234.56, 0, -45.67,
  ]);
  for (const openingBalance of [1.234, 1e12, '12', null]) {
    await api()
      .patch(accountUrl)
      .set('Authorization', a)
      .send({ name: 'Daily', type: 'Chequing', openingBalance })
      .expect(400);
  }
  expect(mine[1].accounts[0].type).toBe('TFSA');
  await api()
    .patch(bank)
    .set('Authorization', b)
    .send({ name: 'Changed' })
    .expect(404);
  await api().delete(accountUrl).set('Authorization', b).expect(404);
  await api().delete(bank).set('Authorization', a).expect(409);
  await api()
    .patch(accountUrl)
    .set('Authorization', a)
    .send({ name: 'Primary', type: 'Chequing' })
    .expect(200);
  const balance = async () =>
    (await api().get(path).set('Authorization', a)).body.data[0].accounts.find(
      (x) => x.id === accountId,
    ).openingBalance;
  expect(await balance()).toBe(1234.56);
  const savings = mine[0].accounts.find((x) => x.type === 'Savings').id;
  const card = mine[0].accounts.find((x) => x.type === 'Credit card').id;
  const check = async (daily: number, saved: number, owed: number) => {
    const accounts = (await api().get(path).set('Authorization', a).expect(200))
      .body.data[0].accounts;
    expect(
      [accountId, savings, card].map(
        (id) => accounts.find((x) => x.id === id).balance,
      ),
    ).toEqual([daily, saved, owed]);
  };
  await check(1234.56, 0, 45.67);
  const purchase = (
    await api()
      .post('/expenses')
      .set('Authorization', a)
      .send({ ...expense, accountId })
      .expect(201)
  ).body.data.id;
  await check(1212.21, 0, 45.67);
  const deposit = (
    await api()
      .post('/incomes')
      .set('Authorization', a)
      .send({ ...income, amount: 100, accountId: savings })
      .expect(201)
  ).body.data.id;
  await check(1212.21, 100, 45.67);
  await api()
    .patch('/expenses/' + purchase)
    .set('Authorization', a)
    .send({ accountId: savings, amount: 10.01 })
    .expect(200);
  await check(1234.56, 89.99, 45.67);
  await api()
    .patch('/expenses/' + purchase)
    .set('Authorization', a)
    .send({ accountId: card })
    .expect(200);
  await check(1234.56, 100, 55.68);
  await api()
    .patch('/incomes/' + deposit)
    .set('Authorization', a)
    .send({ accountId: card })
    .expect(200);
  await check(1234.56, 0, -44.32);
  await api()
    .delete('/incomes/' + deposit)
    .set('Authorization', a)
    .expect(200);
  await api()
    .delete('/expenses/' + purchase)
    .set('Authorization', a)
    .expect(200);
  await check(1234.56, 0, 45.67);
  await api()
    .patch(accountUrl)
    .set('Authorization', a)
    .send({ name: 'Primary', type: 'Chequing', openingBalance: 0 })
    .expect(200);
  expect(await balance()).toBe(0);
  for (const url of ['/incomes', '/expenses']) {
    const input = url === '/incomes' ? income : expense;
    await api()
      .post(url)
      .set('Authorization', b)
      .send({ ...input, accountId })
      .expect(400);
    const { body } = await api()
      .post(url)
      .set('Authorization', a)
      .send({ ...input, accountId })
      .expect(201);
    const record = url + '/' + body.data.id;
    await api()
      .patch(record)
      .set('Authorization', a)
      .send({ title: 'Edited' })
      .expect(200);
    expect(
      (await api().get(record).set('Authorization', a)).body.data.accountId,
    ).toBe(accountId);
    await api().delete(accountUrl).set('Authorization', a).expect(409);
    await api()
      .patch(record)
      .set('Authorization', a)
      .send({ accountId: null })
      .expect(200);
    expect(
      (await api().get(record).set('Authorization', a)).body.data.accountId,
    ).toBeNull();
    await api()
      .patch(record)
      .set('Authorization', a)
      .send({ accountId: mine[1].accounts[0].id })
      .expect(200);
    expect(
      (await api().get(record).set('Authorization', a)).body.data.accountId,
    ).toBe(mine[1].accounts[0].id);
  }
  await expect(
    db.query(
      `UPDATE expense_tracker.income SET "userId"=$1 WHERE "accountId"=$2`,
      [second.body.data.id, mine[1].accounts[0].id],
    ),
  ).rejects.toMatchObject({ code: '23503' });
  const schedule = {
    ...expense,
    accountId,
    date: '2098-01-01',
    frequency: 'monthly',
  };
  await api()
    .post('/recurring-expenses')
    .set('Authorization', b)
    .send(schedule)
    .expect(400);
  await api()
    .post('/recurring-expenses')
    .set('Authorization', a)
    .send(schedule)
    .expect(201);
  await api().delete(accountUrl).set('Authorization', a).expect(409);
  await schedules.processDue(new Date('2098-02-02T00:00:00Z'));
  const posted = await api()
    .get('/expenses?year=2098')
    .set('Authorization', a)
    .expect(200);
  expect(posted.body.data.map((r) => r.accountId)).toEqual([
    accountId,
    accountId,
  ]);
  await check(-44.7, 0, 45.67);
  const unused =
    path + '/accounts/' + mine[0].accounts.find((x) => x.type === 'Savings').id;
  await api().delete(unused).set('Authorization', a).expect(200);
});
it('posts account transfers atomically, enforces ownership and reverses corrections', async () => {
  const path = '/account-transfers';
  await api().get(path).expect(401);
  const create = async (
    token: string,
    name: string,
    type: string,
    openingBalance: number,
  ) =>
    (
      await api()
        .post('/institutions')
        .set('Authorization', token)
        .send({ name, account: { name, type, openingBalance } })
        .expect(201)
    ).body.data.account.id;
  const bank = await create(a, 'Bank A', 'Chequing', 1000);
  const card = await create(a, 'Bank B', 'Credit card', -500);
  const savings = await create(a, 'Bank C', 'Savings', 0);
  const other = await create(b, 'Private', 'Savings', 0);
  const post = (body: object) =>
    api().post(path).set('Authorization', a).send(body);
  const list = async (url: string, token = a) =>
    (await api().get(url).set('Authorization', token).expect(200)).body.data;
  const balances = async (x: number, y: number) => {
    const rows = (await list('/institutions')).flatMap((i) => i.accounts);
    expect(
      [bank, card].map((id) => rows.find((r) => r.id === id).balance),
    ).toEqual([x, y]);
  };
  const before = await Promise.all(
    ['/incomes', '/expenses'].map((p) => list(p)),
  );
  const base = { date: '2026-01-02', amount: 100.25 };
  const move = {
    ...base,
    kind: 'payment',
    fromAccountId: bank,
    toAccountId: card,
  };
  for (const invalid of [
    { kind: 'internal' },
    { toAccountId: savings },
    { kind: 'internal', fromAccountId: card, toAccountId: bank },
    { kind: 'sent', party: 'Taylor', fromAccountId: card, toAccountId: null },
    { kind: 'received', party: 'Taylor', fromAccountId: null },
    { kind: 'atm', fromAccountId: null },
    { toAccountId: other },
    { fromAccountId: other },
    { toAccountId: bank },
    { fromAccountId: null },
    { amount: 0 },
    { amount: -1 },
    { amount: 1.003 },
    { userId: 1 },
    { party: 'Extra' },
    { kind: 'sent', toAccountId: null },
    { kind: 'received', fromAccountId: null },
    { kind: 'atm' },
  ])
    await post({ ...move, ...invalid }).expect(400);
  await balances(1000, 500);
  const url = path + '/' + (await post(move).expect(201)).body.data.id;
  await balances(899.75, 399.75);
  expect((await list(path))[0].kind).toBe('payment');
  await api()
    .patch(url)
    .set('Authorization', a)
    .send({ ...move, kind: 'internal' })
    .expect(400);
  expect(await list(path, b)).toEqual([]);
  await api()
    .patch(url)
    .set('Authorization', b)
    .send({ ...base, kind: 'atm', toAccountId: other })
    .expect(404);
  await api().delete(url).set('Authorization', b).expect(404);
  await api()
    .delete('/institutions/accounts/' + bank)
    .set('Authorization', a)
    .expect(409);
  await api()
    .patch(url)
    .set('Authorization', a)
    .send({ ...base, kind: 'received', party: 'Alex', toAccountId: bank })
    .expect(200);
  await balances(1100.25, 500);
  expect((await list(path))[0]).toMatchObject({
    fromAccountId: null,
    toAccountId: bank,
    party: 'Alex',
    kind: 'received',
  });
  const sent = await post({
    ...base,
    kind: 'sent',
    fromAccountId: bank,
    party: 'Taylor',
  }).expect(201);
  await balances(1000, 500);
  const atm = await post({ ...base, kind: 'atm', toAccountId: bank }).expect(
    201,
  );
  await balances(1100.25, 500);
  await db.query(readFileSync('migrations/account-balances.sql', 'utf8'));
  await balances(1100.25, 500);
  for (const endpoint of [
    url,
    path + '/' + sent.body.data.id,
    path + '/' + atm.body.data.id,
  ])
    await api().delete(endpoint).set('Authorization', a).expect(200);
  await balances(1000, 500);
  const tx = await Promise.all([
    post({ ...move, kind: 'internal', toAccountId: savings }).expect(201),
    post({
      ...move,
      kind: 'internal',
      fromAccountId: savings,
      toAccountId: bank,
    }).expect(201),
  ]);
  await balances(1000, 500);
  for (const r of tx)
    await api()
      .delete(path + '/' + r.body.data.id)
      .set('Authorization', a)
      .expect(200);
  expect(
    await Promise.all(['/incomes', '/expenses'].map((p) => list(p))),
  ).toEqual(before);
});
it('scopes card budgets to the owner and counts purchases but excludes payments', async () => {
  const create = async (name: string, type: string) =>
    (
      await api()
        .post('/institutions')
        .set('Authorization', a)
        .send({ name, account: { name, type, openingBalance: 0 } })
        .expect(201)
    ).body.data.account.id;
  const bank = await create('Budget bank', 'Chequing');
  const card = await create('Budget card', 'Credit card');
  const path = '/budgets?period=2033-01&accountId=' + card;
  const settings = { amount: 50, category: null, repeating: true };
  await api().post(path).set('Authorization', b).send(settings).expect(400);
  await api().get(path).set('Authorization', b).expect(400);
  const response = await api()
    .post(path)
    .set('Authorization', a)
    .send(settings)
    .expect(201);
  const date = '2033-01-15';
  await api()
    .post('/expenses')
    .set('Authorization', a)
    .send({ ...expense, date, accountId: bank })
    .expect(201);
  await api()
    .post('/expenses')
    .set('Authorization', a)
    .send({ ...expense, date, accountId: card })
    .expect(201);
  await api()
    .post('/account-transfers')
    .set('Authorization', a)
    .send({
      kind: 'payment',
      date,
      amount: 10,
      fromAccountId: bank,
      toAccountId: card,
    })
    .expect(201);
  const get = async (url: string) =>
    (await api().get(url).set('Authorization', a).expect(200)).body.data;
  expect((await get(path)).spent).toBe(22.35);
  expect((await get('/budgets?period=2033-01')).spent).toBe(44.7);
  const key = response.body.data.id;
  await api()
    .delete(
      '/budgets/' + key + '?period=2033-02&accountId=' + card + '&future=true',
    )
    .set('Authorization', a)
    .expect(200);
  expect((await get(path)).budgets).toHaveLength(1);
  expect((await get(path.replace('2033-01', '2033-03'))).budgets).toHaveLength(
    0,
  );
});
it('isolates manual holdings and uses only matching Questrade quotes', async () => {
  await db.query(readFileSync('migrations/portfolio.sql', 'utf8'));
  const path = '/portfolio';
  const accountId = (
    await api()
      .post('/institutions')
      .set('Authorization', a)
      .send({
        name: 'Test investments',
        account: { name: 'Tax free', type: 'TFSA', openingBalance: 234 },
      })
      .expect(201)
  ).body.data.account.id;
  const entry = {
    symbol: 'vfv.to',
    purchaseDate: '2026-01-01',
    quantity: '2.5',
    cost: '90.00',
    kind: 'ETF',
    currency: 'CAD',
    accountId,
  };
  const add = (body: object, user = a) =>
    api().post(path).set('Authorization', user).send(body);
  const list = async (user = a) =>
    (await api().get(path).set('Authorization', user).expect(200)).body.data;
  await api().get(path).expect(401);
  await add(entry, b).expect(400);
  await add({ ...entry, quantity: '0' }).expect(400);
  await add({ ...entry, price: 4 }).expect(400);
  await db.query(readFileSync('migrations/portfolio-cash.sql', 'utf8'));
  const cash = async () =>
    Number(
      (
        await db.query(
          'SELECT "currentBalance" FROM expense_tracker.financial_account WHERE id=$1',
          [accountId],
        )
      )[0].currentBalance,
    );
  await add({ ...entry, currency: 'USD' }).expect(400);
  await add({ ...entry, currency: 'USD', paidCad: '0' }).expect(400);
  const key = (await add(entry).expect(201)).body.data.id;
  expect(await cash()).toBe(9);
  await add({ ...entry, purchaseDate: '2026-02-30' }).expect(400);
  await add({
    ...entry,
    symbol: 'AAPL',
    paidCad: '299.99',
    kind: 'Stock',
    currency: 'USD',
  }).expect(201);
  await api()
    .patch(path + '/' + key)
    .set('Authorization', b)
    .send({ ...entry, accountId: null })
    .expect(404);
  await api()
    .delete(path + '/' + key)
    .set('Authorization', b)
    .expect(404);
  expect((await list(b)).holdings).toEqual([]);
  expect((await list()).holdings[0]).toMatchObject({
    symbol: 'VFV.TO',
    price: null,
    value: null,
    invested: '225.00',
  });
  const old = process.env;
  process.env = {
    ...old,
    QUESTRADE_USER_ID: String(first.body.data.id),
    QUESTRADE_KEY: Buffer.alloc(32, 9).toString('base64'),
    QUESTRADE_REFRESH_TOKEN: 'test-seed',
  };
  const response = (data: object, status = 200) =>
    new Response(JSON.stringify(data), { status });
  const auth = {
    api_server: 'https://api01.iq.questrade.com/v1',
    access_token: 'access',
    refresh_token: 'rotated',
    expires_in: 1800,
  };
  const mock = jest
    .spyOn(global, 'fetch')
    .mockRejectedValue(new Error('Unexpected request'));
  const refresh = () =>
    api()
      .post(path + '/refresh')
      .set('Authorization', a)
      .send({});
  try {
    expect((await list(b)).connected).toBe(false);
    mock
      .mockResolvedValueOnce(response(auth))
      .mockResolvedValueOnce(
        response({
          symbols: [
            { symbol: 'VFV.TO', symbolId: 8, currency: 'CAD' },
            { symbol: 'AAPL', symbolId: 9, currency: 'USD' },
          ],
        }),
      )
      .mockResolvedValueOnce(
        response({
          quotes: [
            {
              symbolId: 8,
              lastTradePrice: 100.25,
              delay: 1,
              lastTradeTime: '2026-12-01T12:00:00Z',
            },
            { symbolId: 9, lastTradePrice: null },
          ],
        }),
      );
    expect((await refresh().expect(201)).body.data).toEqual({
      updated: 1,
      missing: 1,
    });
    expect(mock.mock.calls[2][0]).toBe(
      'https://api01.iq.questrade.com/v1/markets/quotes?ids=8,9',
    );
    const result = await list();
    expect(result.holdings[0]).toMatchObject({
      price: '100.25',
      value: '250.63',
      gain: '25.63',
      delayed: true,
    });
    expect(result.holdings[1].value).toBeNull();
    expect(JSON.stringify(result)).not.toContain('rotated');
    mock
      .mockResolvedValueOnce(response({}, 401))
      .mockResolvedValueOnce(response({ ...auth, refresh_token: 'second' }))
      .mockResolvedValueOnce(response({ symbols: [] }));
    await refresh().expect(201);
    expect(String(mock.mock.calls[4][1].body)).toContain(
      'refresh_token=rotated',
    );
    expect((await list()).holdings[0].price).toBe('100.25');
    await api()
      .patch(path + '/' + key)
      .set('Authorization', a)
      .send({ ...entry, symbol: 'XEQT.TO' })
      .expect(200);
    expect((await list()).holdings[0].price).toBeNull();
    await api()
      .delete(path + '/' + key)
      .set('Authorization', a)
      .expect(200);
    expect((await list()).holdings).toHaveLength(1);
    const [acc] = await db.query(
      'SELECT "currentBalance" FROM expense_tracker.financial_account WHERE id=$1',
      [accountId],
    );
    await db.query(readFileSync('migrations/portfolio-symbols.sql', 'utf8'));
    const search = (q: string, token = a) =>
      api()
        .get(path + '/search')
        .query({ q })
        .set('Authorization', token);
    await search('').expect(400);
    await search('Apple', b).expect(503);
    const apple = {
      symbol: 'AAPL',
      symbolId: 9,
      currency: 'USD',
      securityType: 'Stock',
      description: 'Apple Inc',
      listingExchange: 'NASDAQ',
    };
    mock.mockResolvedValueOnce(
      response({
        symbols: [
          apple,
          { ...apple, securityType: 'Option', symbol: 'OTHER' },
          {
            ...apple,
            symbol: 'VFV.TO',
            description: 'Vanguard ETF',
            listingExchange: 'TSX',
            currency: 'CAD',
            symbolId: 8,
          },
        ],
      }),
    );
    const matches = (await search('Apple & Co').expect(200)).body.data;
    expect(matches).toMatchObject([
      { symbol: 'AAPL', exchange: 'NASDAQ', kind: 'Stock' },
      { symbol: 'VFV.TO', kind: 'ETF', currency: 'CAD' },
    ]);
    expect(mock.mock.calls.at(-1)[0]).toContain(
      'symbols/search?prefix=Apple%20%26%20Co',
    );
    expect((await list()).holdings[0].description).toBe('Apple Inc');
    mock.mockResolvedValueOnce(
      response({ quotes: [{ symbolId: 9, lastTradePrice: 123.45, delay: 1 }] }),
    );
    expect(
      (
        await api()
          .get(path + '/preview/9')
          .set('Authorization', a)
          .expect(200)
      ).body.data,
    ).toMatchObject({ price: 123.45, delayed: true });
    mock.mockResolvedValueOnce(response({ quotes: [] }));
    await refresh().expect(201);
    expect(mock.mock.calls.at(-1)[0]).toContain('markets/quotes?ids=9');
    mock.mockResolvedValueOnce(response({}, 503));
    await search('Apple').expect(503);
    expect(Number(acc.currentBalance)).toBe(-65.99);
    const purchase = (await list()).holdings[0].purchases[0];
    expect(purchase.paidCad).toBe('299.99');
    await api()
      .patch(path + '/' + purchase.id)
      .set('Authorization', a)
      .send({
        ...entry,
        symbol: 'AAPL',
        currency: 'USD',
        cost: undefined,
        totalUsd: '150.32',
        paidCad: '201.01',
      })
      .expect(200);
    expect(await cash()).toBe(32.99);
    expect((await list()).holdings[0].invested).toBe('150.32');
    await db.query(readFileSync('migrations/account-balances.sql', 'utf8'));
    expect(await cash()).toBe(32.99);
    await api()
      .delete(path + '/' + purchase.id)
      .set('Authorization', a)
      .expect(200);
    expect(await cash()).toBe(234);
  } finally {
    mock.mockRestore();
    process.env = old;
  }
});
it('keeps individual purchases and calculates weighted cost and gains per account', async () => {
  await db.query(readFileSync('migrations/portfolio-purchases.sql', 'utf8'));
  const path = '/portfolio';
  const amd = {
    symbol: 'AMD',
    paidCad: '135',
    currency: 'USD',
    kind: 'Stock',
    accountId: null,
    quantity: '1',
    cost: '100',
    purchaseDate: '2026-01-01',
  };
  const add = (body: object) =>
    api().post(path).set('Authorization', a).send(body).expect(201);
  const list = async () =>
    (
      await api().get(path).set('Authorization', a).expect(200)
    ).body.data.holdings.filter((h) => h.symbol === 'AMD');
  const firstBuy = (await add(amd)).body.data.id;
  await db.query(
    'UPDATE expense_tracker.holding SET price=90, "quotedAt"=now() WHERE id=$1',
    [firstBuy],
  );
  const secondBuy = { ...amd, cost: '75', purchaseDate: '2026-02-02' };
  const secondId = (await add(secondBuy)).body.data.id;
  expect(await list()).toMatchObject([
    {
      quantity: '2',
      cost: '87.5',
      invested: '175.00',
      value: '180.00',
      gain: '5.00',
      purchases: [
        { id: secondId, purchaseDate: '2026-02-02' },
        { id: firstBuy, purchaseDate: '2026-01-01' },
      ],
    },
  ]);
  await api()
    .patch(path + '/' + secondId)
    .set('Authorization', a)
    .send({ ...secondBuy, quantity: '3' })
    .expect(200);
  expect(await list()).toMatchObject([
    { quantity: '4', cost: '81.25', invested: '325.00', gain: '35.00' },
  ]);
  await api()
    .delete(path + '/' + firstBuy)
    .set('Authorization', a)
    .expect(200);
  expect(await list()).toMatchObject([
    { quantity: '3', cost: '75', gain: '45.00' },
  ]);
  await add({
    ...amd,
    quantity: '0.5',
    cost: '110',
    purchaseDate: '2026-02-02',
  });
  expect(await list()).toMatchObject([
    { quantity: '3.5', invested: '280.00', gain: '35.00' },
  ]);
});
it('preserves undated positions and separates the same ticker across accounts', async () => {
  const accountId = (
    await api()
      .post('/institutions')
      .set('Authorization', b)
      .send({
        name: 'Second portfolio',
        account: { name: 'Retirement', type: 'RRSP' },
      })
      .expect(201)
  ).body.data.account.id;
  await db.query(
    `INSERT INTO expense_tracker.holding ("userId","accountId",symbol,kind,currency,quantity,cost,price)
 VALUES ($1,$2,'AMD','Stock','USD',2,100,80)`,
    [second.body.data.id, accountId],
  );
  await db.query(readFileSync('migrations/portfolio-purchases.sql', 'utf8'));
  await api()
    .post('/portfolio')
    .set('Authorization', b)
    .send({
      symbol: 'AMD',
      kind: 'Stock',
      currency: 'USD',
      quantity: '1',
      cost: '75',
      paidCad: '103',
      accountId: null,
      purchaseDate: '2026-02-02',
    })
    .expect(201);
  const rows = (
    await api().get('/portfolio').set('Authorization', b).expect(200)
  ).body.data.holdings;
  expect(rows).toMatchObject([
    {
      accountId,
      quantity: '2',
      cost: '100',
      gain: '-40.00',
      purchases: [{ purchaseDate: null }],
    },
    { accountId: null, quantity: '1', cost: '75', gain: '5.00' },
  ]);
});
it('credits net CAD proceeds, protects units and maintains average basis after sales', async () => {
  await db.query(readFileSync('migrations/portfolio-sales.sql', 'utf8'));
  const accountId = (
    await api()
      .post('/institutions')
      .set('Authorization', a)
      .send({
        name: 'Sales test',
        account: { name: 'Savings plan', type: 'TFSA', openingBalance: 500 },
      })
      .expect(201)
  ).body.data.account.id;
  const cash = async () =>
    Number(
      (
        await db.query(
          'SELECT "currentBalance" FROM expense_tracker.financial_account WHERE id=$1',
          [accountId],
        )
      )[0].currentBalance,
    );
  const buy = {
    symbol: 'INFY',
    kind: 'Stock',
    currency: 'USD',
    accountId,
    purchaseDate: '2026-01-01',
    quantity: '8',
    totalUsd: '131.96',
    paidCad: '180',
  };
  const add = async (body: object) =>
    (
      await api()
        .post('/portfolio')
        .set('Authorization', a)
        .send(body)
        .expect(201)
    ).body.data.id;
  const key = await add(buy);
  const position = async () =>
    (
      await api().get('/portfolio').set('Authorization', a).expect(200)
    ).body.data.holdings.find((h) => h.id === key);
  const sale = {
    date: '2026-02-01',
    quantity: '4',
    totalUsd: '47.12',
    receivedCad: '64.50',
  };
  const sell = (body: object, user = a, k = key) =>
    api()
      .post('/portfolio/' + k + '/sell')
      .set('Authorization', user)
      .send(body);
  await sell(sale, b).expect(404);
  await sell({ ...sale, totalUsd: undefined }).expect(400);
  await sell({ ...sale, receivedCad: undefined }).expect(400);
  await sell({ ...sale, date: '2025-01-01' }).expect(400);
  await sell({ ...sale, quantity: '9' }).expect(400);
  expect(await cash()).toBe(320);
  const sold = (await sell(sale).expect(201)).body.data.id;
  const transactions = async (token = a, year = '2026') =>
    (
      await api()
        .get('/portfolio/transactions?year=' + year)
        .set('Authorization', token)
        .expect(200)
    ).body.data.filter((t) => t.accountId === accountId);
  expect(await transactions()).toMatchObject([
    {
      id: sold,
      kind: 'sale',
      amountCad: '64.50',
      amountUsd: '47.12',
      date: sale.date,
    },
    {
      id: key,
      kind: 'purchase',
      amountCad: '180.00',
      amountUsd: '131.96',
      date: buy.purchaseDate,
    },
  ]);
  expect(await transactions(b)).toEqual([]);
  expect(await transactions(a, '2025')).toEqual([]);
  expect(await cash()).toBe(384.5);
  expect(await position()).toMatchObject({
    quantity: '4',
    cost: '16.495',
    invested: '65.98',
    sales: [{ id: sold, receivedCad: '64.50', totalUsd: '47.12' }],
  });
  await api()
    .delete('/portfolio/' + key)
    .set('Authorization', a)
    .expect(400);
  await db.query(readFileSync('migrations/account-balances.sql', 'utf8'));
  expect(await cash()).toBe(384.5);
  const results = await Promise.all([sell(sale), sell(sale)]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
  expect(await position()).toMatchObject({ quantity: '0', invested: '0.00' });
  expect(await cash()).toBe(449);
  await add({
    ...buy,
    quantity: '1',
    purchaseDate: '2026-03-01',
    totalUsd: '20',
    paidCad: '28',
  });
  expect(await position()).toMatchObject({ quantity: '1', cost: '20' });
  await api()
    .delete('/portfolio/' + sold)
    .set('Authorization', a)
    .expect(200);
  expect((await transactions()).some((t) => t.id === sold)).toBe(false);
  expect(await cash()).toBe(356.5);
  expect(await position()).toMatchObject({ quantity: '5', invested: '85.98' });
  const cad = await add({
    ...buy,
    currency: 'CAD',
    kind: 'ETF',
    totalUsd: undefined,
    paidCad: undefined,
    cost: '10',
  });
  await sell(sale, a, cad).expect(400);
  await sell(
    { ...sale, totalUsd: undefined, quantity: '0.5', receivedCad: '6.15' },
    a,
    cad,
  ).expect(201);
  expect((await transactions()).filter((t) => t.asset === 'ETF')).toMatchObject(
    [
      { kind: 'sale', amountCad: '6.15', amountUsd: null },
      { kind: 'purchase', amountCad: '80.00', amountUsd: null },
    ],
  );
  expect(await cash()).toBe(282.65);
});
it('rotates the cookie once, denies cross-origin refresh, and revokes access on logout', async () => {
  const old = cookie(second);
  expect(second.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Strict/);
  const renew = () =>
    api().post('/auth/refresh').set(header).set('Cookie', old);
  await renew().set('Origin', 'https://other.example').expect(403);
  const results = await Promise.all([renew(), renew()]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
  const session = results.find((r) => r.status === 200);
  await api()
    .post('/auth/logout')
    .set(header)
    .set('Cookie', cookie(session))
    .expect(204);
  await api().get('/users/me').set('Authorization', token(session)).expect(401);
  await api().get('/users/me').set('Authorization', b).expect(401);
  await api()
    .post('/auth/refresh')
    .set(header)
    .set('Cookie', cookie(session))
    .expect(401);
});
it('expires access tokens and invalidates all sessions on password reset', async () => {
  const jwt = app.get(JwtService);
  const { sid, sub, version } = jwt.decode(first.body.data.access_token);
  const expired = jwt.sign({ sid, sub, version }, { expiresIn: -1 });
  await api()
    .get('/users/me')
    .set('Authorization', 'Bearer ' + expired)
    .expect(401);
  const additional = await login('alice').expect(200);
  await api()
    .post('/auth/forgot-password')
    .send({ email: account('alice').email })
    .expect(202);
  for (let i = 0; i < 100 && !mail.send.mock.calls.length; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  const reset = { token: mail.send.mock.calls[0][1], password: 'Newpass2!' };
  await api().post('/auth/reset-password').send(reset).expect(204);
  await api().post('/auth/reset-password').send(reset).expect(400);
  for (const s of [first, additional]) {
    await api().get('/users/me').set('Authorization', token(s)).expect(401);
    await api()
      .post('/auth/refresh')
      .set(header)
      .set('Cookie', cookie(s))
      .expect(401);
  }
  await login('alice').expect(401);
  await api()
    .post('/auth/login')
    .set(header)
    .send({ ...accountLogin('alice'), password: reset.password })
    .expect(200);
  await login('alice').expect(429);
});
