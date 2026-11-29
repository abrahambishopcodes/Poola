import { ApiBody, ApiResponse, type SchemaObject } from '@nestjs/swagger';
import { z } from 'zod';

export function ApiZodBody(schema: z.ZodType, description?: string) {
  return ApiBody({
    description,
    schema: z.toJSONSchema(schema, {
      target: 'openapi-3.0',
      io: 'input',
    }) as SchemaObject,
  });
}

export function ApiSuccessResponse(description: string) {
  return ApiResponse({
    status: 200,
    description,
    schema: { $ref: '#/components/schemas/ApiResponseEnvelope' },
  });
}

export function ApiErrorResponse(status: number, description: string) {
  return ApiResponse({
    status,
    description,
    schema: { $ref: '#/components/schemas/ApiErrorEnvelope' },
  });
}
