import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { Error as MongooseError } from 'mongoose';

@Catch(
  MongooseError.CastError,
  MongooseError.VersionError,
  MongooseError.ValidationError,
)
export class MongooseExceptionFilter implements ExceptionFilter {
  catch(error: Error, host: ArgumentsHost) {
    const conflict = error instanceof MongooseError.VersionError;
    const statusCode = conflict ? HttpStatus.CONFLICT : HttpStatus.BAD_REQUEST;
    const message = conflict
      ? 'This item changed. Refresh and try again.'
      : 'Invalid request data';
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, message });
  }
}
