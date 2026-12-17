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
  intercept(_context: ExecutionContext, next: CallHandler<T>) {
    return next.handle().pipe(
      map((data): ApiResponse<T> => ({
        data: data === undefined ? null : this.jsonSafe(data),
        status: 'success',
        message: 'OK',
        error: null,
      })),
    );
  }

  private jsonSafe(value: T): T {
    return JSON.parse(JSON.stringify(value, (_key, item: unknown) => {
      if (typeof item !== 'bigint') return item;
      const number = Number(item);
      if (!Number.isSafeInteger(number)) throw new RangeError('Amount exceeds JSON safe integer range');
      return number;
    })) as T;
  }
}
