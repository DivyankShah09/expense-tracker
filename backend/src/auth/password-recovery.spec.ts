import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { compare } from 'bcryptjs';
import { JwtStrategy } from '../jwt/jwt.strategy';
import { RecoveryMail } from './recovery-mail';
import { PasswordRecovery } from './password-recovery';
import { ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import * as request from 'supertest';
import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';

describe('password recovery', () => {
  const email = 'person@example.com';
  const password = 'Example1!';
  const mail = {
    checkConfiguration: jest.fn(),
    send: jest.fn().mockResolvedValue(undefined),
  };
  const query = {
    createQueryBuilder: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    returning: jest.fn().mockReturnThis(),
    execute: jest.fn(),
  };
  const service = new PasswordRecovery(query as any, mail as any);
  beforeEach(() => jest.clearAllMocks());

  it('returns the same response and emails only the matching account', async () => {
    query.execute
      .mockResolvedValueOnce({ affected: 1 })
      .mockResolvedValueOnce({ affected: 0 });
    expect(service.request(email)).toEqual(
      service.request('unknown@example.com'),
    );
    await Promise.resolve();
    expect(mail.send).toHaveBeenCalledTimes(1);
    const token = mail.send.mock.calls[0][1];
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(query.set.mock.calls[0][0].resetHash).toEqual(
      createHash('sha256').update(token).digest('hex'),
    );
  });

  it('rejects malformed input before writing anything', async () => {
    expect(() => service.request('bad')).toThrow(BadRequestException);
    await expect(service.reset('', password)).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.reset('a'.repeat(64), 'short')).rejects.toThrow(
      BadRequestException,
    );
    expect(query.execute).not.toHaveBeenCalled();
  });

  it('requires mail settings even for an unknown account', () => {
    const recovery = new PasswordRecovery(
      query as any,
      new RecoveryMail({
        getOrThrow: () => {
          throw new Error();
        },
      } as any),
    );
    expect(() => recovery.request(email)).toThrow(ServiceUnavailableException);
  });

  it('requires a live token, consumes it once and never issues a login token', async () => {
    query.execute
      .mockResolvedValueOnce({ affected: 1, raw: [{ email }] })
      .mockResolvedValueOnce({ affected: 0 });
    const token = 'b'.repeat(64);
    await expect(service.reset(token, password)).resolves.toBeUndefined();
    const changes = query.set.mock.calls[0][0];
    expect(await compare(password, changes.password)).toBe(true);
    expect(changes.resetHash).toBeNull();
    expect(changes.sessionVersion()).toBe('"sessionVersion" + 1');
    expect(query.andWhere).toHaveBeenCalledWith('"resetExpiresAt" > NOW()');
    await expect(service.reset(token, password)).rejects.toThrow(
      BadRequestException,
    );
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(mail.send).toHaveBeenCalledWith(email);
  });

  it('revokes pre-reset JWTs including legacy tokens', async () => {
    const strategy = new JwtStrategy(
      { query: async (_, args) => (args[2] === 1 ? [{ id: 1 }] : []) } as any,
      new ConfigService({ JWT_SECRET: 'test-only' }),
    );
    expect(await strategy.validate({ sub: 1 })).toBe(false);
    expect(await strategy.validate({ sub: 1, sid: 'test', version: 0 })).toBe(
      false,
    );
    expect(
      await strategy.validate({ sub: 1, sid: 'test', version: 1 }),
    ).toEqual({
      userId: 1,
    });
  });
});

it('rate limits recovery requests', async () => {
  const recovery = {
    request: jest.fn().mockReturnValue({ message: 'Check your email' }),
  };
  const module = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 5 }])],
    controllers: [AuthController],
    providers: [
      { provide: AuthService, useValue: {} },
      { provide: PasswordRecovery, useValue: recovery },
    ],
  }).compile();
  const app = module.createNestApplication();
  await app.init();
  try {
    for (let i = 0; i < 6; i++) {
      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'test@example.com' })
        .expect(i === 5 ? 429 : 202);
    }
    expect(recovery.request).toHaveBeenCalledTimes(5);
    expect(recovery.request).toHaveBeenCalledWith('test@example.com');
  } finally {
    await app.close();
  }
});
