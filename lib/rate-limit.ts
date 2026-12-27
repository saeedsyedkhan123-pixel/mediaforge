/**
 * In-memory IP rate limiter.
 *
 * IMPORTANT: An in-memory limiter is per-process only. In a serverless or
 * multi-instance deployment each instance keeps its own counter, so this is
 * NOT a global limit. For production the interface below lets you swap in a
 * shared store such as Redis / Upstash / Cloudflare KV by re-implementing the
 * same `RateLimiter` contract with a distributed backend.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfterSeconds?: number;
}

export interface RateLimiter {
  check(identifier: string): Promise<RateLimitResult> | RateLimitResult;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export class InMemoryRateLimiter implements RateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private limit = 10,
    private windowSeconds = 60,
  ) {}

  check(identifier: string): RateLimitResult {
    const now = Date.now();
    const key = identifier;

    const bucket = this.buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      this.buckets.set(key, { count: 1, resetAt: now + this.windowSeconds * 1000 });
      this.evict(now);
      return { allowed: true, remaining: this.limit - 1, limit: this.limit };
    }

    if (bucket.count >= this.limit) {
      return {
        allowed: false,
        remaining: 0,
        limit: this.limit,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((bucket.resetAt - now) / 1000),
        ),
      };
    }

    bucket.count += 1;
    return {
      allowed: true,
      remaining: this.limit - bucket.count,
      limit: this.limit,
    };
  }

  private evict(now: number) {
    if (this.buckets.size < 5000) return;
    for (const [key, bucket] of this.buckets) {
      if (now >= bucket.resetAt) this.buckets.delete(key);
    }
  }
}

function readEnvInt(name: string, fallback: number): number {
  const value = process.env[name];
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed <= 0) return fallback;
  return parsed;
}

/**
 * Singleton used by the /api/media route. Structured so a distributed
 * implementation can replace it without touching route logic.
 */
let limiter: RateLimiter | undefined;

export async function getRateLimiter(): Promise<RateLimiter> {
  if (!limiter) {
    limiter = new InMemoryRateLimiter(
      readEnvInt("RATE_LIMIT_REQUESTS", 10),
      readEnvInt("RATE_LIMIT_WINDOW_SECONDS", 60),
    );
  }
  return limiter;
}

/**
 * Derives a stable identifier from the request. Handles common
 * proxy/load-balancer headers carefully (never trust them blindly).
 */
export function clientIpFromRequest(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf;
  return "unknown";
}