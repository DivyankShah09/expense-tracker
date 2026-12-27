import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
@Catch()
export class HttpErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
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
    res
      .status(status)
      .json({
        statusCode: status,
        message,
        statusMessage: message,
        data: null,
      });
  }
}
