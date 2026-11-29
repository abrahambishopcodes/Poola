import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { RequestHandler } from 'express';

const logger = new Logger('HTTP');

export const requestLoggingMiddleware: RequestHandler = (
  request,
  response,
  next,
) => {
  const requestId = randomUUID();
  const startedAt = performance.now();
  (request as typeof request & { requestId: string }).requestId = requestId;
  response.setHeader('X-Request-Id', requestId);

  response.once('finish', () => {
    const route = request.route
      ? `${request.baseUrl}${String(request.route.path)}`
      : '<unmatched-route>';
    const durationMs = Math.round(performance.now() - startedAt);
    logger.log(
      JSON.stringify({
        event: 'http.request',
        requestId,
        method: request.method,
        route,
        status: response.statusCode,
        durationMs,
      }),
    );
  });

  next();
};
