import { BadRequestException, type ExecutionContext } from '@nestjs/common';
import type { CallHandler } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { ApiExceptionFilter } from '../../../src/common/filters/api-exception.filter.js';
import { ApiResponseInterceptor } from '../../../src/common/interceptors/api-response.interceptor.js';

describe('API response conventions', () => {
  it('wraps successful route data in the shared response envelope', async () => {
    const interceptor = new ApiResponseInterceptor();
    const context = {
      switchToHttp: () => ({ getResponse: () => ({ statusCode: 201 }) }),
    } as unknown as ExecutionContext;
    const handler = { handle: () => of({ id: 'user-1' }) } as CallHandler;

    await expect(
      lastValueFrom(interceptor.intercept(context, handler)),
    ).resolves.toEqual({
      data: { id: 'user-1' },
      status: 'success',
      message: 'OK',
      error: null,
    });
  });

  it('normalizes HTTP errors and preserves safe application error details', () => {
    const filter = new ApiExceptionFilter();
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const request = {
      method: 'POST',
      baseUrl: '',
      route: { path: '/v1/auth/otp/verify' },
      requestId: 'request-1',
    };
    const host = {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as never;
    const exception = new BadRequestException({
      code: 'VALIDATION_FAILED',
      message: 'Request validation failed',
      issues: [{ path: ['phone'], message: 'Invalid phone number' }],
    });

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({
      data: null,
      status: 'error',
      message: 'Request validation failed',
      error: {
        code: 'VALIDATION_FAILED',
        details: [{ path: ['phone'], message: 'Invalid phone number' }],
      },
    });
  });
});
