import {
  Injectable,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from '@nestjs/common';
import { map } from 'rxjs';
import type { ApiResponse } from '../types/api-response.js';

@Injectable()
export class ApiResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T>
> {
  intercept(context: ExecutionContext, next: CallHandler<T>) {
    return next.handle().pipe(
      map((data): ApiResponse<T> => ({
        data: data === undefined ? null : data,
        status: 'success',
        message: 'OK',
        error: null,
      })),
    );
  }
}
