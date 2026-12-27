import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { PasswordRecovery } from './password-recovery';
import {
  Controller,
  Post,
  Body,
  HttpCode,
  UseGuards,
  Req,
  Res,
  ForbiddenException,
} from '@nestjs/common';
import { Request, Response, CookieOptions } from 'express';
import { parse } from 'cookie';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { SignupCredentialsDto } from './dto/signup-credentials.dto';
import { LoginCredentialsDto } from './dto/login-credentials.dto';
import { validate, signup, login, email } from '../common/input';

const cookieName = 'et_refresh';
function options(): CookieOptions {
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(
    process.env.FRONTEND_URL || '',
  );
  return {
    path: '/auth',
    httpOnly: true,
    sameSite: 'strict',
    secure: !local || process.env.NODE_ENV === 'production',
  };
}
function sessionCookie(req: Request) {
  // A cross-origin form cannot supply this header. CORS only admits our frontend.
  if (
    req.get('X-Expense-Client') !== 'web' ||
    (req.get('Origin') && req.get('Origin') !== process.env.FRONTEND_URL)
  )
    throw new ForbiddenException();
  return parse(req.headers.cookie || '')[cookieName];
}
function sendSession(
  res: Response,
  result: Awaited<ReturnType<AuthService['login']>>,
) {
  res.set('Cache-Control', 'no-store');
  res.cookie(cookieName, result.refresh, {
    ...options(),
    expires: result.expiresAt,
  });
  return result.body;
}
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly recovery: PasswordRecovery,
  ) {}
  @Post('signup')
  signup(@Body(validate(signup)) input: SignupCredentialsDto) {
    return this.authService.signup(input);
  }
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(validate(login)) input: LoginCredentialsDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return sendSession(
      res,
      await this.authService.login(input, sessionCookie(req)),
    );
  }
  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return sendSession(res, await this.authService.rotate(sessionCookie(req)));
  }
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(sessionCookie(req));
    res.clearCookie(cookieName, options());
  }
  @Post('forgot-password')
  @HttpCode(202)
  requestReset(
    @Body(validate(z.object({ email }).strict())) body: { email: string },
  ) {
    return this.recovery.request(body.email);
  }
  @Post('reset-password')
  @HttpCode(204)
  reset(
    @Body(
      validate(
        z
          .object({
            token: z.string().length(64),
            password: z.string().max(72),
          })
          .strict(),
      ),
    )
    body: {
      token: string;
      password: string;
    },
  ) {
    return this.recovery.reset(body.token, body.password);
  }
}
