import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { requestLoggingMiddleware } from './common/middleware/request-logging.middleware.js';
import { setupOpenApi } from './common/openapi/setup-openapi.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(requestLoggingMiddleware);
  const config = app.get(ConfigService);
  const openApiEnabled =
    config.get<string>('NODE_ENV') !== 'production' ||
    config.get<boolean>('SWAGGER_ENABLED') === true;
  setupOpenApi(app, openApiEnabled);
  await app.listen(process.env.PORT ?? 5500);
}
await bootstrap();
