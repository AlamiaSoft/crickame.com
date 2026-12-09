import type { Context, MiddlewareHandler } from 'hono';

interface RateLimitBucket {
  timestamps: number[];
}

const MAX_TRACKED_KEYS = 5000;
const buckets = new Map<string, RateLimitBucket>();

export function resetRateLimiter(): void {
  buckets.clear();
}

export function resolveRateLimitIp(c: Context): string {
  const cfIp = (c.req.header('CF-Connecting-IP') || '').trim();
  if (cfIp) return cfIp;

  const xff = (c.req.header('X-Forwarded-For') || '').trim();
  if (xff) return xff.split(',')[0]!.trim();

  return '127.0.0.1';
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  if (buckets.size > MAX_TRACKED_KEYS) {
    // Evict oldest map entries to bound isolate memory
    const evictCount = Math.floor(MAX_TRACKED_KEYS / 4);
    let idx = 0;
    for (const k of buckets.keys()) {
      buckets.delete(k);
      idx++;
      if (idx >= evictCount) break;
    }
  }

  const cutoff = nowMs - windowMs;
  const entry = buckets.get(key) || { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    buckets.set(key, entry);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  entry.timestamps.push(nowMs);
  buckets.set(key, entry);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - entry.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function rateLimitMiddleware(options: {
  bucket: string;
  maxRequests: number;
  windowMs: number;
  methods?: string[];
  keyByPlayer?: boolean;
}): MiddlewareHandler {
  const allowedMethods = options.methods ? new Set(options.methods.map((m) => m.toUpperCase())) : null;

  return async (c, next) => {
    if (allowedMethods && !allowedMethods.has(c.req.method.toUpperCase())) {
      return next();
    }

    const ip = resolveRateLimitIp(c);
    const playerPart = options.keyByPlayer ? `:${(c.req.header('X-Player-ID') || 'anon').trim()}` : '';
    const key = `${options.bucket}:${ip}${playerPart}`;
    const result = checkRateLimit(key, options.maxRequests, options.windowMs);

    c.header('X-RateLimit-Limit', String(options.maxRequests));
    c.header('X-RateLimit-Remaining', String(result.remaining));

    if (!result.allowed) {
      c.header('Retry-After', String(result.retryAfterSeconds));
      return c.json(
        {
          ok: false,
          error: 'RATE_LIMITED',
          retryAfterSeconds: result.retryAfterSeconds,
        },
        429
      );
    }

    return next();
  };
}
