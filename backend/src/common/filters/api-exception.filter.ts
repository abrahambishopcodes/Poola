import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ApiResponse } from '../types/api-response.js';

type ExceptionBody = {
  code?: unknown;
  message?: unknown;
  issues?: unknown;
  details?: unknown;
  errors?: unknown;
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { requestId?: string }>();
    const response = http.getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const rawBody =
      exception instanceof HttpException ? exception.getResponse() : null;
    const body = this.asBody(rawBody);
    const message =
      status >= HttpStatus.INTERNAL_SERVER_ERROR
        ? 'Internal server error'
        : (this.messageFrom(body?.message) ?? 'Request failed');
    const code =
      status >= HttpStatus.INTERNAL_SERVER_ERROR
        ? 'INTERNAL_SERVER_ERROR'
        : typeof body?.code === 'string'
          ? body.code
          : this.fallbackCode(status);
    const details = body?.details ?? body?.issues ?? body?.errors;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        JSON.stringify({
          event: 'http.server_error',
          requestId: request.requestId ?? 'unknown',
          method: request.method,
          route: this.routePath(request),
          status,
          exception: this.exceptionName(exception),
        }),
      );
    }

    const payload: ApiResponse<null> = {
      data: null,
      status: 'error',
      message,
      error: details === undefined ? { code } : { code, details },
    };
    response.status(status).json(payload);
  }

  private asBody(
    value: string | object | undefined | null,
  ): ExceptionBody | null {
    if (value && typeof value === 'object') return value as ExceptionBody;
    return typeof value === 'string' ? { message: value } : null;
  }

  private messageFrom(value: unknown) {
    if (typeof value === 'string') return value;
    if (
      Array.isArray(value) &&
      value.every((item) => typeof item === 'string')
    ) {
      return value.join('; ');
    }
    return undefined;
  }

  private routePath(request: Request) {
    return request.route
      ? `${request.baseUrl}${String(request.route.path)}`
      : '<unmatched-route>';
  }

  private exceptionName(exception: unknown) {
    return exception instanceof Error ? exception.name : 'UnknownError';
  }

  private fallbackCode(status: number) {
    const names: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'TOO_MANY_REQUESTS',
    };
    return names[status] ?? 'HTTP_ERROR';
  }
}
