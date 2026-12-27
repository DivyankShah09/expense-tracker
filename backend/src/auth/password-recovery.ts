import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { isEmail } from 'validator';
import { hashNewPassword } from './password-policy';
import { User } from '../user/entities/user.entity';
import { RecoveryMail } from './recovery-mail';

const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class PasswordRecovery {
  private readonly logger = new Logger(PasswordRecovery.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly mail: RecoveryMail,
  ) {}

  request(email: string) {
    if (typeof email !== 'string' || !isEmail(email.trim())) {
      throw new BadRequestException('Enter a valid email address.');
    }
    this.mail.checkConfiguration();
    // Never wait for account lookup or SMTP in the public response.
    void this.issue(email.trim()).catch(() =>
      this.logger.error('Password reset delivery failed'),
    );
    return { message: 'If the account exists, a reset link will be sent.' };
  }

  private async issue(email: string) {
    const token = randomBytes(32).toString('hex');
    // One active link per account. Suppress repeat requests for one minute.
    const result = await this.users
      .createQueryBuilder()
      .update(User)
      .set({
        resetHash: digest(token),
        resetExpiresAt: () => "NOW() + INTERVAL '15 minutes'",
      })
      .where({ email })
      .andWhere(
        '("resetExpiresAt" IS NULL OR "resetExpiresAt" <= NOW() + INTERVAL \'14 minutes\')',
      )
      .execute();
    if (result.affected === 1) await this.mail.send(email, token);
  }

  async reset(token: string, password: string) {
    const invalid = () =>
      new BadRequestException('Invalid or expired reset link.');
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
      throw invalid();
    // A competing request cannot consume the same token after this update.
    const result = await this.users
      .createQueryBuilder()
      .update(User)
      .set({
        password: await hashNewPassword(password),
        resetHash: null,
        resetExpiresAt: null,
        sessionVersion: () => '"sessionVersion" + 1',
      })
      .where({ resetHash: digest(token) })
      .andWhere('"resetExpiresAt" > NOW()')
      .returning(['email'])
      .execute();
    if (result.affected !== 1) throw invalid();
    void this.mail
      .send(result.raw[0].email)
      .catch(() => this.logger.error('Password change notification failed'));
  }
}
