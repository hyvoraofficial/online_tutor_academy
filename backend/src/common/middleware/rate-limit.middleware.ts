import {
  Injectable,
  NestMiddleware,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

interface RateBucket {
  count: number;
  resetAt: number;
}

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private readonly buckets = new Map<string, RateBucket>();
  private readonly cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Periodically prune expired buckets to avoid memory growth
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [key, bucket] of this.buckets.entries()) {
        if (bucket.resetAt <= now) {
          this.buckets.delete(key);
        }
      }
    }, 60_000);
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  use(req: Request, res: Response, next: NextFunction): void {
    const path = (req.path || req.originalUrl || '').split('?')[0].toLowerCase();
    const ip =
      req.ip ||
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket?.remoteAddress ||
      'unknown';

    // Tight limits on auth endpoints and public CMS write endpoints.
    // Slightly higher limits strictly in local demo mode so switching portals during testing/presentations does not trip IP throttling.
    const isDemoLocal =
      process.env.APP_MODE === 'demo' && process.env.NODE_ENV !== 'production';
    const windowMs = 60_000;
    let maxRequests = isDemoLocal ? 600 : 120;
    let group = 'general';

    if (
      path.endsWith('/auth/login') ||
      path.endsWith('/auth/forgot-password') ||
      path.endsWith('/auth/reset-password') ||
      path.endsWith('/auth/verify-email')
    ) {
      maxRequests = isDemoLocal ? 60 : 15;
      group = 'auth';
    } else if (path.endsWith('/auth/refresh')) {
      maxRequests = isDemoLocal ? 120 : 30;
      group = 'auth_refresh';
    } else if (
      req.method === 'POST' &&
      (path.endsWith('/cms/contact') || path.endsWith('/cms/admissions'))
    ) {
      maxRequests = isDemoLocal ? 30 : 10;
      group = 'public_form';
    }

    const key = `${group}:${ip}`;
    const now = Date.now();
    let bucket = this.buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
    }

    bucket.count += 1;

    const remaining = Math.max(0, maxRequests - bucket.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > maxRequests) {
      res.status(HttpStatus.TOO_MANY_REQUESTS).json({
        success: false,
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many requests. Please slow down and try again shortly.',
          details: null,
        },
      });
      return;
    }

    next();
  }
}
