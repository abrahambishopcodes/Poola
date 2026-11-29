import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { requestLoggingMiddleware } from './common/middleware/request-logging.middleware.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(requestLoggingMiddleware);
  await app.listen(process.env.PORT ?? 5500);
}
await bootstrap();
