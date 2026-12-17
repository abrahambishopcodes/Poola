import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const documentSchemas = {
  ApiError: {
    type: 'object',
    required: ['code'],
    properties: {
      code: { type: 'string', example: 'AUTH_OTP_INVALID' },
      details: {
        description: 'Optional field or validation details.',
        example: ['code must contain six digits'],
      },
    },
  },
  ApiResponseEnvelope: {
    type: 'object',
    required: ['data', 'status', 'message', 'error'],
    properties: {
      data: {
        description: 'The operation result. Its shape depends on the endpoint.',
      },
      status: {
        type: 'string',
        enum: ['success', 'error'],
        example: 'success',
      },
      message: { type: 'string', example: 'OK' },
      error: {
        type: 'object',
        nullable: true,
        allOf: [{ $ref: '#/components/schemas/ApiError' }],
      },
    },
  },
  ApiErrorEnvelope: {
    type: 'object',
    required: ['data', 'status', 'message', 'error'],
    properties: {
      data: { type: 'object', nullable: true, example: null },
      status: {
        type: 'string',
        enum: ['success', 'error'],
        example: 'error',
      },
      message: { type: 'string', example: 'The verification code is invalid' },
      error: { $ref: '#/components/schemas/ApiError' },
    },
  },
};

export function setupOpenApi(app: INestApplication, enabled: boolean) {
  if (!enabled) return;

  const config = new DocumentBuilder()
    .setTitle('Poola API')
    .setDescription(
      'Poola backend API. Successful and error responses use the documented response envelope. Protected endpoints accept a bearer access token.',
    )
    .setVersion('1.0.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'access-token',
    )
    .build();

  const documentFactory = () => {
    const document = SwaggerModule.createDocument(app, config);
    document.components ??= {};
    document.components.schemas = {
      ...document.components.schemas,
      ...documentSchemas,
    };
    return document;
  };

  SwaggerModule.setup('docs', app, documentFactory, {
    jsonDocumentUrl: 'docs-json',
    yamlDocumentUrl: 'docs-yaml',
    customSiteTitle: 'Poola API documentation',
  });
}
