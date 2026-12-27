import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';

@Injectable()
export class RecoveryMail {
  constructor(private readonly config: ConfigService) {}

  checkConfiguration() {
    try {
      this.settings();
    } catch {
      throw new ServiceUnavailableException(
        'Password recovery is temporarily unavailable.',
      );
    }
  }

  private settings() {
    const get = (key: string) => {
      const value = this.config.getOrThrow<string>(key);
      if (!value) throw new Error('Missing mail configuration');
      return value;
    };
    const site = new URL(get('FRONTEND_URL'));
    if (
      site.protocol !== 'https:' &&
      !(
        site.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(site.hostname)
      )
    ) {
      throw new Error('FRONTEND_URL requires HTTPS');
    }
    const port = Number(get('SMTP_PORT'));
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error('Invalid SMTP port');
    const options = {
      host: get('SMTP_HOST'),
      port,
      secure: port === 465,
      requireTLS: true,
      auth: { user: get('SMTP_USER'), pass: get('SMTP_PASSWORD') },
      connectionTimeout: 10000,
      socketTimeout: 20000,
    };
    return { options, from: get('SMTP_FROM'), origin: site.origin };
  }

  async send(email: string, token?: string) {
    const { options, from, origin } = this.settings();
    await createTransport(options).sendMail({
      from,
      to: { name: '', address: email },
      subject: token
        ? 'Reset your Expense Tracker password'
        : 'Your Expense Tracker password changed',
      text: token
        ? `Choose a new password within 15 minutes:\n\n${origin}/reset-password#token=${token}\n\nIf you did not request a reset, ignore this email.`
        : 'Your password has changed and previous sessions have ended. If this was unexpected, request a new password reset immediately.',
    });
  }
}
