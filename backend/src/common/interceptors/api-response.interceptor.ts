import {
  Injectable,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from '@nestjs/common';
import type { Response } from 'express';
import { map } from 'rxjs';
import type { ApiResponse } from '../types/api-response.js';

@Injectable()
export class ApiResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T>
> {
  intercept(context: ExecutionContext, next: CallHandler<T>) {
    const response = context.switchToHttp().getResponse<Response>();

    return next.handle().pipe(
      map((data): ApiResponse<T> => ({
        data: data === undefined ? null : data,
        status: response.statusCode,
        message: 'OK',
        error: null,
      })),
    );
  }
}
