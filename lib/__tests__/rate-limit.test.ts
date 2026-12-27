import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryRateLimiter } from "@/lib/rate-limit";

describe("InMemoryRateLimiter", () => {
  beforeEach(() => {
    // fresh limiter per test
  });

  it("allows requests within the limit", () => {
    const limiter = new InMemoryRateLimiter(2, 60);
    expect(limiter.check("ip-a").allowed).toBe(true);
    expect(limiter.check("ip-a").allowed).toBe(true);
  });

  it("rejects requests beyond the limit", () => {
    const limiter = new InMemoryRateLimiter(2, 60);
    limiter.check("ip-a");
    limiter.check("ip-a");
    const third = limiter.check("ip-a");
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("returns the correct retry-after when exhausted", () => {
    const limiter = new InMemoryRateLimiter(1, 60);
    limiter.check("ip-b");
    const blocked = limiter.check("ip-b");
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);
  });

  it("keys limits per identifier", () => {
    const limiter = new InMemoryRateLimiter(1, 60);
    expect(limiter.check("ip-a").allowed).toBe(true);
    expect(limiter.check("ip-a").allowed).toBe(false);
    expect(limiter.check("ip-b").allowed).toBe(true);
  });

  it("resets the bucket after the window elapses", () => {
    const limiter = new InMemoryRateLimiter(1, 1);
    limiter.check("ip-c");
    expect(limiter.check("ip-c").allowed).toBe(false);
    // no timer manipulation; simulate by constructing with a past reset:
    const bucket = (limiter as unknown as { buckets: Map<string, { count: number; resetAt: number }> }).buckets;
    const existing = bucket.get("ip-c");
    if (existing) existing.resetAt = Date.now() - 1;
    expect(limiter.check("ip-c").allowed).toBe(true);
  });
});