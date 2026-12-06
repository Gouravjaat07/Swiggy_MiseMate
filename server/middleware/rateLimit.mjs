import { AppError } from '../shared/errors/AppError.mjs';

// Tiny in-memory fixed-window rate limiter (per-process, suitable for Phase 1
// single-instance API; catalog/translation caches stay in Mongo/local memory).
export function rateLimit({ windowMs, max, key = (req) => req.ip || 'unknown', code = 'RATE_LIMITED' }) {
  const buckets = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets) if (now - v.startedAt >= windowMs) buckets.delete(k);
  }, Math.min(windowMs, 60_000));
  if (timer.unref) timer.unref();

  return (req, res, next) => {
    const now = Date.now();
    const k = `${key(req)}`;
    let bucket = buckets.get(k);
    if (!bucket || now - bucket.startedAt >= windowMs) {
      bucket = { startedAt: now, count: 0 };
      buckets.set(k, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.startedAt + windowMs - now) / 1000)));
      return next(new AppError(code, 'Too many requests. Please slow down and try again.', { retryable: true }));
    }
    next();
  };
}

export const authRateLimit = () => rateLimit({ windowMs: 60_000, max: 20 });
export const strictAuthRateLimit = () => rateLimit({ windowMs: 15 * 60_000, max: 30 });
