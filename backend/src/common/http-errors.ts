import { QueryFailedError } from 'typeorm';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  ConflictException,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
@Catch()
export class HttpErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    if (error instanceof QueryFailedError) {
      const { code, constraint, table } = error.driverError as {
        code: string;
        constraint: string;
        table: string;
      };
      if (
        code === '23505' &&
        [
          'transfer_reason_per_user',
          'income_source_name_per_user',
          'institution_name_per_user',
          'account_name_per_institution',
        ].includes(constraint)
      ) {
        error = new ConflictException(
          'This name is already in use. Choose a different name.',
        );
      }
      if (code === '23505' && constraint === 'holding_per_account')
        error = new ConflictException(
          'This ticker is already tracked here. Edit the existing holding.',
        );
      const linkedAccount = [
        'holding_account',
        'owned_account',
        'transfer_from_account',
        'transfer_to_account',
      ].includes(constraint);
      if (
        code === '23503' &&
        (linkedAccount ||
          table === 'financial_account' ||
          constraint === 'transfer_owned_institution')
      ) {
        error = new ConflictException(
          linkedAccount
            ? 'Account unavailable or still linked to transactions, schedules or transfers.'
            : 'Institution unavailable or still linked to accounts or transfers.',
        );
      }
    }
    const res = host.switchToHttp().getResponse<Response>();
    const status =
      error instanceof HttpException
        ? error.getStatus()
        : (error as { type?: string })?.type === 'entity.too.large'
          ? 413
          : 500;
    if (status >= 500)
      Logger.error(
        'Request failed: ' +
          (error instanceof Error ? error.name : 'Unknown error'),
        'API',
      );
    const detail = error instanceof HttpException ? error.getResponse() : null;
    const message =
      status === 413
        ? 'Request body is too large'
        : status >= 500
          ? 'Service unavailable. Please try again.'
          : typeof detail === 'string'
            ? detail
            : (detail as { message?: string })?.message || 'Request rejected';
    res.status(status).json({
      statusCode: status,
      message,
      statusMessage: message,
      data: null,
    });
  }
}
