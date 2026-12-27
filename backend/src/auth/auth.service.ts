import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EntityManager } from 'typeorm';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { compare } from 'bcryptjs';
import { UserService } from '../user/user.service';
import { SignupCredentialsDto } from './dto/signup-credentials.dto';
import { LoginCredentialsDto } from './dto/login-credentials.dto';
import { success } from '../common/input';

const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
export const refreshLifetime = 7 * 24 * 60 * 60 * 1000;
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserService,
    private readonly jwt: JwtService,
    private readonly db: EntityManager,
  ) {}
  async signup(input: SignupCredentialsDto) {
    try {
      await this.users.create(input);
    } catch (error) {
      if (error.code === '23505')
        throw new ConflictException('Email already registered');
      throw error;
    }
    return success({ name: input.name, email: input.email }, 201);
  }
  private issue(
    id: number,
    name: string,
    email: string,
    version: number,
    sid: string,
    refresh: string,
    expiresAt: Date,
  ) {
    const access_token = this.jwt.sign({ sub: id, version, sid });
    return {
      refresh,
      expiresAt,
      body: success({ id, name, email, access_token }, 200),
    };
  }
  async login(input: LoginCredentialsDto, previous?: string) {
    const user = await this.users.findForLogin(input.email);
    if (!user || !(await compare(input.password, user.password)))
      throw new UnauthorizedException('Invalid login credentials');
    const refresh = randomBytes(32).toString('hex'),
      sid = randomUUID(),
      expiresAt = new Date(Date.now() + refreshLifetime);
    await this.db.transaction(async (tx) => {
      if (previous)
        await tx.query(
          'DELETE FROM expense_tracker.session WHERE "refreshHash"=$1',
          [digest(previous)],
        );
      await tx.query(
        'INSERT INTO expense_tracker.session (id,"userId",version,"refreshHash","expiresAt") VALUES ($1,$2,$3,$4,$5)',
        [sid, user.id, user.sessionVersion, digest(refresh), expiresAt],
      );
    });
    return this.issue(
      user.id,
      user.name,
      user.email,
      user.sessionVersion,
      sid,
      refresh,
      expiresAt,
    );
  }
  async rotate(previous: string) {
    if (!previous) throw new UnauthorizedException();
    const refresh = randomBytes(32).toString('hex');
    // Compare and replace in one statement, without extending the original expiry.
    const [row] = await this.db.query(
      `WITH rotated AS (
    UPDATE expense_tracker.session s SET "refreshHash"=$2 FROM expense_tracker."user" u
    WHERE s."refreshHash"=$1 AND s."expiresAt">NOW() AND u.id=s."userId" AND u."sessionVersion"=s.version
    RETURNING s.id AS sid, s."expiresAt", s.version,u.id,u.name,u.email)
    SELECT * FROM rotated`,
      [digest(previous), digest(refresh)],
    );
    if (!row) throw new UnauthorizedException('Session expired');
    return this.issue(
      row.id,
      row.name,
      row.email,
      row.version,
      row.sid,
      refresh,
      new Date(row.expiresAt),
    );
  }
  async logout(previous: string) {
    if (previous)
      await this.db.query(
        'DELETE FROM expense_tracker.session WHERE "refreshHash"=$1',
        [digest(previous)],
      );
  }
}
