import { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Small in-memory rate limiter for the public authentication endpoints.
 *
 * - Counts requests per client IP (req.ip; app.ts sets `trust proxy` so the
 *   real client IP is used behind Render's proxy).
 * - When the limit is reached it answers 429 Too Many Requests with a
 *   Retry-After header, using the same JSON shape as errorHandler.
 * - `countFailedOnly` counts only failed attempts (HTTP status >= 400), so
 *   people who sign in correctly are never blocked.
 * - Disabled in automated tests (NODE_ENV=test) unless RATE_LIMIT_IN_TESTS=true,
 *   so existing tests that log in many times keep working.
 *
 * Note: counts live in this server's memory. They reset when the server
 * restarts and are not shared between multiple server instances.
 */

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
  countFailedOnly?: boolean;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const allStores: Map<string, Bucket>[] = [];

function isDisabledForTests(): boolean {
  return process.env.NODE_ENV === 'test' && process.env.RATE_LIMIT_IN_TESTS !== 'true';
}

export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const store = new Map<string, Bucket>();
  allStores.push(store);

  // Remove expired entries regularly so memory does not grow
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of store) {
      if (bucket.resetAt <= now) {
        store.delete(key);
      }
    }
  }, Math.min(options.windowMs, 60_000));
  cleanup.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (isDisabledForTests()) {
      next();
      return;
    }

    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    let bucket = store.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      store.set(key, bucket);
    }

    if (bucket.count >= options.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ status: 'error', message: options.message });
      return;
    }

    if (options.countFailedOnly) {
      const counted = bucket;
      res.on('finish', () => {
        if (res.statusCode >= 400) {
          counted.count += 1;
        }
      });
    } else {
      bucket.count += 1;
    }

    next();
  };
}

/** Clears all counters. Used by tests. */
export function resetRateLimits(): void {
  for (const store of allStores) {
    store.clear();
  }
}

/** Sign-in (email/password and Google): 10 failed attempts per 15 minutes per IP. */
export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  countFailedOnly: true,
  message: 'Too many failed sign-in attempts. Please try again in 15 minutes.',
});

/** Registration (user and hospital): 10 attempts per hour per IP. */
export const registrationRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many registration attempts from this network. Please try again in an hour.',
});
