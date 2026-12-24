import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

export const RATE_LIMIT_KEY = 'rate_limit_options';
export const SKIP_RATE_LIMIT_KEY = 'skip_rate_limit';

export interface RateLimitOptions {
  limit: number;
  ttlMs: number;
}

export const RateLimit = (limit: number, ttlMs: number) =>
  SetMetadata(RATE_LIMIT_KEY, { limit, ttlMs } satisfies RateLimitOptions);

export const SkipRateLimit = () => SetMetadata(SKIP_RATE_LIMIT_KEY, true);

interface Bucket {
  count: number;
  resetAt: number;
}

const DEFAULT_LIMIT = 100;
const DEFAULT_TTL_MS = 60_000;

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly store = new Map<string, Bucket>();

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const skip = this.reflector.getAllAndOverride<boolean>(
      SKIP_RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (skip) return true;

    const opts = this.reflector.getAllAndOverride<RateLimitOptions>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    ) ?? { limit: DEFAULT_LIMIT, ttlMs: DEFAULT_TTL_MS };

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (Array.isArray(forwarded)
        ? forwarded[0]
        : forwarded?.split(',')[0]?.trim()) ||
      req.ip ||
      'unknown';
    const routeKey = `${context.getClass().name}:${context.getHandler().name}`;
    const key = `${ip}:${routeKey}`;

    const now = Date.now();
    let bucket = this.store.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + opts.ttlMs };
      this.store.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, opts.limit - bucket.count);
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader('X-RateLimit-Limit', String(opts.limit));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (bucket.count > opts.limit) {
      res.setHeader('Retry-After', String(retryAfterSec));
      throw new HttpException(
        'Too Many Requests',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
