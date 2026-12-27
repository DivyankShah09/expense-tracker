import { ConfigService } from '@nestjs/config';
import { databaseOptions } from './database.module';

describe('Supabase database configuration', () => {
  it('decodes credentials and requires verified TLS even with conflicting URI options', () => {
    const options = databaseOptions(
      new ConfigService({
        DATABASE_URL:
          'postgresql://postgres.demo:p%40ss%23%3A@pooler.example.org:5432/postgres?sslmode=disable',
        DATABASE_POOL_SIZE: '4',
        DATABASE_CA_FILE: '',
      }),
    );
    expect(options).toMatchObject({
      host: 'pooler.example.org',
      port: 5432,
      username: 'postgres.demo',
      password: 'p@ss#:',
      database: 'postgres',
      schema: 'expense_tracker',
      ssl: { rejectUnauthorized: true },
      synchronize: false,
      poolSize: 4,
    });
  });

  it('rejects a missing or malformed PostgreSQL URI without echoing credentials', () => {
    for (const value of [
      '',
      'mysql://user:secret@localhost/db',
      'postgres://host/db',
    ]) {
      const parse = () =>
        databaseOptions(new ConfigService({ DATABASE_URL: value }));
      expect(parse).toThrow('DATABASE_URL');
      expect(parse).not.toThrow('secret');
    }
  });
});
