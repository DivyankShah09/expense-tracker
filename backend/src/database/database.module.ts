import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { readFileSync } from 'node:fs';

export function databaseOptions(config: ConfigService): TypeOrmModuleOptions {
  let uri: URL;
  try {
    uri = new URL(config.getOrThrow<string>('DATABASE_URL'));
    if (
      !['postgres:', 'postgresql:'].includes(uri.protocol) ||
      !uri.hostname ||
      !uri.username ||
      !uri.password ||
      uri.pathname.length < 2 ||
      uri.hash
    ) {
      throw new Error();
    }
  } catch {
    throw new Error(
      'Set DATABASE_URL to a PostgreSQL connection URI with a URL-encoded password.',
    );
  }

  const caFile = config.get<string>('DATABASE_CA_FILE');
  const poolSize = Number(config.get('DATABASE_POOL_SIZE') ?? 5);
  if (!Number.isSafeInteger(poolSize) || poolSize < 1) {
    throw new Error('DATABASE_POOL_SIZE must be a positive integer.');
  }

  // Pass fields separately so URL parameters cannot disable TLS verification.
  return {
    type: 'postgres',
    schema: 'expense_tracker',
    host: uri.hostname,
    port: Number(uri.port || 5432),
    username: decodeURIComponent(uri.username),
    password: decodeURIComponent(uri.password),
    database: decodeURIComponent(uri.pathname.slice(1)),
    ssl: {
      rejectUnauthorized: true,
      ...(caFile ? { ca: readFileSync(caFile, 'utf8') } : {}),
    },
    poolSize,
    extra: { connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000 },
    autoLoadEntities: true,
    synchronize: false,
  };
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: databaseOptions,
      inject: [ConfigService],
    }),
  ],
})
export class DatabaseModule {}
