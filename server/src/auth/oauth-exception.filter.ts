import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class OAuthExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(OAuthExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();
    const url = req.originalUrl || req.url || '';

    const isOAuthCallback =
      url.includes('auth/google/callback') ||
      url.includes('auth/github/callback');

    if (isOAuthCallback) {
      const base = process.env.CLIENT_URL || 'http://localhost:5173';
      const message =
        exception instanceof HttpException
          ? exception.message
          : 'Sign-in failed. Try again.';
      this.logger.warn('OAuth callback failed');
      const redirect = new URL('/auth/callback', base);
      redirect.searchParams.set('error', message);
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(redirect.toString());
      return;
    }

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const body =
      exception instanceof HttpException
        ? exception.getResponse()
        : {
            statusCode: 500,
            message: 'Internal server error',
          };
    res.status(status).json(body);
  }
}
