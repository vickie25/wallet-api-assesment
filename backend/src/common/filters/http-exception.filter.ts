import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      const body =
        typeof exceptionResponse === 'string'
          ? {
              statusCode: status,
              error: this.resolveErrorName(status),
              message: exceptionResponse,
              timestamp: new Date().toISOString(),
              path: request.url,
            }
          : {
              statusCode: status,
              error: String(
                (exceptionResponse as Record<string, unknown>).error ??
                  this.resolveErrorName(status),
              ),
              message: String(
                (exceptionResponse as Record<string, unknown>).message ??
                  'Request failed',
              ),
              timestamp: new Date().toISOString(),
              path: request.url,
              details: (exceptionResponse as Record<string, unknown>).details,
            };

      response.status(status).json(body);
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }

  private resolveErrorName(statusCode: number): string {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'UNPROCESSABLE_ENTITY';
      default:
        return 'HTTP_EXCEPTION';
    }
  }
}
