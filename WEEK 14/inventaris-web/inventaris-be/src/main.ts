import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { RequestHandler } from 'express';
import * as helmetNs from 'helmet';
import type { HelmetOptions } from 'helmet';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';

type HelmetFactory = (options?: Readonly<HelmetOptions>) => RequestHandler;
const helmet: HelmetFactory =
  typeof helmetNs === 'function'
    ? (helmetNs as unknown as HelmetFactory)
    : (helmetNs as unknown as { default: HelmetFactory }).default;

function parseCorsOrigins(): string | string[] {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (!raw) {
    return [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:4175',
      'http://127.0.0.1:4175',
    ];
  }
  const origins = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return origins.length === 1 ? origins[0] : origins;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.enableCors({ origin: parseCorsOrigins() });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const port = Number(process.env.PORT || 3003);
  if (process.env.VERCEL) {
    await app.listen(port);
  } else {
    const host = process.env.HOST || '127.0.0.1';
    await app.listen(port, host);
  }
}
void bootstrap();
