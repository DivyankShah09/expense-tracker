import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { EntityManager } from 'typeorm';
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly db: EntityManager,
    config: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.getOrThrow('JWT_SECRET'),
      algorithms: ['HS256'],
    });
  }
  async validate(payload: { sub: number; sid?: string; version?: number }) {
    if (
      !Number.isInteger(payload.sub) ||
      !payload.sid ||
      !Number.isInteger(payload.version)
    )
      return false;
    const [row] = await this.db.query(
      `SELECT u.id FROM expense_tracker."user" u JOIN expense_tracker.session s ON s."userId"=u.id
 WHERE s.id=$1 AND u.id=$2 AND s.version=$3 AND u."sessionVersion"=s.version AND s."expiresAt">NOW()`,
      [payload.sid, payload.sub, payload.version],
    );
    return row ? { userId: row.id } : false;
  }
}
